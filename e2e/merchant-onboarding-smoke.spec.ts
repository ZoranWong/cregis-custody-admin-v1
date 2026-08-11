import { expect, test } from "@playwright/test";
import { loginToOperations } from "./support/strong-auth";

test("merchant onboarding list and detail smoke", async ({ page }) => {
  test.setTimeout(240_000);
  const communicationContent = `Called merchant and confirmed missing documents. ${Date.now()}`;

  await loginToOperations(page);

  await page.goto("/onboarding");
  await expect(page.getByRole("heading", { name: "Merchant Onboarding Queue" })).toBeVisible({ timeout: 30_000 });
  await expect(page.locator("thead th")).toHaveText([
    "Merchant",
    "Type",
    "Case",
    "Provider-neutral state",
    "Owner",
    "SLA",
    "Handoff",
    "Blocking signal",
    "Updated",
  ]);
  await expect(page.getByText("Atlas Digital")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText("missing documents")).toBeVisible();
  await expect(page.getByText("terminal and handed_off hidden unless explicitly included")).toBeVisible();

  await page.getByText("Atlas Digital").click();
  await expect(page).toHaveURL(/\/onboarding\/APP-1001$/);
  await expect(page.getByRole("heading", { name: "Atlas Digital" })).toBeVisible();
  const caseHeader = page.locator("article").filter({
    has: page.getByRole("heading", { name: "Case header" }),
  });
  await expect(caseHeader).toBeVisible();
  await expect(caseHeader.getByText("APP-1001")).toBeVisible();
  await expect(caseHeader.getByText("Supplement requested")).toBeVisible();
  await expect(caseHeader.getByText("Certificate of incorporation and current UBO register are missing.")).toBeVisible();
  const ticketContext = page.locator("article").filter({
    has: page.getByRole("heading", { name: "TK-001 ticket references" }),
  });
  await expect(ticketContext).toBeVisible();
  await expect(ticketContext.getByText("TK-202604-001")).toBeVisible();
  await expect(ticketContext.getByText("Operations Reviewer")).toBeVisible();
  await expect(page.getByRole("heading", { name: "KYB context" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Review coordination" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Trace / handoff / terminal summary" })).toBeVisible();
  await expect(ticketContext.getByRole("button", { name: "Open ticket" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Open Merchant Management" })).toBeDisabled();

  await page.getByLabel("Communication content").fill(communicationContent);
  await page.getByRole("button", { name: "Add" }).click();
  await expect(page.getByText(communicationContent)).toBeVisible({ timeout: 20_000 });

  const communicationRecords = page.locator("article").filter({
    has: page.getByRole("heading", { name: "Communication timeline" }),
  });
  const communicationRows = communicationRecords.locator(".timeline-row");
  const rowCountBeforeReminder = await communicationRows.count();
  await page.getByRole("button", { name: "Send supplement reminder" }).click();
  await expect.poll(async () => communicationRows.count(), { timeout: 20_000 }).toBeGreaterThan(rowCountBeforeReminder);
  await expect(communicationRows.first()).toContainText("supplement reminder");
  await expect(communicationRows.first()).toContainText("Supplement reminder sent from Merchant Onboarding.");
  await expect(page.getByText("in_progress").first()).toBeVisible();

  await ticketContext.getByRole("button", { name: "Open ticket" }).click();
  await expect(page.getByText("Ticket reference ready")).toBeVisible();
  await expect(page).toHaveURL(/\/onboarding\/APP-1001$/);
});
