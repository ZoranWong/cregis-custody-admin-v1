import { expect, test } from "@playwright/test";

const sourceAvailability = [{
  source_family: "scheduled_jobs",
  source_status: "degraded",
  source_mode: "in_memory",
  freshness_state: "unknown",
  last_checked_at: "2026-05-18T00:00:00Z",
  last_success_at: "2026-05-18T00:00:00Z",
  reason: "partial_registry_available",
  display_message: "Scheduled job source is partially available.",
  residual_risk: "source_mode=in_memory",
}];

function envelope(data: unknown): string {
  return JSON.stringify({ code: 0, data });
}

test("system monitor service and job status drilldown stays read-only", async ({ page }) => {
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
        primary_degraded_area: "services_jobs_tasks",
        severity_counts: { critical: 0, major: 1, minor: 0, info: 1, unknown: 0 },
        last_checked_at: "2026-05-18T00:00:00Z",
        missing_source_warning: "Missing telemetry is not healthy evidence.",
        source_availability: sourceAvailability,
        status_summaries: [{
          summary_key: "services_jobs_tasks",
          family_key: "services_jobs_tasks",
          family_type: "services_jobs_tasks",
          display_name: "Services, Jobs, Tasks",
          status: "degraded",
          severity: "major",
          count: 2,
          affected_count: 1,
          last_checked_at: "2026-05-18T00:00:00Z",
          source_status: "degraded",
          summary: "Scheduled jobs are partially observable.",
        }],
        active_signal_preview: [{
          signal_key: "scheduled-jobs-degraded",
          signal_type: "job_failure",
          affected_area: "services_jobs_tasks",
          affected_object_type: "job",
          affected_object_ref: "scheduled_jobs",
          status: "degraded",
          severity: "major",
          detected_at: "2026-05-18T00:00:00Z",
          last_checked_at: "2026-05-18T00:00:00Z",
          summary: "Scheduled job registry is partially observable.",
          recommended_routing: [{
            routing_hint_key: "inspect-jobs",
            routing_type: "read_only_drilldown",
            target_route_ref: "jobs",
            target_label: "View jobs",
            availability: "available_read_only",
            read_only: true,
            required_permission: "system_monitor_read_permission",
            reason: "Inspect only",
          }],
          source_status: "degraded",
          source_availability: sourceAvailability,
        }],
        drilldown_links: [{
          target_route_ref: "jobs",
          filter_context: { tab: "jobs", status: "degraded", source_status: "degraded" },
          read_only: true,
        }],
      }),
    });
  });
  await page.route("**/admin/api/v1/admin/system-monitor/jobs**", async (route) => {
    expect(route.request().url()).toContain("status=degraded");
    await route.fulfill({
      contentType: "application/json",
      body: envelope({
        items: [{
          job_key: "settlement-refresh",
          display_name: "Settlement Refresh",
          job_type: "scheduled",
          status: "degraded",
          severity: "major",
          last_run_at: "2026-05-18T00:00:00Z",
          next_run_at: null,
          last_success_at: null,
          last_failure_at: "2026-05-18T00:00:00Z",
          last_failure_summary: "Last run completed with delayed dependency evidence.",
          overdue_by_seconds: 480,
          owner_hint: "Finance Platform",
          source_status: "degraded",
          summary: "Read-only job posture.",
          source_availability: sourceAvailability,
        }],
        pagination: { page: 1, page_size: 20, total_pages: 1, total_count: 1 },
        filter_options: {},
        source_availability: sourceAvailability,
        return_context: { origin_route_ref: "overview", target_route_ref: "jobs" },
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
  await expect(page.getByText("Services, Jobs, Tasks")).toBeVisible();
  await page.getByRole("link", { name: /jobs/i }).click();

  await expect(page).toHaveURL(/\/system\/monitor\/service-jobs/);
  await expect(page.getByRole("heading", { name: "Service And Job Status" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Jobs" })).toHaveClass(/active/);
  await expect(page.getByText("Settlement Refresh")).toBeVisible();
  await expect(page.getByText("Last run completed with delayed dependency evidence.")).toBeVisible();
  await expect(page.getByText("source_mode=in_memory")).toBeVisible();
  await expect(page.getByText(/retry|rerun|restart|worker control|queue mutation/i)).toHaveCount(0);
});
