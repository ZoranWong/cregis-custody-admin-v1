import { test, expect, type Page } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { loginToOperations } from "./support/strong-auth";

const prototypeUrl = process.env.ADMIN_QA_PROTOTYPE_URL
  || pathToFileURL(`${process.cwd()}/../../docs/prototype/custody-admin-prototype/pages/v2/kyb-review-list-v2.html`).href;

async function collectActualEvidence(page: Page) {
  return page.evaluate(() => {
    const summaryLabels = Array.from(document.querySelectorAll(".summary-strip .summary-label"))
      .map((node) => node.textContent?.trim())
      .filter(Boolean);
    const viewChips = Array.from(document.querySelectorAll(".view-strip .view-chip"))
      .map((node) => node.textContent?.trim())
      .filter(Boolean);
    const queueTitle = document.querySelector(".queue-stage .panel-head strong")?.textContent?.trim() || "";
    const queueMeta = document.querySelector(".queue-stage .panel-head .panel-meta")?.textContent?.trim() || "";
    const queueHint = document.querySelector(".queue-headline .queue-inline:last-child .badge")?.textContent?.trim() || "";
    const primaryTabs = [
      document.querySelector("[data-testid='kyb-case-queue-tab']")?.textContent?.trim() || "",
      document.querySelector("[data-testid='kyb-task-queue-tab']")?.textContent?.trim() || ""
    ].filter(Boolean);
    return { summaryLabels, viewChips, queueTitle, queueMeta, queueHint, primaryTabs };
  });
}

async function collectPrototypeEvidence(page: Page) {
  return page.evaluate(() => {
    const summaryLabels = Array.from(document.querySelectorAll(".summary-strip .summary-label"))
      .map((node) => node.textContent?.trim())
      .filter(Boolean);
    const viewChips = Array.from(document.querySelectorAll(".view-strip .view-chip"))
      .map((node) => node.textContent?.trim())
      .filter(Boolean);
    const queueTitle = document.querySelector(".queue-stage .panel-head strong")?.textContent?.trim() || "";
    const queueMeta = document.querySelector("#queueViewBadge")?.textContent?.trim() || "";
    const queueHint = document.querySelector("#queueHint")?.textContent?.trim() || "";
    return { summaryLabels, viewChips, queueTitle, queueMeta, queueHint, primaryTabs: [] as string[] };
  });
}

test("onboarding workbench qa-only report", async ({ page, context }) => {
  test.setTimeout(240_000);

  await loginToOperations(page);

  await page.goto("/kyb");
  await expect(page.getByTestId("kyb-workbench-page")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("Loading KYB workbench...")).toHaveCount(0, { timeout: 20_000 });
  await expect(page.locator(".queue-stage .table-shell")).toBeVisible({ timeout: 20_000 });

  await page.screenshot({ path: "/tmp/admin-onboarding-workbench-actual.png", fullPage: true });
  const actual = await collectActualEvidence(page);

  const prototypePage = await context.newPage();
  await prototypePage.goto(prototypeUrl);
  await prototypePage.screenshot({ path: "/tmp/admin-onboarding-workbench-prototype.png", fullPage: true });
  const prototype = await collectPrototypeEvidence(prototypePage);
  await prototypePage.close();

  console.log(JSON.stringify({
    actual,
    prototype,
    actualScreenshot: "/tmp/admin-onboarding-workbench-actual.png",
    prototypeScreenshot: "/tmp/admin-onboarding-workbench-prototype.png"
  }, null, 2));
});
