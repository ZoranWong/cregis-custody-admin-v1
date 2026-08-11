import { test, expect, type Browser, type BrowserContext, type Page } from "@playwright/test";
import {
  loginToOperations,
  openPasswordFallback,
  submitPasswordFallback,
  submitTotpChallengeWithRetry,
} from "./support/strong-auth";

async function completeInitialSetupAndReachHome(page: Page): Promise<string> {
  const state = await loginToOperations(page);
  return state.totpSecret;
}

async function openPersonalCenterFromShell(page: Page): Promise<void> {
  await page.getByTestId("topbar-user-menu-toggle").click();
  await page.getByTestId("user-menu-security").click();
  await expect(page).toHaveURL(/\/personal-center$/, { timeout: 10_000 });
  await expect(page.getByTestId("personal-center-page")).toBeVisible();
}

async function expectOperationsHome(page: Page): Promise<void> {
  await expect(page.getByTestId("ops-home-page").or(page.getByTestId("operations-home-page"))).toBeVisible({ timeout: 15_000 });
}

async function createSecondarySession(browser: Browser, totpSecret: string): Promise<BrowserContext> {
  const context = await browser.newContext();
  const page = await context.newPage();

  await openPasswordFallback(page);
  await submitPasswordFallback(page);
  await expect(page.getByTestId("strong-auth-challenge")).toBeVisible({ timeout: 15_000 });
  await submitTotpChallengeWithRetry(page, totpSecret, /\/home$/);
  await expectOperationsHome(page);

  return context;
}

test("FND-005 personal center protected actions regate and return correctly", async ({ page, browser }) => {
  test.setTimeout(300_000);

  let totpSecret = "";
  let secondarySession: BrowserContext | null = null;

  try {
    await test.step("complete initial setup and enter Personal Center from shell account entry", async () => {
      totpSecret = await completeInitialSetupAndReachHome(page);
      secondarySession = await createSecondarySession(browser, totpSecret);
      await openPersonalCenterFromShell(page);

      await expect(page.getByText("Manage Passkey")).toBeVisible();
      await expect(page.getByText("Manage TOTP")).toBeVisible();
      await expect(page.getByText("Refresh Codes")).toBeVisible();
      await expect(page.getByText("Active Sessions")).toBeVisible();
      await expect(page.getByRole("button", { name: "Revoke" }).first()).toBeVisible({ timeout: 10_000 });
    });

    await test.step("recovery code refresh triggers regate and returns to Personal Center", async () => {
      await page.getByTestId("personal-center-refresh-recovery").click();
      await page.getByRole("button", { name: "Refresh Codes" }).last().click();
      await expect(page).toHaveURL(/\/auth\/strong-auth\/gate$/, { timeout: 10_000 });
      await expect(page.getByTestId("strong-auth-challenge")).toBeVisible();

      await submitTotpChallengeWithRetry(page, totpSecret, /\/personal-center$/);
      await expect(page.getByTestId("personal-center-page")).toBeVisible();

      await page.getByRole("button", { name: "Refresh Codes" }).last().click();
      await expect(page.getByTestId("personal-center-recovery-bundle")).toBeVisible({ timeout: 10_000 });
      await expect(page.getByText("This bundle is displayed once.")).toBeVisible();
      await page.getByRole("button", { name: "Done" }).click();
    });

    await test.step("single-session revoke succeeds once the step-up session is fresh", async () => {
      const revokeButtons = page.getByRole("button", { name: "Revoke" });
      const initialOtherSessionCount = await revokeButtons.count();
      expect(initialOtherSessionCount).toBeGreaterThan(0);

      const revokeButton = revokeButtons.first();
      await expect(revokeButton).toBeVisible();
      await revokeButton.click();
      await page.getByTestId("personal-center-revoke-single-confirm").click();
      await expect.poll(async () => revokeButtons.count(), { timeout: 10_000 }).toBe(initialOtherSessionCount - 1);
    });

    await test.step("closing drawer returns to home", async () => {
      await page.getByRole("button", { name: "Close Personal Center" }).click();
      await expect(page).toHaveURL(/\/home$/, { timeout: 10_000 });
      await expectOperationsHome(page);
    });
  } finally {
    await secondarySession?.close();
  }
});
