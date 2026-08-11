import { test, expect, type Page } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { loginToOperations } from "./support/strong-auth";

const prototypeUrl = process.env.ADMIN_QA_PROTOTYPE_URL
  || pathToFileURL(`${process.cwd()}/../../docs/prototype/custody-admin-prototype/pages/v2/merchant-detail-v2.html`).href;

async function collectActualEvidence(page: Page) {
  return page.evaluate(() => {
    const topHeadings = Array.from(document.querySelectorAll(".top-grid .panel-head strong, .detail-grid h2"))
      .map((node) => node.textContent?.trim())
      .filter(Boolean);
    const detailHeadings = Array.from(document.querySelectorAll(".detail-grid .panel-head strong, .detail-panel h2"))
      .map((node) => node.textContent?.trim())
      .filter(Boolean);
    const actionHeading = document.querySelector(".panel-span .panel-head strong")?.textContent?.trim() || "";
    const actionLabels = Array.from(document.querySelectorAll(".merchant-action-grid .action-label"))
      .map((node) => node.textContent?.trim())
      .filter(Boolean);
    return { topHeadings, detailHeadings, actionHeading, actionLabels };
  });
}

async function collectPrototypeEvidence(page: Page) {
  return page.evaluate(() => {
    const topHeadings = Array.from(document.querySelectorAll(".top-grid .panel-head strong"))
      .map((node) => node.textContent?.trim())
      .filter(Boolean);
    const detailHeadings = Array.from(document.querySelectorAll(".detail-grid .panel-head strong"))
      .map((node) => node.textContent?.trim())
      .filter(Boolean);
    const actionHeading = document.querySelector(".panel-span .panel-head strong")?.textContent?.trim() || "";
    const actionLabels = Array.from(document.querySelectorAll(".action-grid .action-label"))
      .map((node) => node.textContent?.trim())
      .filter(Boolean);
    return { topHeadings, detailHeadings, actionHeading, actionLabels };
  });
}

test("merchant detail qa-only report", async ({ page, context }) => {
  test.setTimeout(240_000);

  await loginToOperations(page);

  console.log("[merchant-detail-qa] goto merchants");
  await page.goto("/merchants");
  await expect(page.getByTestId("ops-merchant-list-page").or(page.getByTestId("merchant-list-page"))).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/Loading (onboarded )?merchants\.\.\./)).toHaveCount(0, { timeout: 20_000 });
  await expect(page.locator(".merchant-table tbody tr, .data-table tbody tr")).not.toHaveCount(0, { timeout: 20_000 });
  console.log("[merchant-detail-qa] merchants visible, open first row");
  const explicitOpen = page.locator('[data-testid^="merchant-open-"]').first();
  if (await explicitOpen.isVisible().catch(() => false)) {
    await explicitOpen.click();
  } else {
    await page.locator(".data-table tbody tr, .merchant-table tbody tr").first().click();
  }

  await expect(page.getByTestId("ops-merchant-detail-page").or(page.getByTestId("merchant-detail-page"))).toBeVisible({ timeout: 30_000 });
  console.log("[merchant-detail-qa] merchant detail visible, collecting evidence");
  await page.screenshot({ path: "/tmp/admin-merchant-detail-actual.png", fullPage: true });
  const actual = await collectActualEvidence(page);

  const prototypePage = await context.newPage();
  await prototypePage.goto(prototypeUrl);
  await prototypePage.screenshot({ path: "/tmp/admin-merchant-detail-prototype.png", fullPage: true });
  const prototype = await collectPrototypeEvidence(prototypePage);
  await prototypePage.close();

  console.log(JSON.stringify({
    actual,
    prototype,
    actualScreenshot: "/tmp/admin-merchant-detail-actual.png",
    prototypeScreenshot: "/tmp/admin-merchant-detail-prototype.png"
  }, null, 2));
});
