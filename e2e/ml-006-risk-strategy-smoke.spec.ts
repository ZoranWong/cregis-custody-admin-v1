import { expect, test } from "@playwright/test";
import { loginToOperations } from "./support/strong-auth";

test("ML-006 risk strategy pages are reachable from authorized Risk navigation", async ({ page }) => {
  test.setTimeout(240_000);

  await loginToOperations(page);

  await page.goto("/risk/strategy/rules");
  await expect(page).toHaveURL(/\/risk\/strategy\/rules$/);
  await expect(page.getByRole("heading", { name: "Rule Governance" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("link", { name: "Rule Governance" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Effectiveness Analysis" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Risk Profile & Appetite" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Review Tickets/ })).toBeVisible();
  await expect(page.getByRole("table").getByText("High amount KYT screening")).toBeVisible({ timeout: 30_000 });

  await page.getByRole("link", { name: "Effectiveness Analysis" }).click();
  await expect(page).toHaveURL(/\/risk\/strategy\/effectiveness$/);
  await expect(page.getByRole("heading", { name: "Effectiveness Analysis" })).toBeVisible({ timeout: 30_000 });
  await expect(page.locator(".metric-card")).toContainText(/hits/i, { timeout: 30_000 });
  await expect(page.getByText("FP Rate:")).toBeVisible();

  await page.goto("/risk/strategy/reviews");
  await expect(page).toHaveURL(/\/risk\/strategy\/reviews$/);
  await expect(page.getByRole("heading", { name: "Rule Governance" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("table").getByText("not submitted")).toBeVisible({ timeout: 30_000 });

  await page.getByRole("link", { name: "Risk Profile & Appetite" }).click();
  await expect(page).toHaveURL(/\/risk\/strategy\/appetite$/);
  await expect(page.getByRole("heading", { name: "Risk Profile & Appetite" })).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: /Risk Appetite Config/ }).click();
  await expect(page.getByText("Appetite status")).toBeVisible({ timeout: 30_000 });
});
