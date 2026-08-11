import { expect, test } from "@playwright/test";
import { loginToOperations } from "./support/strong-auth";

test("ML-005 provider-neutral onboarding foundation smoke", async ({ page }) => {
  test.setTimeout(240_000);

  await loginToOperations(page);

  await page.goto("/onboarding/APP-1001");
  await expect(page.getByTestId("ops-onboarding-detail-page")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "Atlas Digital" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Approve$/i })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Reject$/i })).toHaveCount(0);

  await page.getByRole("button", { name: "Refresh provider-neutral status" }).click();
  await expect(page.getByText("Provider-neutral refresh result: deferred.")).toBeVisible({ timeout: 20_000 });
  await expect.poll(
    async () => page.getByText("Provider-neutral refresh requested; upstream provider sync is deferred.").count(),
    { timeout: 20_000 },
  ).toBeGreaterThan(0);
  await expect(page).toHaveURL(/\/onboarding\/APP-1001$/);

  const ticketContext = page.locator("article").filter({
    has: page.getByRole("heading", { name: "TK-001 ticket references" }),
  });
  await ticketContext.getByRole("button", { name: "Open ticket" }).click();
  await expect(page.getByText("Ticket reference ready")).toBeVisible();
  await expect(page).toHaveURL(/\/onboarding\/APP-1001$/);

  await page.goto("/onboarding");
  await expect(page.getByText("terminal and handed_off hidden unless explicitly included")).toBeVisible();
  await expect(page.getByText("Cedar Remit")).toHaveCount(0);
  await expect(page.getByText("Orion Treasury")).toHaveCount(0);
  await page.getByLabel("Include terminal").check();
  await page.getByLabel("Include handed-off").check();
  await expect(page.getByText("Cedar Remit")).toBeVisible();
  await expect(page.getByText("Orion Treasury")).toBeVisible();

  await page.goto("/onboarding/APP-1003");
  await expect(page.getByRole("heading", { name: "Harbor Settlement" })).toBeVisible({ timeout: 30_000 });
  const handoffSummary = page.locator("section").filter({
    has: page.getByRole("heading", { name: "Trace / handoff / terminal summary" }),
  });
  await expect(handoffSummary).toBeVisible();
  await expect(handoffSummary.getByRole("button", { name: "Open Merchant Management" })).toBeEnabled();
  await handoffSummary.getByRole("button", { name: "Open Merchant Management" }).click();
  await expect(page).toHaveURL(/\/merchants\/MCH-1003$/);
  await expect(page.getByRole("heading", { name: "Harbor Settlement" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Merchant profile" })).toBeVisible();
});
