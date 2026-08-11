import { expect, test } from "@playwright/test";

const sourceAvailability = [
  {
    sourceFamily: "merchant_gas_address",
    sourceStatus: "ok",
    lastCheckedAt: "2026-05-07T10:00:00Z",
    reason: "ready"
  }
];

const filterOptions = {
  networkOptions: ["ETH", "TRON"],
  coinOptions: ["ETH", "USDT"],
  healthStateOptions: ["healthy", "low_balance", "top_up_failed", "top_up_pending_or_stale"],
  sourceStatusOptions: ["ok", "degraded", "unavailable", "not_revived"],
  topUpStatusOptions: ["submitted", "processing", "succeeded", "failed", "fulfilled_recorded"],
  taskTypeOptions: ["low_balance", "top_up_failed", "stale_top_up", "source_unavailable", "usdt_low_balance"]
};

const gasAccount = {
  gasAccountRef: "gas-account-001",
  gasConfigRef: "gas-config-001",
  ecode: "M-1001",
  merchantName: "Atlas Digital",
  projectId: 9001,
  accountId: "ACC-9001",
  vaultAccountId: "VAULT-9001",
  coinId: "ETH",
  network: "ETH",
  address: "0xabc1001",
  balance: "0.12",
  threshold: "100",
  amountPerTopUp: "250",
  usdtBalance: "50",
  autoTopUpEnabled: true,
  lastConsumedAt: "2026-05-07T09:30:00Z",
  lastTopUpAt: "2026-05-07T09:40:00Z",
  health: {
    healthState: "low_balance",
    healthReason: "Below configured threshold",
    healthPriority: 10,
    recommendedAction: "Review auto top-up state",
    evaluatedAt: "2026-05-07T10:00:00Z"
  },
  sourceAvailability
};

function envelope(data: unknown): string {
  return JSON.stringify({ code: 0, data });
}

test("gas operations page supports home, ledger, top-up, configuration and guarded update smoke", async ({ page }) => {
  test.setTimeout(240_000);

  await page.route("**/admin/v1/ops/gas/foundation", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: envelope({
        moduleId: "gas_operations",
        canonicalApiRoot: "/v1/ops/gas",
        defaultRoute: "/gas-operations",
        capabilities: {
          canReadGasOperations: true,
          canUpdateConfiguration: true,
          manualTopUpAvailable: false,
          manualTopUpBlockedReason: "not_confirmed_in_p0_contract"
        },
        filterOptions,
        sourceAvailability
      })
    });
  });
  await page.route("**/admin/api/v1/operations/summary", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: envelope({
        onboardingPendingReviewCount: 0,
        collaborationPendingCount: 0
      })
    });
  });

  await page.route("**/admin/v1/ops/gas/overview**", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: envelope({
        summary: {
          actionNeededCount: 1,
          degradedCount: 1,
          unknownCount: 0,
          notAvailableCount: 0,
          allClear: false,
          lastSyncedAt: "2026-05-07T10:00:00Z",
          sourceStatus: "ok"
        },
        lookup: {
          query: "Atlas",
          supportedMatchFields: ["merchant_name", "ecode", "gas_account_ref"],
          matchedCount: 1,
          matches: [
            {
              gasAccountRef: "gas-account-001",
              matchedFields: ["merchant_name"],
              matchEvidence: [{ matchedField: "merchant_name", matchedValue: "Atlas", displayLabel: "Atlas Digital" }],
              matchLabels: ["Merchant"],
              matchRank: 1,
              matchReason: "merchant_name"
            }
          ]
        },
        needsAttention: [
          {
            taskRef: "gas-task-001",
            taskType: "low_balance",
            severity: "action_needed",
            gasAccountRef: "gas-account-001",
            merchantName: "Atlas Digital",
            projectId: 9001,
            network: "ETH",
            coinId: "ETH",
            title: "Atlas Digital gas below threshold",
            reason: "Balance is below configured threshold",
            lastSignalAt: "2026-05-07T09:55:00Z",
            targetRouteRef: "account_detail"
          }
        ],
        realtimeStatus: {
          autoTopUpProcessingCount: 1,
          staleTopUpCount: 1,
          lastSourceCheckAt: "2026-05-07T10:00:00Z"
        },
        recentActivity: {
          items: [
            {
              activityRef: "order-activity:1",
              activityType: "processing",
              gasAccountRef: "gas-account-001",
              merchantName: "Atlas Digital",
              projectId: 9001,
              businessType: "Gas Fulfill Order",
              businessRef: "8001",
              network: "ETH",
              coinId: "ETH",
              txId: null,
              status: "processing",
              gasAmount: "250",
              occurredAt: "2026-05-07T09:40:00Z",
              targetRouteRef: "top_up_records"
            }
          ],
          pagination: { page: 1, pageSize: 10, totalPages: 1, totalCount: 1 }
        },
        accountList: {
          items: [gasAccount],
          pagination: { page: 1, pageSize: 20, totalPages: 1, totalCount: 1 },
          filterOptions
        },
        sourceAvailability
      })
    });
  });

  await page.route("**/admin/v1/ops/gas/accounts/gas-account-001", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: envelope({
        account: gasAccount,
        latestConsumption: {
          gasCostId: 7001,
          txId: "0xgasconsume",
          amount: "0.01",
          network: "ETH",
          coinId: "ETH",
          createTime: "2026-05-07T09:30:00Z"
        },
        latestTopUp: {
          topUpRef: "top-up-001",
          topUpType: "order",
          status: "processing",
          amount: "250",
          cost: null,
          address: "0xabc1001",
          createdAt: "2026-05-07T09:40:00Z"
        },
        configurationCapabilities: {
          canReadGasOperations: true,
          canUpdateConfiguration: true,
          manualTopUpAvailable: false,
          manualTopUpBlockedReason: "not_confirmed_in_p0_contract"
        }
      })
    });
  });

  await page.route("**/admin/v1/ops/gas/consumption**", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: envelope({
        items: [
          {
            gasCostId: 7001,
            ecode: "M-1001",
            merchantName: "Atlas Digital",
            projectId: 9001,
            accountId: "ACC-9001",
            network: "ETH",
            coinId: "ETH",
            txId: "0xgasconsume",
            fromAddress: "0xsource",
            toAddress: "0xabc1001",
            amount: "0.01",
            amountDisplay: "0.01 ETH",
            createTime: "2026-05-07T09:30:00Z",
            txLinkAvailable: true
          }
        ],
        pagination: { page: 1, pageSize: 20, totalPages: 1, totalCount: 1 },
        sourceAvailability
      })
    });
  });

  await page.route("**/admin/v1/ops/gas/top-ups**", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: envelope({
        items: [
          {
            topUpRef: "top-up-001",
            topUpType: "order",
            topUpOrderId: 8001,
            topUpRecordId: null,
            ecode: "M-1001",
            merchantName: "Atlas Digital",
            coinId: "ETH",
            network: "ETH",
            address: "0xabc1001",
            txId: null,
            amount: "250",
            cost: null,
            status: "processing",
            isStale: true,
            createdAt: "2026-05-07T09:40:00Z",
            updatedAt: null,
            sourceFamily: "fulfill_order"
          }
        ],
        pagination: { page: 1, pageSize: 20, totalPages: 1, totalCount: 1 },
        filterOptions,
        sourceAvailability
      })
    });
  });

  await page.route("**/admin/v1/ops/gas/configuration**", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: envelope({
        items: [
          {
            gasConfigRef: "gas-config-001",
            ecode: "M-1001",
            merchantName: "Atlas Digital",
            address: "0xabc1001",
            coinId: "ETH",
            network: "ETH",
            threshold: "100",
            amountPerTopUp: "250",
            autoTopUpEnabled: true,
            sourceAvailability
          }
        ],
        capabilities: {
          canUpdateConfiguration: true,
          canManualTopUp: false
        },
        sourceAvailability
      })
    });
  });

  await page.route("**/admin/v1/ops/gas/configuration/update", async (route) => {
    const request = route.request();
    expect(request.method()).toBe("POST");
    const payload = request.postDataJSON() as { gasConfigRef: string; threshold: string; amountPerTopUp: string; reason: string };
    expect(payload).toMatchObject({
      gasConfigRef: "gas-config-001",
      threshold: "120",
      amountPerTopUp: "300",
      reason: "Raise threshold after repeated low balance signals"
    });
    await route.fulfill({
      contentType: "application/json",
      body: envelope({
        configurationChange: {
          configurationChangeId: "gas-change-001",
          gasConfigRef: "gas-config-001",
          state: "applied",
          previousThreshold: "100",
          previousAmountPerTopUp: "250",
          threshold: "120",
          amountPerTopUp: "300",
          operatorId: "ops-gas-smoke",
          submittedAt: "2026-05-07T10:10:00Z",
          operationTraceRef: "gas-trace-001"
        },
        updatedConfiguration: {
          gasConfigRef: "gas-config-001",
          threshold: "120",
          amountPerTopUp: "300"
        }
      })
    });
  });

  await page.addInitScript(() => {
    window.localStorage.setItem("cregis.admin.auth", JSON.stringify({
      token: "e2e-token",
      refreshToken: "e2e-refresh-token",
      tokenTimeout: null,
      refreshTokenTimeout: null,
      user: {
        username: "ops-gas-smoke",
        email: "ops-gas-smoke@cregis.local",
        roles: ["OPERATIONS", "SYSTEM_ADMIN"]
      },
      mfa: {
        totp: true,
        passkey: false,
        verified: true
      }
    }));
    window.localStorage.setItem("POST_AUTH_ROUTE_STATE", JSON.stringify({
      routeTarget: "workbench_entry",
      authorizedEntryIds: ["operations"],
      currentEntryId: "operations",
      handoffReasonSummary: null
    }));
    window.sessionStorage.setItem("AUTH_PENDING_DESTINATION", JSON.stringify({
      postAuthRoute: {
        routeTarget: "workbench_entry",
        authorizedEntryIds: ["operations"],
        currentEntryId: "operations",
        handoffReasonSummary: null
      },
      returnTarget: "/gas-operations"
    }));
  });

  const consoleErrors: string[] = [];
  const failedResponses: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") {
      consoleErrors.push(message.text());
    }
  });
  page.on("response", (response) => {
    if (response.status() >= 500) {
      failedResponses.push(`${response.status()} ${response.url()}`);
    }
  });

  await page.goto("/gas-operations");
  await expect(page.getByRole("heading", { name: "Gas Operations Home" })).toBeVisible();
  await expect(page.getByText("Atlas Digital gas below threshold")).toBeVisible();
  await expect(page.getByText("0.01 ETH")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Business Analytics" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Service Quality" })).toBeVisible();

  await page.getByRole("button", { name: "View Detail" }).first().click();
  await expect(page.getByLabel("Gas account detail")).toContainText("Manual top-up is unavailable");
  await expect(page.getByLabel("Gas account detail")).toContainText("merchant_gas_address");

  await page.goto("/gas-operations/consumption-ledger");
  await expect(page).toHaveURL(/\/gas-operations\/consumption-ledger/);
  await expect(page.getByRole("heading", { name: "Consumption Ledger" })).toBeVisible();
  await expect(page.getByText("0xgasconsume")).toBeVisible();

  await page.goto("/gas-operations/auto-top-up-records");
  await expect(page).toHaveURL(/\/gas-operations\/auto-top-up-records/);
  await expect(page.getByRole("heading", { name: "Auto Top-up Records" })).toBeVisible();
  await expect(page.getByText("stale processing")).toBeVisible();

  await page.goto("/gas-operations/configuration-guardrails");
  await expect(page).toHaveURL(/\/gas-operations\/configuration-guardrails/);
  await expect(page.getByText("Configuration Guardrails", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Current Configuration" })).toBeVisible();
  await page.getByLabel("Merchant Code").fill("M-1001");
  await page.getByRole("region", { name: "Configuration filters" }).getByRole("button", { name: "Search" }).click();
  await page.getByRole("button", { name: /Atlas Digital/ }).click();
  await page.getByRole("textbox", { name: "Threshold", exact: true }).fill("120");
  await page.getByRole("textbox", { name: /Amount per top-up/ }).fill("300");
  await page.getByRole("textbox", { name: "Reason", exact: true }).fill("Raise threshold after repeated low balance signals");
  await page.getByRole("button", { name: "Submit Change" }).click();
  await expect(page.getByText("Trace reference: gas-trace-001")).toBeVisible();

  expect(failedResponses).toEqual([]);
  expect(consoleErrors).toEqual([]);
});
