import { test, expect } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { loginToOperations } from "./support/strong-auth";

test("generate first activation link", async ({ page }) => {
  test.setTimeout(240_000);

  await loginToOperations(page);

  await page.goto("/system/employees");
  await expect(page.getByTestId("employee-management-page")).toBeVisible({ timeout: 15_000 });

  const uniqueEmail = `first.activation.${Date.now()}@cregis.com`;
  const activationResponsePromise = page.waitForResponse((response) =>
    response.url().includes("/admin/system/staff/add") && response.request().method() === "POST",
  );

  await page.getByTestId("employee-management-page").getByRole("button", { name: /^Create User$/i }).click();
  await page.getByPlaceholder("Enter full name").fill("First Activation QA");
  await page.getByPlaceholder("Enter work email").fill(uniqueEmail);
  await page.getByRole("button", { name: /^Create & Send Invite$/i }).click();

  const activationResponse = await activationResponsePromise;
  const activationJson = await activationResponse.json() as { data?: { activation_link_path?: string } };
  const activationLinkPath = activationJson.data?.activation_link_path;
  expect(activationLinkPath).toBeTruthy();

  const fullUrl = new URL(activationLinkPath!, page.url()).toString();
  writeFileSync("/tmp/ml001-activation-link.txt", `${fullUrl}\n${uniqueEmail}\n`, "utf8");
});
