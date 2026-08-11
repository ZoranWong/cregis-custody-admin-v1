import { expect, test } from "@playwright/test";

test("operations home merchant lifecycle summary and routing smoke", async ({ page }) => {
  test.setTimeout(240_000);

  await page.route("**/admin/api/v1/ops/home/surface", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        code: 0,
        data: {
          summaryCards: {
            onboardingCount: 3,
            supplementPendingCount: 1,
            slaWarningCount: 2,
            expiryCount: 2,
          },
          todoList: {
            totalCount: 2,
            items: [
              {
                title: "Atlas Digital · Supplement requested",
                sourceModule: "onboarding",
                priority: "P0",
                viewAction: "/onboarding/APP-1001",
                processAction: "/onboarding/APP-1001",
                context: "Certificate of incorporation and current UBO register are missing.",
              },
              {
                title: "Lumen Pay · Renewal warning",
                sourceModule: "merchant",
                priority: "P1",
                viewAction: "/merchants/M-2002",
                processAction: "/merchants/M-2002",
                context: "Expiry date 2026-05-17",
              },
            ],
          },
          quickActions: {
            modules: [
              { moduleId: "merchant_onboarding", label: "Merchant Onboarding", target: "/onboarding" },
              { moduleId: "merchant_management", label: "Merchant Management", target: "/merchants" },
            ],
          },
          dataSourceStatus: [
            { name: "merchant_onboarding", label: "Merchant Onboarding", state: "ok" },
            { name: "merchant_management", label: "Merchant Management", state: "ok" },
            { name: "onboarding_ticket_context", label: "Onboarding Ticket Context", state: "degraded" },
          ],
        },
      }),
    });
  });
  await page.route("**/admin/api/v1/operations/summary", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        code: 0,
        data: {
          onboardingPendingReviewCount: 3,
          collaborationPendingCount: 0,
        },
      }),
    });
  });
  await page.addInitScript(() => {
    window.localStorage.setItem("cregis.admin.auth", JSON.stringify({
      token: "e2e-token",
      refreshToken: "e2e-refresh-token",
      tokenTimeout: null,
      refreshTokenTimeout: null,
      user: {
        username: "ops-home-smoke",
        email: "ops-home-smoke@cregis.local",
        roles: ["OPERATIONS"],
      },
      mfa: {
        totp: true,
        passkey: false,
        verified: true,
      },
    }));
    window.localStorage.setItem("POST_AUTH_ROUTE_STATE", JSON.stringify({
      routeTarget: "workbench_entry",
      authorizedEntryIds: ["operations"],
      currentEntryId: "operations",
      handoffReasonSummary: null,
    }));
    window.sessionStorage.setItem("AUTH_PENDING_DESTINATION", JSON.stringify({
      postAuthRoute: {
        routeTarget: "workbench_entry",
        authorizedEntryIds: ["operations"],
        currentEntryId: "operations",
        handoffReasonSummary: null,
      },
      returnTarget: null,
    }));
  });

  await page.goto("/home");
  await expect(page.getByRole("heading", { name: "Merchant Lifecycle" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("Onboarding pending")).toBeVisible();
  await expect(page.getByText("Supplement follow-up")).toBeVisible();
  await expect(page.getByText("SLA warnings")).toBeVisible();
  await expect(page.getByText("Inactive merchants")).toBeVisible();
  await expect(page.getByText("Atlas Digital · Supplement requested")).toBeVisible();
  await expect(page.getByText("Lumen Pay · Renewal warning")).toBeVisible();
  await expect(page.getByRole("link", { name: "Business Analytics" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Service Quality" })).toBeVisible();
  await expect(page.getByText("Collaboration Tickets")).toHaveCount(0);

  await page.getByRole("button", { name: "Process" }).first().click();
  await expect(page).toHaveURL(/\/onboarding\/APP-1001$/);

  await page.goto("/home");
  await page.getByRole("button", { name: /Inactive merchants/ }).click();
  await expect(page).toHaveURL(/\/merchants\?status=INACTIVE$/);
});
