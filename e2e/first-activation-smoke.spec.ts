import { test, expect } from "@playwright/test";
import { createHmac } from "node:crypto";
import { PNG } from "pngjs";
import { binarize, Decoder, Detector, grayscale } from "@nuintun/qrcode";
import { loginToOperations } from "./support/strong-auth";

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

async function extractActivationTotpSecret(src: string): Promise<string> {
  const content = decodeQrContent(src);
  const match = content.match(/secret=([A-Z2-7]+)/i);
  if (!match?.[1]) {
    throw new Error(`TOTP secret is missing from QR content: ${content}`);
  }
  return match[1].toUpperCase();
}

async function submitActivationTotpWithRetry(page: import("@playwright/test").Page, secret: string): Promise<void> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    for (const candidate of generateTotpCandidates(secret)) {
      for (const [index, digit] of candidate.split("").entries()) {
        await page.locator(".totp-digit").nth(index).fill(digit);
      }
      await page.getByRole("button", { name: /Verify & Continue/i }).click();
      try {
        await expect(page.locator(".stepper-label")).toContainText("Step 4 of 6", { timeout: 5_000 });
        return;
      } catch {
        // Try the next time window when the current code expires mid-flight.
      }
    }
  }
  throw new Error("First-activation TOTP code was not accepted after retries.");
}

test("first activation step 3 renders QR and prototype-aligned copy", async ({ page }) => {
  test.setTimeout(240_000);

  await loginToOperations(page);

  await page.goto("/system/employees");
  await expect(page.getByTestId("employee-management-page")).toBeVisible({ timeout: 15_000 });

  const uniqueEmail = `aaron.activation.${Date.now()}@cregis.com`;
  await page.getByTestId("employee-management-page").getByRole("button", { name: /^Create User$/i }).click();
  await page.getByPlaceholder("Enter full name").fill("Aaron Activation");
  await page.getByPlaceholder("Enter work email").fill(uniqueEmail);
  await page.getByRole("button", { name: /^Create & Send Invite$/i }).click();

  const activationResponse = await page.waitForResponse((response) =>
    response.url().includes("/admin/system/staff/add") && response.request().method() === "POST",
  );
  const activationJson = await activationResponse.json() as { data?: { activation_link_path?: string } };
  const activationLinkPath = activationJson.data?.activation_link_path;
  expect(activationLinkPath).toBeTruthy();

  const activationContext = await page.context().browser()!.newContext();
  const activationPage = await activationContext.newPage();

  try {
    await activationPage.goto(new URL(activationLinkPath!, page.url()).toString());
    await expect(activationPage.getByTestId("first-activation-page")).toBeVisible({ timeout: 15_000 });
    await expect(activationPage.locator(".stepper-label")).toContainText("Step 2 of 6");
    await activationPage.locator("#passwordField").fill("Password123A");
    await activationPage.locator("#confirmPasswordField").fill("Password123A");
    await activationPage.getByRole("button", { name: /Save password/i }).click();

    await expect(activationPage.locator(".stepper-label")).toContainText("Step 3 of 6", { timeout: 15_000 });
    await expect(activationPage.locator(".qr-box img")).toBeVisible({ timeout: 15_000 });
    await expect(activationPage.locator(".qr-box img")).toHaveAttribute("src", /data:image\/png;base64,/);
    await expect(activationPage.locator("h1")).toContainText("Account Activation");
    await expect(activationPage.locator(".totp-instruction")).toContainText("Scan the QR code with your authenticator app");
    await expect(activationPage.getByRole("button", { name: "Can't scan? Show manual key" })).toBeVisible();
    await expect(activationPage.getByRole("button", { name: /Verify & Continue/i })).toBeVisible();
  } finally {
    await activationContext.close();
  }
});

test("first activation closes step 3-6 with skip-passkey fallback", async ({ page }) => {
  test.setTimeout(240_000);

  await loginToOperations(page);

  await page.goto("/system/employees");
  await expect(page.getByTestId("employee-management-page")).toBeVisible({ timeout: 15_000 });

  const uniqueEmail = `aaron.activation.full.${Date.now()}@cregis.com`;
  await page.getByTestId("employee-management-page").getByRole("button", { name: /^Create User$/i }).click();
  await page.getByPlaceholder("Enter full name").fill("Aaron Activation Full");
  await page.getByPlaceholder("Enter work email").fill(uniqueEmail);
  await page.getByRole("button", { name: /^Create & Send Invite$/i }).click();

  const activationResponse = await page.waitForResponse((response) =>
    response.url().includes("/admin/system/staff/add") && response.request().method() === "POST",
  );
  const activationJson = await activationResponse.json() as { data?: { activation_link_path?: string } };
  const activationLinkPath = activationJson.data?.activation_link_path;
  expect(activationLinkPath).toBeTruthy();

  const activationContext = await page.context().browser()!.newContext();
  const activationPage = await activationContext.newPage();

  try {
    await activationPage.goto(new URL(activationLinkPath!, page.url()).toString());
    await expect(activationPage.getByTestId("first-activation-page")).toBeVisible({ timeout: 15_000 });

    await activationPage.locator("#passwordField").fill("Password123A");
    await activationPage.locator("#confirmPasswordField").fill("Password123A");
    await activationPage.getByRole("button", { name: /Save password/i }).click();

    await expect(activationPage.locator(".stepper-label")).toContainText("Step 3 of 6", { timeout: 15_000 });
    await expect(activationPage.locator(".qr-box img")).toBeVisible({ timeout: 15_000 });

    const qrSource = await activationPage.locator(".qr-box img").getAttribute("src");
    expect(qrSource).toMatch(/data:image\/png;base64,/);

    const totpSecret = await extractActivationTotpSecret(qrSource!);
    await submitActivationTotpWithRetry(activationPage, totpSecret);

    await expect(activationPage.locator(".stepper-label")).toContainText("Step 4 of 6", { timeout: 15_000 });
    await expect(activationPage.getByRole("button", { name: /Copy to clipboard/i })).toBeVisible();
    await activationPage.getByLabel(/I have saved my recovery codes/i).check();
    await activationPage.getByRole("button", { name: /^Continue$/i }).click();

    await expect(activationPage.locator(".stepper-label")).toContainText("Step 5 of 6", { timeout: 15_000 });
    await expect(activationPage.getByRole("button", { name: /Set up passkey/i })).toBeVisible();
    await activationPage.getByRole("button", { name: /Skip for now/i }).click();

    await expect(activationPage.getByText("Activation Complete")).toBeVisible({ timeout: 15_000 });
    await expect(activationPage.locator(".stepper-label")).toContainText("Step 6 of 6");
    await expect(activationPage.getByRole("button", { name: /Go to Sign In/i })).toBeVisible();
  } finally {
    await activationContext.close();
  }
});
