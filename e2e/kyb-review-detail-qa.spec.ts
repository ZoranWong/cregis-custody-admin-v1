import { test, expect } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { loginToOperations } from "./support/strong-auth";

const prototypeUrl = process.env.ADMIN_QA_PROTOTYPE_URL
  || pathToFileURL(`${process.cwd()}/../../docs/prototype/custody-admin-prototype/pages/v2/kyb-review-detail-v2.html`).href;

async function collectActualEvidence(page: Page) {
  return page.evaluate(() => {
    const topHeadings = Array.from(document.querySelectorAll(".top-grid .panel-head strong"))
      .map((node) => node.textContent?.trim())
      .filter(Boolean);
    const detailHeadings = Array.from(document.querySelectorAll(".detail-grid .panel-head strong"))
      .map((node) => node.textContent?.trim())
      .filter(Boolean);
    const decisionHeading = document.querySelector(".detail-shell > .panel .panel-head strong")?.textContent?.trim() || "";
    const supportingEyebrow = document.querySelector(".supporting-eyebrow")?.textContent?.trim() || "";
    const supportingHeading = document.querySelector(".supporting-head h3")?.textContent?.trim() || "";
    const supportingPanels = Array.from(document.querySelectorAll(".supporting-grid .panel-head strong"))
      .map((node) => node.textContent?.trim())
      .filter(Boolean);
    return { topHeadings, detailHeadings, decisionHeading, supportingEyebrow, supportingHeading, supportingPanels };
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
    const decisionHeading = document.querySelector(".panel:nth-of-type(3) .panel-head strong")?.textContent?.trim() || "";
    return { topHeadings, detailHeadings, decisionHeading, supportingEyebrow: "", supportingHeading: "", supportingPanels: [] as string[] };
  });
}

test("kyb review detail qa-only report", async ({ page, context }) => {
  test.setTimeout(240_000);

  await loginToOperations(page);

  await page.goto("/kyb");
  await expect(page.getByTestId("kyb-workbench-page")).toBeVisible({ timeout: 30_000 });
  await expect(page.locator(".kyb-table tbody tr")).not.toHaveCount(0, { timeout: 20_000 });
  await page.locator("[data-testid^='kyb-case-open-']").first().click();

  await expect(page.getByTestId("kyb-case-detail-page")).toBeVisible({ timeout: 30_000 });
  await page.screenshot({ path: "/tmp/admin-kyb-review-detail-actual.png", fullPage: true });
  const actual = await collectActualEvidence(page);

  const prototypePage = await context.newPage();
  await prototypePage.goto(prototypeUrl);
  await prototypePage.screenshot({ path: "/tmp/admin-kyb-review-detail-prototype.png", fullPage: true });
  const prototype = await collectPrototypeEvidence(prototypePage);
  await prototypePage.close();

  console.log(JSON.stringify({
    actual,
    prototype,
    actualScreenshot: "/tmp/admin-kyb-review-detail-actual.png",
    prototypeScreenshot: "/tmp/admin-kyb-review-detail-prototype.png"
  }, null, 2));
});
