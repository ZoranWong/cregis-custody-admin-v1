import { expect, test } from "@playwright/test";

const sourceAvailability = [{
  source_family: "integrations",
  source_status: "stale",
  source_mode: "in_memory",
  freshness_state: "stale",
  last_checked_at: "2026-05-18T00:00:00Z",
  last_success_at: "2026-05-18T00:00:00Z",
  reason: "source_stale",
  display_message: "Integration source is stale.",
  residual_risk: "source_mode=in_memory",
}];

const signal = {
  signal_key: "integration-provider-stale",
  signal_type: "source_stale",
  affected_area: "integrations",
  affected_object_type: "integration",
  affected_object_ref: "provider-ledger",
  status: "stale",
  severity: "major",
  detected_at: "2026-05-18T00:10:00Z",
  last_checked_at: "2026-05-18T00:12:00Z",
  summary: "Provider heartbeat stale.",
  recommended_routing: [{
    routing_hint_key: "inspect-integrations",
    routing_type: "read_only_drilldown",
    target_route_ref: "integrations",
    target_label: "Integration Health",
    availability: "available_read_only",
    read_only: true,
    required_permission: "system_monitor_read_permission",
    reason: "Inspect integration health.",
  }],
  acknowledgement_projection: { read_only: true, available: false },
  source_status: "stale",
  source_availability: sourceAvailability,
};

function envelope(data: unknown): string {
  return JSON.stringify({ code: 0, data });
}

test("system monitor integration and incident signals stay read-only", async ({ page }) => {
  test.setTimeout(120_000);

  await page.route("**/admin/v1/auth/session/continuity**", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: envelope({
        continuity_state: "restorable_session",
        return_target_state: "target_still_authorized",
        reentry_reason: null,
        post_auth_route: {
          route_target: "workbench_entry",
          authorized_entry_ids: ["system_administration"],
          current_entry_id: "system_administration",
          handoff_reason_summary: null,
        },
      }),
    });
  });
  await page.route("**/admin/api/v1/operations/summary", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: envelope({ onboardingPendingReviewCount: 0, collaborationPendingCount: 0 }),
    });
  });
  await page.route("**/admin/api/v1/admin/system-monitor/overview**", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: envelope({
        overview_ref: "overview",
        observed_at: "2026-05-18T00:00:00Z",
        overall_status: "degraded",
        primary_degraded_area: "integrations",
        severity_counts: { critical: 0, major: 1, minor: 0, info: 1, unknown: 0 },
        last_checked_at: "2026-05-18T00:00:00Z",
        missing_source_warning: "Missing telemetry is not healthy evidence.",
        source_availability: sourceAvailability,
        status_summaries: [{
          summary_key: "integrations",
          family_key: "integrations",
          family_type: "integrations",
          display_name: "Integrations",
          status: "degraded",
          severity: "major",
          count: 1,
          affected_count: 1,
          last_checked_at: "2026-05-18T00:00:00Z",
          source_status: "stale",
          summary: "Provider heartbeat evidence is stale.",
        }],
        active_signal_preview: [signal],
        drilldown_links: [{
          target_route_ref: "signals",
          filter_context: { severity: "major", affected_area: "integrations", source_status: "stale" },
          read_only: true,
        }, {
          target_route_ref: "integrations",
          filter_context: { severity: "major", integration_type: "provider", source_status: "stale" },
          read_only: true,
        }],
      }),
    });
  });
  await page.route("**/admin/api/v1/admin/system-monitor/integrations**", async (route) => {
    expect(route.request().url()).toContain("integration_type=provider");
    await route.fulfill({
      contentType: "application/json",
      body: envelope({
        items: [{
          integration_key: "provider-ledger",
          display_name: "Provider Ledger",
          integration_type: "provider",
          status: "degraded",
          severity: "major",
          last_success_at: "2026-05-18T00:00:00Z",
          last_failure_at: "2026-05-18T00:10:00Z",
          latency_ms: 420,
          failure_summary: "Provider heartbeat stale.",
          owner_hint: "Platform",
          source_status: "stale",
          summary: "Read-only provider posture.",
          source_availability: sourceAvailability,
        }],
        pagination: { page: 1, page_size: 20, total_pages: 1, total_count: 1 },
        filter_options: {},
        source_availability: sourceAvailability,
        return_context: { target_route_ref: "integrations" },
      }),
    });
  });
  await page.route("**/admin/api/v1/admin/system-monitor/signals**", async (route) => {
    const url = route.request().url();
    if (new URL(url).pathname.includes("/signals/")) {
      expect(url).toContain("return_to=signals");
      await route.fulfill({
        contentType: "application/json",
        body: envelope({
          signal,
          related_source_availability: sourceAvailability,
          related_objects: [{ object_type: "integration", object_ref: "provider-ledger", read_only: true }],
          return_context: { return_to: "signals" },
        }),
      });
      return;
    }
    expect(url).toContain("severity=major");
    expect(url).toContain("affected_area=integrations");
    await route.fulfill({
      contentType: "application/json",
      body: envelope({
        items: [signal],
        pagination: { page: 1, page_size: 20, total_pages: 1, total_count: 1 },
        filter_options: {},
        source_availability: sourceAvailability,
        return_context: { target_route_ref: "signals" },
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
        username: "system-monitor-smoke",
        email: "system-monitor-smoke@cregis.local",
        roles: ["ADMIN"],
      },
      mfa: { totp: true, passkey: false, verified: true },
    }));
    window.localStorage.setItem("POST_AUTH_ROUTE_STATE", JSON.stringify({
      routeTarget: "workbench_entry",
      authorizedEntryIds: ["system_administration"],
      currentEntryId: "system_administration",
      handoffReasonSummary: null,
    }));
  });

  await page.goto("/system/monitor");
  await expect(page.getByRole("heading", { name: "System Monitor" })).toBeVisible();
  await expect(page.getByText("Provider heartbeat evidence is stale.")).toBeVisible();
  await page.getByRole("link", { name: /signals/i }).click();

  await expect(page).toHaveURL(/\/system\/monitor\/signals/);
  await expect(page.getByRole("heading", { name: "Incident Signals" })).toBeVisible();
  await expect(page.getByText("Provider heartbeat stale.").first()).toBeVisible();
  await expect(page.getByText("Routing: Integration Health")).toBeVisible();
  await expect(page.getByText("Acknowledgement disabled")).toBeVisible();
  await expect(page.getByText("source_mode=in_memory")).toBeVisible();
  await page.getByRole("button", { name: /Provider heartbeat stale/i }).click();

  await page.goto("/system/monitor/integrations?severity=major&integration_type=provider&source_status=stale");
  await expect(page.getByRole("heading", { name: "Integration Health", level: 1 })).toBeVisible();
  await expect(page.getByText("Provider Ledger")).toBeVisible();
  await expect(page.getByText("Read-only provider posture.")).toBeVisible();
  await expect(page.getByText(/acknowledge now|assign incident|send alert|escalate now|retry provider|credential edit|callback override/i)).toHaveCount(0);
});
