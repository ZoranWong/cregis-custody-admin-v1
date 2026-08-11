import { expect, test } from "@playwright/test";
import { loginToOperations } from "./support/strong-auth";

const travelRulePages = [
  {
    path: "/compliance/travel-rule/workbench",
    heading: "Travel Rule Workbench",
    markers: ["TRC-2026-0506-001", "Atlas Pay SG", "Pending review"],
    drawerMarkers: ["Review Action", "VASP Facts", "Exchange Summary"],
  },
  {
    path: "/compliance/travel-rule/exchange-status",
    heading: "Travel Rule Exchange & Evidence",
    markers: ["TRE-2026-0506-001", "Harbor VASP HK", "ACKNOWLEDGED"],
    drawerMarkers: ["Exchange Status", "VASP Minimal Facts", "Exception Actions"],
  },
  {
    path: "/compliance/travel-rule/configuration",
    heading: "Travel Rule Configuration",
    markers: ["TR-CONFIG-v2.4", "Cross-border high value", "Approval Guardrail", "Simulation not available"],
    drawerMarkers: [],
  },
];

test("ML-007 Travel Rule pages read backend facade without runtime errors", async ({ page }, testInfo) => {
  test.setTimeout(240_000);
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

  page.on("console", (message) => {
    if (message.type() !== "error") {
      return;
    }
    const location = message.location();
    if (location.url.endsWith("/favicon.ico")) {
      return;
    }
    consoleErrors.push(`${message.text()} @ ${location.url}:${location.lineNumber}:${location.columnNumber}`);
  });
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await loginToOperations(page);

  for (const target of travelRulePages) {
    await page.goto(target.path);
    await expect(page).toHaveURL(new RegExp(`${target.path}$`));
    await expect(page.getByRole("heading", { name: target.heading })).toBeVisible({ timeout: 30_000 });
    for (const marker of target.markers) {
      await expect(page.getByText(marker, { exact: false }).first()).toBeVisible({ timeout: 30_000 });
    }
    if (target.drawerMarkers.length > 0) {
      await page.locator("tbody tr").first().click();
      for (const marker of target.drawerMarkers) {
        await expect(page.getByText(marker, { exact: false }).first()).toBeVisible({ timeout: 30_000 });
      }
    }
    const screenshotName = target.path.replace(/^\//, "").replaceAll("/", "-");
    await page.screenshot({ path: testInfo.outputPath(`${screenshotName}.png`) });
  }

  expect(consoleErrors, "browser console errors").toEqual([]);
  expect(pageErrors, "page runtime errors").toEqual([]);
});
