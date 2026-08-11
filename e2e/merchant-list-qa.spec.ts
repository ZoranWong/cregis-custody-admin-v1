import { test, expect, type Page } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { loginToOperations } from "./support/strong-auth";

const prototypeUrl = process.env.ADMIN_QA_PROTOTYPE_URL
  || pathToFileURL(`${process.cwd()}/../../docs/prototype/custody-admin-bootstrap-prototype/pages/ops-merchant-list.html`).href;

async function collectMerchantListEvidence(page: Page) {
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

test("merchant list qa-only report", async ({ page, context }) => {
  test.setTimeout(240_000);

  await loginToOperations(page);

  console.log("[merchant-qa] goto merchants");
  await page.goto("/merchants");
  await expect(page.getByTestId("ops-merchant-list-page")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("Loading merchants...")).toHaveCount(0, { timeout: 20_000 });
  await expect(page.locator(".merchant-table thead th")).not.toHaveCount(0, { timeout: 20_000 });
  console.log("[merchant-qa] merchants visible, collecting evidence");
  await page.screenshot({ path: "/tmp/admin-merchant-list-actual.png", fullPage: true });
  const actual = await collectMerchantListEvidence(page);

  const prototypePage = await context.newPage();
  await prototypePage.goto(prototypeUrl);
  await prototypePage.screenshot({ path: "/tmp/admin-merchant-list-prototype.png", fullPage: true });
  const prototype = await collectMerchantListEvidence(prototypePage);
  await prototypePage.close();

  console.log(JSON.stringify({
    actual,
    prototype,
    actualScreenshot: "/tmp/admin-merchant-list-actual.png",
    prototypeScreenshot: "/tmp/admin-merchant-list-prototype.png"
  }, null, 2));
});
