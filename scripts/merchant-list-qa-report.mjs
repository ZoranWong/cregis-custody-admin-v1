import { chromium } from "@playwright/test";
import { createHmac } from "node:crypto";
import { pathToFileURL } from "node:url";

const baseUrl = process.env.ADMIN_QA_BASE_URL || "http://127.0.0.1:8766";
const prototypeUrl = process.env.ADMIN_QA_PROTOTYPE_URL
  || pathToFileURL(`${process.cwd()}/docs/prototype/custody-admin-bootstrap-prototype/pages/ops-merchant-list.html`).href;
const adminEmail = process.env.E2E_ADMIN_EMAIL || "ops.e2e@cregis.com";
const adminPassword = process.env.E2E_ADMIN_PASSWORD || "Password123";

function normalizeBase32(input) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const cleaned = input.toUpperCase().replace(/=+$/g, "").replace(/[^A-Z2-7]/g, "");
  let bits = "";
  for (const char of cleaned) {
    const index = alphabet.indexOf(char);
    if (index < 0) {
      continue;
    }
    bits += index.toString(2).padStart(5, "0");
  }
  const bytes = [];
  for (let index = 0; index + 8 <= bits.length; index += 8) {
    bytes.push(Number.parseInt(bits.slice(index, index + 8), 2));
  }
  return Uint8Array.from(bytes);
}

function generateTotp(secret, timestamp = Date.now()) {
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

function generateTotpCandidates(secret, timestamp = Date.now()) {
  return Array.from(new Set([
    generateTotp(secret, timestamp),
    generateTotp(secret, timestamp - 30_000),
    generateTotp(secret, timestamp + 30_000)
  ]));
}

async function submitTotpWithRetry(page, inputTestId, successTestId, secret, timeout = 10_000) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    for (const code of generateTotpCandidates(secret)) {
      await page.getByTestId(inputTestId).fill(code);
      await page.getByTestId(inputTestId).evaluate((input) => {
        input.form?.requestSubmit();
      });
      try {
        await page.getByTestId(successTestId).waitFor({ state: "visible", timeout });
        return;
      } catch {
        // try next candidate
      }
    }
    await page.waitForTimeout(1_200);
  }
  throw new Error(`Unable to reach ${successTestId} with generated TOTP.`);
}

async function isVisible(page, testId) {
  return page.getByTestId(testId).isVisible().catch(() => false);
}

async function waitForAuthStage(page, timeoutMs = 15_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await isVisible(page, "mfa-challenge-page")) {
      return "mfa-challenge";
    }
    if (await isVisible(page, "operations-home-page")) {
      return "home";
    }
    if (await isVisible(page, "mfa-recovery-page")) {
      return "mfa-recovery";
    }
    if (await isVisible(page, "mfa-setup-panel")) {
      return "mfa-setup";
    }
    if (await isVisible(page, "mfa-setup-page")) {
      return "mfa-setup-shell";
    }
    if (await page.locator(".feedback.feedback-error.is-visible").isVisible().catch(() => false)) {
      return "login-error";
    }
    await page.waitForTimeout(250);
  }
  return "unknown";
}

async function waitForAdminReady(page, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await page.request.get(`${baseUrl}/admin/internal/bootstrap/admin-ready`);
      if (response.ok()) {
        const payload = await response.json().catch(() => ({}));
        if (payload?.ready === true) {
          return;
        }
      }
    } catch {
      // keep polling until the local backend and seed are ready
    }
    await page.waitForTimeout(1_000);
  }
  throw new Error("Admin bootstrap did not become ready before the QA report timeout.");
}

async function collectMerchantListEvidence(page) {
  return page.evaluate(() => {
    const title = document.querySelector(".page-header h1, .page-title")?.textContent?.trim() || "";
    const badge = document.querySelector(".page-header .badge")?.textContent?.trim() || "";
    const subtitle = document.querySelector(".page-subtitle")?.textContent?.trim()
      || document.querySelector(".page-header > p")?.textContent?.trim()
      || "";
    const filterRoot = document.querySelector(".ops-merchant-filter, .filter-bar");
    const filters = Array.from(filterRoot?.querySelectorAll("select, input") ?? [])
      .map((node) => {
        if (node instanceof HTMLInputElement) {
          return node.placeholder || node.value;
        }
        if (node instanceof HTMLSelectElement) {
          return node.options[node.selectedIndex]?.textContent?.trim() || "";
        }
        return "";
      })
      .filter(Boolean);
    const batchBar = document.querySelector(".batch-bar")?.textContent?.replace(/\s+/g, " ").trim() || "";
    const headers = Array.from(document.querySelectorAll(".merchant-table thead th, .table-wrap thead th, table thead th"))
      .map((node) => node.textContent?.trim())
      .filter(Boolean);
    return { title, badge, subtitle, filters, batchBar, headers };
  });
}

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 960 } });
const page = await context.newPage();

await waitForAdminReady(page);
await page.goto(`${baseUrl}/login`);
await page.getByTestId("login-email").fill(adminEmail);
await page.getByTestId("login-password").fill(adminPassword);
await page.getByTestId("login-submit").click();

let secret = "";
let authStage = await waitForAuthStage(page);

if (authStage === "mfa-setup" || authStage === "mfa-setup-shell") {
  secret = ((await page.getByTestId("mfa-secret-value").textContent()) || "").trim();
  await submitTotpWithRetry(page, "mfa-setup-code", "mfa-recovery-page", secret, 8_000);
  await page.getByTestId("mfa-recovery-acknowledge").check();
  await page.getByTestId("mfa-recovery-continue").click();
  authStage = await waitForAuthStage(page);
}

if (!secret && authStage === "mfa-challenge") {
  await page.goto(`${baseUrl}/login`);
  await page.getByTestId("login-email").fill(adminEmail);
  await page.getByTestId("login-password").fill(adminPassword);
  await page.getByTestId("login-submit").click();
  authStage = await waitForAuthStage(page);
  if (authStage === "mfa-setup" || authStage === "mfa-setup-shell") {
    secret = ((await page.getByTestId("mfa-secret-value").textContent()) || "").trim();
    await submitTotpWithRetry(page, "mfa-setup-code", "mfa-recovery-page", secret, 8_000);
    await page.getByTestId("mfa-recovery-acknowledge").check();
    await page.getByTestId("mfa-recovery-continue").click();
    authStage = await waitForAuthStage(page);
  }
}

if (authStage === "mfa-challenge") {
  if (!secret) {
    throw new Error("MFA challenge reached without available TOTP secret for report-only login.");
  }
  await submitTotpWithRetry(page, "mfa-challenge-code", "operations-home-page", secret, 15_000);
  authStage = "home";
}

if (authStage === "login-error") {
  const loginError = await page.locator(".feedback.feedback-error.is-visible").textContent().catch(() => "");
  throw new Error(`Login remained on the sign-in page: ${loginError?.trim() || "unknown login error"}`);
}

if (authStage === "mfa-recovery" || authStage === "mfa-setup" || authStage === "mfa-setup-shell") {
  const failureContext = await page.evaluate(() => ({
    url: window.location.href,
    title: document.title,
    bodyText: document.body?.innerText?.slice(0, 1200) || ""
  }));
  throw new Error(`MFA flow did not leave setup state before merchant QA: ${JSON.stringify(failureContext)}`);
}

if (authStage !== "home") {
  throw new Error(`Unexpected auth stage before merchant QA: ${authStage}`);
}

await page.goto(`${baseUrl}/merchants`);
try {
  await page.getByTestId("ops-merchant-list-page").waitFor({ state: "visible", timeout: 20_000 });
  await page.getByText("Loading merchants...").waitFor({ state: "hidden", timeout: 20_000 });
  await page.locator(".merchant-table thead th").first().waitFor({ state: "visible", timeout: 20_000 });
} catch (error) {
  const failureContext = await page.evaluate(() => ({
    url: window.location.href,
    title: document.title,
    bodyText: document.body?.innerText?.slice(0, 1200) || ""
  }));
  console.error(JSON.stringify({ failureContext }, null, 2));
  throw error;
}
await page.screenshot({ path: "/tmp/admin-merchant-list-actual.png", fullPage: true });
const actual = await collectMerchantListEvidence(page);

const prototypePage = await context.newPage();
await prototypePage.goto(prototypeUrl);
await prototypePage.screenshot({ path: "/tmp/admin-merchant-list-prototype.png", fullPage: true });
const prototype = await collectMerchantListEvidence(prototypePage);

console.log(JSON.stringify({
  actual,
  prototype,
  actualScreenshot: "/tmp/admin-merchant-list-actual.png",
  prototypeScreenshot: "/tmp/admin-merchant-list-prototype.png"
}, null, 2));

await prototypePage.close();
await page.close();
await context.close();
await browser.close();
