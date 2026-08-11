import { expect, test } from "@playwright/test";
import { loginToOperations } from "./support/strong-auth";

test("onboarded merchant management smoke", async ({ page }) => {
  test.setTimeout(240_000);

  await loginToOperations(page);

  await page.goto("/merchants");
  await expect(page.getByRole("heading", { name: "Onboarded Merchants" })).toBeVisible({ timeout: 30_000 });
  await expect(page.locator("thead th")).toHaveText([
    /Updated/,
    /Merchant/,
    /Status/,
    /Segment/,
    "AUC",
    "Renewal",
    "Service",
    "Owner",
    "Context",
    "Open",
  ]);
  await expect(page.locator("tbody tr")).not.toHaveCount(0, { timeout: 20_000 });
  await expect(page.getByText("Atlas Digital")).toHaveCount(0);
  await expect(page.getByText("Supplement requested")).toHaveCount(0);
  await expect(page.getByText("KYB in review")).toHaveCount(0);

  const firstMerchantName = (await page.locator("tbody tr .cell-title").first().textContent())?.trim();
  expect(firstMerchantName).toBeTruthy();
  await page.locator("tbody tr").first().click();
  await expect(page).toHaveURL(/\/merchants\/[^/]+$/);
  await expect(page.getByRole("heading", { name: firstMerchantName! })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Merchant profile" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Associated group" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Onboarding source" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Operation timeline" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Notification records" })).toBeVisible();
  await expect(page.getByText("Open KYB")).toHaveCount(0);

  const notificationRecords = page.locator("article").filter({
    has: page.getByRole("heading", { name: "Notification records" }),
  });
  const notificationRows = notificationRecords.locator(".timeline-row");
  const rowCountBeforeReminder = await notificationRows.count();
  const timelineRows = page.locator("article").filter({
    has: page.getByRole("heading", { name: "Operation timeline" }),
  }).locator(".timeline-row");
  const timelineRowCountBeforeReminder = await timelineRows.count();
  await page.getByRole("button", { name: "Send renewal reminder" }).click();
  await expect.poll(async () => timelineRows.count(), { timeout: 20_000 }).toBeGreaterThan(timelineRowCountBeforeReminder);
  await expect(timelineRows.first()).toContainText("Renewal reminder staged from Merchant Management.");
  await expect(notificationRows).toHaveCount(rowCountBeforeReminder);

  await page.goto("/merchant-notifications");
  await expect(page.getByRole("heading", { name: "Message Notifications" })).toBeVisible();
  await expect(page.getByTestId("ops-message-notification-page")).toBeVisible();
  await expect(page.getByText(/Loading notification history\.\.\./)).toHaveCount(0, { timeout: 20_000 });
  const notificationHeaders = page.locator("thead th");
  if (await notificationHeaders.count()) {
    await expect(notificationHeaders).toHaveText([
      "Title",
      "Type",
      "Sent at",
      "Receivers",
      "Status",
    ]);
  } else {
    await expect(page.getByText("No merchant notifications have been recorded.")).toBeVisible();
  }
});
