import { test, expect, type Page } from "@playwright/test";
import { createHmac } from "node:crypto";
import { PNG } from "pngjs";
import { binarize, Decoder, Detector, grayscale } from "@nuintun/qrcode";
import { persistStrongAuthState } from "./support/strong-auth";

const adminEmail = process.env.E2E_ADMIN_EMAIL || "ops.e2e@cregis.com";
const adminPassword = process.env.E2E_ADMIN_PASSWORD || "Password123";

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

async function extractTotpSecret(page: Page): Promise<string> {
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

async function extractRecoveryCodes(page: Page): Promise<string[]> {
  const codes = (await page.locator(".recovery-code").allTextContents())
    .map((value) => value.trim())
    .filter(Boolean);
  if (codes.length === 0) {
    throw new Error("Recovery codes are missing from the acknowledgement step.");
  }
  return codes;
}

async function openPasswordFallback(page: Page): Promise<void> {
  await page.goto("/login");
  await expect(page.getByTestId("login-page")).toBeVisible();
  await expect(page.getByTestId("passkey-signin")).toBeVisible();
  await expect(page.getByTestId("password-panel")).toHaveCount(0);
  await page.getByTestId("password-reveal-toggle").click();
  await expect(page.getByTestId("password-panel")).toBeVisible();
  await expect(page.getByTestId("login-email")).toBeVisible();
  await expect(page.getByTestId("login-password")).toBeVisible();
}

async function submitPasswordFallback(page: Page): Promise<void> {
  await page.getByTestId("login-email").fill(adminEmail);
  await page.getByTestId("login-password").fill(adminPassword);
  await page.getByTestId("login-submit").click();
  await expect(page).toHaveURL(/\/auth\/strong-auth\/gate$/, { timeout: 15_000 });
  await expect(page.getByTestId("strong-auth-gate")).toBeVisible();
}

async function submitTotpSetupWithRetry(page: Page, secret: string): Promise<void> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    for (const candidate of generateTotpCandidates(secret)) {
      await page.getByTestId("totp-setup-code").fill(candidate);
      await page.getByTestId("totp-setup-submit").click();
      try {
        await expect(page.getByTestId("strong-auth-recovery-ack")).toBeVisible({ timeout: 5_000 });
        return;
      } catch {
        // try the next time window
      }
    }
  }

  throw new Error("TOTP setup code was not accepted after retries.");
}

async function submitTotpChallengeWithRetry(page: Page, secret: string): Promise<void> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    for (const candidate of generateTotpCandidates(secret)) {
      for (const [index, digit] of candidate.split("").entries()) {
        await page.locator(".totp-digit").nth(index).fill(digit);
      }
      await page.getByTestId("strong-auth-challenge-submit").click();
      try {
        await expect(page).toHaveURL(/\/home$/, { timeout: 8_000 });
        return;
      } catch {
        // try the next time window
      }
    }
  }

  throw new Error("TOTP challenge code was not accepted after retries.");
}

async function clearClientAuthState(page: Page): Promise<void> {
  await page.context().clearCookies();
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
}

async function expectOperationsHome(page: Page): Promise<void> {
  await expect(page.getByTestId("ops-home-page").or(page.getByTestId("operations-home-page"))).toBeVisible({ timeout: 15_000 });
}

test("FND-001 canonical login gate reaches home only after strong-auth", async ({ page }) => {
  test.setTimeout(240_000);

  await test.step("cold access to /home falls back to /login", async () => {
    await page.goto("/home");
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByTestId("login-page")).toBeVisible();
    await expect(page.getByTestId("passkey-signin")).toBeVisible();
    await expect(page.getByTestId("password-panel")).toHaveCount(0);
  });

  let totpSecret = "";
  let recoveryCodes: string[] = [];

  await test.step("password fallback enters strong-auth setup and requires recovery acknowledgement", async () => {
    await openPasswordFallback(page);
    await submitPasswordFallback(page);
    await expect(page.getByTestId("strong-auth-setup")).toBeVisible();
    await page.goto("/home");
    await expect(page).toHaveURL(/\/auth\/strong-auth\/gate$/, { timeout: 10_000 });
    await expect(page.getByTestId("strong-auth-setup")).toBeVisible();

    totpSecret = await extractTotpSecret(page);
    await submitTotpSetupWithRetry(page, totpSecret);

    await expect(page.getByTestId("strong-auth-recovery-ack")).toBeVisible();
    recoveryCodes = await extractRecoveryCodes(page);
    await expect(page.getByTestId("strong-auth-recovery-continue")).toHaveCount(0);
    await page.getByRole("checkbox", { name: /I have saved my recovery codes/i }).check();
    await expect(page.getByTestId("strong-auth-recovery-continue")).toBeVisible();
    await page.getByTestId("strong-auth-recovery-continue").click();
    await expect(page).toHaveURL(/\/home$/, { timeout: 10_000 });
    await expectOperationsHome(page);
    await persistStrongAuthState({ email: adminEmail, totpSecret, recoveryCodes });
  });

  await test.step("configured account re-enters on challenge path and reaches home after recovery code verification", async () => {
    expect(recoveryCodes.length).toBeGreaterThan(0);
    await clearClientAuthState(page);
    await page.goto("/home");
    await expect(page).toHaveURL(/\/login$/);

    await openPasswordFallback(page);
    await submitPasswordFallback(page);
    await expect(page.getByTestId("strong-auth-challenge")).toBeVisible({ timeout: 15_000 });
    await page.goto("/home");
    await expect(page).toHaveURL(/\/auth\/strong-auth\/gate$/, { timeout: 10_000 });
    await expect(page.getByTestId("strong-auth-challenge")).toBeVisible();
    await page.getByTestId("strong-auth-recovery-toggle").click();
    await expect(page.getByTestId("strong-auth-recovery-substep")).toBeVisible();
    await page.getByTestId("recovery-code-input").fill(recoveryCodes[0]);
    await page.getByTestId("recovery-submit").click();
    await expect(page).toHaveURL(/\/home$/, { timeout: 10_000 });
    await expectOperationsHome(page);
    recoveryCodes = recoveryCodes.slice(1);
    await persistStrongAuthState({ email: adminEmail, totpSecret, recoveryCodes });
  });

  await test.step("configured account re-enters on challenge path and reaches home after TOTP", async () => {
    await clearClientAuthState(page);
    await page.goto("/home");
    await expect(page).toHaveURL(/\/login$/);

    await openPasswordFallback(page);
    await submitPasswordFallback(page);
    await expect(page.getByTestId("strong-auth-challenge")).toBeVisible({ timeout: 15_000 });
    await submitTotpChallengeWithRetry(page, totpSecret);
    await expectOperationsHome(page);
  });
});
