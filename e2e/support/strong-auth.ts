import { expect, type Page } from "@playwright/test";
import { createHmac } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PNG } from "pngjs";
import { binarize, Decoder, Detector, grayscale } from "@nuintun/qrcode";

const AUTH_STATE_FILE = join(tmpdir(), "cregis-admin-e2e-strong-auth.json");
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || "ops.e2e@cregis.com";
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || "Password123";
const AUTH_STATE_SCOPE = process.env.E2E_ADMIN_AUTH_STATE_SCOPE || "default";
const BROWSER_AUTH_STATE_FILE = join(tmpdir(), `cregis-admin-e2e-browser-auth-${safeFilePart(AUTH_STATE_SCOPE)}.json`);

type StrongAuthState = {
  email: string;
  recoveryCodes: string[];
  totpSecret: string;
  scope?: string;
};

type BrowserAuthState = {
  email: string;
  scope: string;
  localStorage: Record<string, string>;
};

function safeFilePart(value: string): string {
  return value.replace(/[^a-zA-Z0-9._-]+/g, "-").slice(0, 80) || "default";
}

function normalizeBase32(input: string): Uint8Array {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const cleaned = input.toUpperCase().replace(/=+$/g, "").replace(/[^A-Z2-7]/g, "");
  let bits = "";
  for (const char of cleaned) {
    const index = alphabet.indexOf(char);
    if (index < 0) continue;
    bits += index.toString(2).padStart(5, "0");
  }
  const bytes: number[] = [];
  for (let index = 0; index + 8 <= bits.length; index += 8) {
    bytes.push(Number.parseInt(bits.slice(index, index + 8), 2));
  }
  return Uint8Array.from(bytes);
}

function generateTotp(secret: string, timestamp = Date.now()): string {
  const key = normalizeBase32(secret);
  const counter = Math.floor(timestamp / 30_000);
  const message = Buffer.alloc(8);
  message.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  message.writeUInt32BE(counter >>> 0, 4);
  const digest = createHmac("sha1", Buffer.from(key)).update(message).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary = ((digest[offset] & 0x7f) << 24)
    | ((digest[offset + 1] & 0xff) << 16)
    | ((digest[offset + 2] & 0xff) << 8)
    | (digest[offset + 3] & 0xff);
  return String(binary % 1_000_000).padStart(6, "0");
}

function generateTotpCandidates(secret: string, timestamp = Date.now()): string[] {
  return Array.from(new Set([
    generateTotp(secret, timestamp),
    generateTotp(secret, timestamp - 30_000),
    generateTotp(secret, timestamp + 30_000),
  ]));
}

function decodeQrContent(dataUrl: string): string {
  const base64 = dataUrl.startsWith("data:") ? dataUrl.split(",")[1] : dataUrl;
  const png = PNG.sync.read(Buffer.from(base64, "base64"));
  const imageData = {
    data: Uint8ClampedArray.from(png.data),
    width: png.width,
    height: png.height,
  } as ImageData;
  const detected = new Detector().detect(binarize(grayscale(imageData), png.width, png.height));
  const decoder = new Decoder();

  let current = detected.next();
  while (!current.done) {
    let succeed = false;
    try {
      const decoded = decoder.decode(current.value.matrix);
      return decoded.content;
    } catch {
      succeed = false;
    }
    current = detected.next(succeed);
  }

  throw new Error("Unable to decode TOTP QR content.");
}

async function loadStrongAuthState(): Promise<StrongAuthState | null> {
  try {
    const raw = await readFile(AUTH_STATE_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<StrongAuthState>;
    if (
      parsed.email !== ADMIN_EMAIL
      || typeof parsed.totpSecret !== "string"
      || !Array.isArray(parsed.recoveryCodes)
      || parsed.scope !== AUTH_STATE_SCOPE
    ) {
      return null;
    }
    return {
      email: parsed.email,
      recoveryCodes: parsed.recoveryCodes.filter((code): code is string => typeof code === "string"),
      totpSecret: parsed.totpSecret,
      scope: parsed.scope,
    };
  } catch {
    return null;
  }
}

async function readStrongAuthMode(page: Page): Promise<"setup" | "challenge"> {
  await expect(page.getByTestId("strong-auth-gate")).toBeVisible({ timeout: 15_000 });
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    if (await page.getByTestId("strong-auth-setup").isVisible().catch(() => false)) {
      return "setup";
    }
    if (await page.getByTestId("strong-auth-challenge").isVisible().catch(() => false)) {
      return "challenge";
    }
    await page.waitForTimeout(250);
  }
  throw new Error("Strong-auth gate did not enter setup or challenge mode.");
}

export async function persistStrongAuthState(state: StrongAuthState): Promise<void> {
  await writeFile(AUTH_STATE_FILE, JSON.stringify({ ...state, scope: AUTH_STATE_SCOPE }), "utf8");
}

async function loadBrowserAuthState(): Promise<BrowserAuthState | null> {
  try {
    const raw = await readFile(BROWSER_AUTH_STATE_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<BrowserAuthState>;
    if (
      parsed.email !== ADMIN_EMAIL
      || parsed.scope !== AUTH_STATE_SCOPE
      || !parsed.localStorage
      || typeof parsed.localStorage !== "object"
    ) {
      return null;
    }
    return {
      email: parsed.email,
      scope: parsed.scope,
      localStorage: Object.fromEntries(
        Object.entries(parsed.localStorage).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
      ),
    };
  } catch {
    return null;
  }
}

async function persistBrowserAuthState(page: Page): Promise<void> {
  const localStorage = await page.evaluate(() => {
    const values: Record<string, string> = {};
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index);
      if (key) {
        values[key] = window.localStorage.getItem(key) ?? "";
      }
    }
    return values;
  });
  await writeFile(BROWSER_AUTH_STATE_FILE, JSON.stringify({
    email: ADMIN_EMAIL,
    scope: AUTH_STATE_SCOPE,
    localStorage,
  }), "utf8");
}

async function restoreBrowserAuthState(page: Page): Promise<boolean> {
  const state = await loadBrowserAuthState();
  if (!state) {
    return false;
  }
  await page.goto("/login");
  await page.evaluate((values) => {
    window.localStorage.clear();
    for (const [key, value] of Object.entries(values)) {
      window.localStorage.setItem(key, value);
    }
  }, state.localStorage);
  await page.goto("/home");
  try {
    await expectOperationsHome(page);
    return true;
  } catch {
    return false;
  }
}

export async function openPasswordFallback(page: Page): Promise<void> {
  await page.goto("/login");
  await expect(page.getByTestId("login-page")).toBeVisible();
  const panelVisible = await page.getByTestId("password-panel").isVisible().catch(() => false);
  if (!panelVisible) {
    await page.getByTestId("password-reveal-toggle").click();
  }
  await expect(page.getByTestId("password-panel")).toBeVisible();
}

export async function submitPasswordFallback(page: Page): Promise<void> {
  await page.getByTestId("login-email").fill(ADMIN_EMAIL);
  await page.getByTestId("login-password").fill(ADMIN_PASSWORD);
  await page.getByTestId("login-submit").click();
  await expect(page).toHaveURL(/\/auth\/strong-auth\/gate$/, { timeout: 15_000 });
}

export async function extractTotpSecret(page: Page): Promise<string> {
  const source = await page.locator(".qr-image").getAttribute("src");
  if (!source) {
    throw new Error("TOTP QR image source is missing.");
  }
  const content = decodeQrContent(source);
  const match = content.match(/secret=([A-Z2-7]+)/i);
  if (!match?.[1]) {
    throw new Error(`TOTP secret is missing from QR content: ${content}`);
  }
  return match[1].toUpperCase();
}

export async function extractRecoveryCodes(page: Page): Promise<string[]> {
  const codes = (await page.locator(".recovery-code").allTextContents())
    .map((value) => value.trim())
    .filter(Boolean);
  if (codes.length === 0) {
    throw new Error("Recovery codes are missing from the acknowledgement step.");
  }
  return codes;
}

export async function submitTotpSetupWithRetry(page: Page, secret: string): Promise<void> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    for (const candidate of generateTotpCandidates(secret)) {
      await page.getByTestId("totp-setup-code").fill(candidate);
      const completion = page.waitForResponse(
        (response) => response.url().includes("/totp/complete") && response.request().method() === "POST",
        { timeout: 10_000 },
      );
      await page.getByTestId("totp-setup-submit").click();
      const response = await completion;
      if (response.ok()) {
        await expect(
          page.getByTestId("strong-auth-recovery-ack").or(page.getByTestId("ops-home-page")).or(page.getByTestId("operations-home-page")),
        ).toBeVisible({ timeout: 15_000 });
        return;
      }
      try {
        await expect(page.getByTestId("strong-auth-recovery-ack")).toBeVisible({ timeout: 1_000 });
        return;
      } catch {
        // Try the next time window when the current code expires mid-flight.
      }
    }
  }
  throw new Error("TOTP setup code was not accepted after retries.");
}

export async function submitTotpChallengeWithRetry(
  page: Page,
  secret: string,
  expectedUrl: RegExp,
): Promise<void> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    for (const candidate of generateTotpCandidates(secret)) {
      for (const [index, digit] of candidate.split("").entries()) {
        await page.locator(".totp-digit").nth(index).fill(digit);
      }
      await page.getByTestId("strong-auth-challenge-submit").click();
      try {
        await expect(page).toHaveURL(expectedUrl, { timeout: 8_000 });
        return;
      } catch {
        // Try the next candidate when the current window has already rotated.
      }
    }
  }
  throw new Error("TOTP challenge code was not accepted after retries.");
}

async function expectOperationsHome(page: Page): Promise<void> {
  await expect(page.getByTestId("ops-home-page").or(page.getByTestId("operations-home-page"))).toBeVisible({ timeout: 15_000 });
}

export async function loginToOperations(page: Page): Promise<StrongAuthState> {
  const savedState = await loadStrongAuthState();
  if (savedState?.totpSecret && await restoreBrowserAuthState(page)) {
    return savedState;
  }

  await openPasswordFallback(page);
  await submitPasswordFallback(page);

  const mode = await readStrongAuthMode(page);
  if (mode === "setup") {
    const totpSecret = await extractTotpSecret(page);
    await submitTotpSetupWithRetry(page, totpSecret);
    const recoveryCodes = await extractRecoveryCodes(page);
    await page.getByRole("checkbox", { name: /I have saved my recovery codes/i }).check();
    await page.getByTestId("strong-auth-recovery-continue").click();
    await expect(page).toHaveURL(/\/home$/, { timeout: 15_000 });
    await expectOperationsHome(page);
    const state = { email: ADMIN_EMAIL, totpSecret, recoveryCodes };
    await persistStrongAuthState(state);
    await persistBrowserAuthState(page);
    return state;
  }

  if (!savedState?.totpSecret) {
    throw new Error("Strong-auth challenge requires a persisted TOTP secret, but none was found.");
  }
  await submitTotpChallengeWithRetry(page, savedState.totpSecret, /\/home$/);
  await expectOperationsHome(page);
  await persistBrowserAuthState(page);
  return savedState;
}
