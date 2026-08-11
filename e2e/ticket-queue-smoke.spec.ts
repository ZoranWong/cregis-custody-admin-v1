import { expect, test } from "@playwright/test";
import { loginToOperations } from "./support/strong-auth";

test("shared ticket queue and detail smoke", async ({ page }) => {
  test.setTimeout(240_000);

  await loginToOperations(page);

  await page.goto("/tickets");
  await expect(page.getByRole("heading", { name: "Ticket Queue" })).toBeVisible({ timeout: 30_000 });
  await expect(page.locator(".ticket-table thead th")).toHaveText([
    "TK-ID",
    "Title",
    "Type",
    "Source",
    "Urgency",
    "Status",
    "SLA",
    "Assignee",
  ]);
  await expect(page.getByRole("link", { name: "TK-202604-001" })).toBeVisible({ timeout: 20_000 });

  await page.getByRole("link", { name: "TK-202604-001" }).click();
  await expect(page).toHaveURL(/\/tickets\/TK-1$/);
  await expect(page.getByRole("heading", { name: "KYB review needs operation follow-up" })).toBeVisible();
  await expect(page.getByText("domain_processing", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Audit trail" })).toBeVisible();

  await expect(page.getByRole("button", { name: "Add comment" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Attach evidence" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Attach KYB refs" })).toBeEnabled();

  await expect(page.getByRole("button", { name: "Start progress" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Submit completion" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Close resolved" })).toBeVisible();
});
