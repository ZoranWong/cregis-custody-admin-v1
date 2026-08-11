import { expect, test } from "@playwright/test";

const ticketV1 = {
  ticket: {
    ticketId: "TK-1",
    ticketNumber: "TK-202604-001",
    title: "KYB review needs operation follow-up",
    ticketType: "kyb_review",
    engineState: "assigned",
    displayStatus: "new",
    urgency: "high",
    creator: { accountId: "creator-01", displayName: "Ticket Creator" },
    assignee: { accountId: "ops-reviewer-01", displayName: "Operations Reviewer" },
    createdAt: "2026-04-29 10:00:00",
  },
  businessContext: {
    merchant: { merchantId: "M-1001", displayName: "Atlas Digital" },
    upstreamTriggerSource: "kyb",
    currentQueue: "domain_processing",
    sla: { remainingText: "4h 20m", ratioRemaining: 0.64, breached: false, severity: "warning" },
  },
  detail: {
    description: "Merchant KYB review requires supplemental ownership evidence.",
    typeExtensionSummary: "KYB refs attached: subject=merchant-subject-1, case=kyb-case-1",
  },
  followUpRefs: [],
  evidenceRefs: [],
  comments: [],
  auditEvents: [
    {
      eventId: "AUD-TK-1-1",
      ticketId: "TK-1",
      eventType: "create",
      actor: "Operations Reviewer",
      actorType: "system",
      occurredAt: "2026-04-29 10:00:00",
      summary: "Created KYB review ticket",
    },
  ],
  availableActions: ["start_progress", "reassign", "add_comment", "add_evidence"],
  actionPermissions: {
    start_progress: { enabled: true },
    reassign: { enabled: true },
    add_comment: { enabled: true },
    add_evidence: { enabled: true },
    submit_completion: { enabled: false, disabledReason: "Action is unavailable for the current ticket state or role." },
    close: { enabled: false, disabledReason: "Action is unavailable for the current ticket state or role." },
    withdraw: { enabled: false, disabledReason: "Action is unavailable for the current ticket state or role." },
  },
  ticketVersion: 1,
};

const ticketV3 = {
  ...ticketV1,
  ticket: {
    ...ticketV1.ticket,
    engineState: "in_progress",
    displayStatus: "in_progress",
  },
  auditEvents: [
    ...ticketV1.auditEvents,
    {
      eventId: "AUD-TK-1-2",
      ticketId: "TK-1",
      eventType: "status_change",
      actor: "Operations Reviewer",
      actorType: "assignee",
      occurredAt: "2026-04-29 10:03:00",
      summary: "Started progress from another session",
    },
  ],
  availableActions: ["reassign", "add_comment", "add_evidence", "submit_completion", "withdraw"],
  actionPermissions: {
    ...ticketV1.actionPermissions,
    start_progress: { enabled: false, disabledReason: "Action is unavailable for the current ticket state or role." },
    submit_completion: { enabled: true },
    withdraw: { enabled: true },
  },
  ticketVersion: 3,
};

test("ticket queue and detail handle persisted read model and stale version refresh", async ({ page }) => {
  test.setTimeout(120_000);
  let detailReads = 0;

  await page.route("**/admin/api/v1/operations/summary", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ code: 0, data: { onboardingPendingReviewCount: 1 } }),
    });
  });
  await page.route("**/admin/v1/auth/session/continuity**", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        code: 0,
        data: {
          continuity_state: "restorable_session",
          return_target_state: "target_still_authorized",
          reentry_reason: null,
          post_auth_route: {
            route_target: "workbench_entry",
            authorized_entry_ids: ["operations"],
            current_entry_id: "operations",
            handoff_reason_summary: null,
          },
        },
      }),
    });
  });
  await page.route("**/admin/api/v1/tickets?**", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        code: 0,
        data: {
          items: [
            {
              ticketId: "TK-1",
              ticketNumber: "TK-202604-001",
              title: "KYB review needs operation follow-up",
              ticketType: "kyb_review",
              upstreamTriggerSource: "kyb",
              urgency: "high",
              displayStatus: "new",
              sla: { remainingText: "4h 20m", ratioRemaining: 0.64, breached: false, severity: "warning" },
              assignee: { accountId: "ops-reviewer-01", displayName: "Operations Reviewer" },
              merchant: { merchantId: "M-1001", displayName: "Atlas Digital" },
              currentQueue: "domain_processing",
              ticketVersion: 1,
            },
          ],
          pagination: { page: 1, pageSize: 10, totalPages: 1, totalCount: 1 },
          filterOptions: { queue: ["all", "domain_processing"] },
        },
      }),
    });
  });
  await page.route("**/admin/api/v1/tickets/TK-1/actions/start-progress", async (route) => {
    await route.fulfill({
      status: 409,
      contentType: "application/json",
      body: JSON.stringify({ code: "stale_ticket_version", msg: "stale_ticket_version" }),
    });
  });
  await page.route("**/admin/api/v1/tickets/TK-1", async (route) => {
    detailReads += 1;
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ code: 0, data: detailReads === 1 ? ticketV1 : ticketV3 }),
    });
  });
  await page.addInitScript(() => {
    window.localStorage.setItem("cregis.admin.auth", JSON.stringify({
      token: "e2e-token",
      refreshToken: "e2e-refresh-token",
      tokenTimeout: null,
      refreshTokenTimeout: null,
      user: { username: "ticket-smoke", email: "ticket-smoke@cregis.local", roles: ["OPERATIONS"] },
      mfa: { totp: true, passkey: false, verified: true },
    }));
  });

  await page.goto("/tickets");
  await expect(page.getByRole("heading", { name: "Ticket Queue" })).toBeVisible();
  await expect(page.getByRole("link", { name: "TK-202604-001" })).toBeVisible();
  await expect(page.getByText("Atlas Digital")).toBeVisible();

  await page.getByRole("link", { name: "TK-202604-001" }).click();
  await expect(page.getByRole("heading", { name: "KYB review needs operation follow-up" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Close resolved" })).toBeDisabled();
  await expect(page.getByText("KYB refs attached: subject=merchant-subject-1, case=kyb-case-1")).toBeVisible();

  await page.getByRole("button", { name: "Start progress" }).click();
  await expect(page.getByRole("status")).toContainText("This ticket was updated elsewhere.");
  await expect(page.getByText("Started progress from another session")).toBeVisible();
  await expect(page.getByText("in progress").first()).toBeVisible();
});
