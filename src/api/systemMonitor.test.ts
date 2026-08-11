import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fetchSystemMonitorIntegrations,
  fetchSystemMonitorJobs,
  fetchSystemMonitorOverview,
  fetchSystemMonitorServices,
  fetchSystemMonitorSignalDetail,
  fetchSystemMonitorSignals,
} from "@/api/systemMonitor";
import * as requestModule from "@/api/request";

vi.mock("@/api/request", () => ({
  apiRequest: vi.fn(),
}));

const mockedApiRequest = vi.mocked(requestModule).apiRequest as ReturnType<typeof vi.fn>;

describe("systemMonitor API adapter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("uses the canonical System Monitor API root", async () => {
    mockedApiRequest.mockResolvedValue({
      overview_ref: "overview-1",
      observed_at: "2026-05-18T00:00:00Z",
      overall_status: "not_available",
      severity_counts: { unknown: 1 },
      source_availability: [],
      status_summaries: [],
      active_signal_preview: [],
      drilldown_links: [],
    });

    await fetchSystemMonitorOverview({ includeSourceDetails: false, sourceStatus: "not_available" });

    expect(mockedApiRequest).toHaveBeenCalledWith(
      "/api/v1/admin/system-monitor/overview?include_source_details=false&source_status=not_available",
    );
  });

  it("uses service and job read-only endpoints with canonical query casing", async () => {
    mockedApiRequest.mockResolvedValue(listPayload([]));

    await fetchSystemMonitorServices({ status: "degraded", sourceStatus: "not_available", pageSize: 10 });
    await fetchSystemMonitorJobs({ jobType: "scheduled", sortField: "last_run_at" });

    expect(mockedApiRequest).toHaveBeenCalledWith(
      "/api/v1/admin/system-monitor/services?status=degraded&source_status=not_available&page_size=10",
    );
    expect(mockedApiRequest).toHaveBeenCalledWith(
      "/api/v1/admin/system-monitor/jobs?job_type=scheduled&sort_field=last_run_at",
    );
  });

  it("uses integration and signal read-only endpoints with canonical query casing", async () => {
    mockedApiRequest.mockResolvedValue(listPayload([]));

    await fetchSystemMonitorIntegrations({ severity: "major", integrationType: "provider", sourceStatus: "degraded" });
    await fetchSystemMonitorSignals({ affectedArea: "integrations", signalType: "source_stale", fromDetectedAt: "2026-05-18T00:00:00Z" });
    await fetchSystemMonitorSignalDetail("integration-provider-stale", {
      returnTo: "signals",
      returnFilterContext: "{\"severity\":\"major\"}",
    });

    expect(mockedApiRequest).toHaveBeenCalledWith(
      "/api/v1/admin/system-monitor/integrations?severity=major&integration_type=provider&source_status=degraded",
    );
    expect(mockedApiRequest).toHaveBeenCalledWith(
      "/api/v1/admin/system-monitor/signals?affected_area=integrations&signal_type=source_stale&from_detected_at=2026-05-18T00%3A00%3A00Z",
    );
    expect(mockedApiRequest).toHaveBeenCalledWith(
      "/api/v1/admin/system-monitor/signals/integration-provider-stale?return_to=signals&return_filter_context=%7B%22severity%22%3A%22major%22%7D",
    );
  });

  it("normalizes state vocabulary without inferring missing sources as normal", async () => {
    mockedApiRequest.mockResolvedValue({
      overview_ref: "overview-1",
      observed_at: "2026-05-18T00:00:00Z",
      overall_status: "not_available",
      severity_counts: { critical: 0, major: 0, minor: 0, info: 0, unknown: 1 },
      source_availability: [{
        source_family: "admin_app_runtime",
        source_status: "not_available",
        source_mode: "in_memory",
        freshness_state: "not_available",
        reason: "adapter_not_connected",
      }, {
        source_family: "mock_fixture",
        source_status: "stale",
        source_mode: "mock",
        freshness_state: "stale",
        reason: "fixture",
      }],
      status_summaries: [{
        summary_key: "admin_runtime",
        family_key: "admin_runtime",
        family_type: "admin_runtime",
        display_name: "Admin Runtime",
        status: "unknown",
        severity: "unknown",
        count: 0,
        affected_count: 0,
        source_status: "not_available",
        summary: "Source unavailable",
      }],
      active_signal_preview: [{
        signal_key: "sig-1",
        signal_type: "source_stale",
        affected_area: "integrations",
        affected_object_type: "integration",
        affected_object_ref: "provider",
        status: "stale",
        severity: "minor",
        detected_at: "2026-05-18T00:00:00Z",
        last_checked_at: "2026-05-18T00:00:00Z",
        summary: "Provider heartbeat stale",
        recommended_routing: [{
          routing_hint_key: "inspect-integrations",
          routing_type: "read_only_drilldown",
          target_route_ref: "integrations",
          target_label: "View integrations",
          availability: "available_read_only",
          read_only: true,
          required_permission: "system_monitor_read_permission",
          reason: "Inspect only",
        }],
        source_status: "stale",
        source_availability: [],
      }],
      drilldown_links: [],
    });

    const overview = await fetchSystemMonitorOverview();

    expect(overview.overallStatus).toBe("not_available");
    expect(overview.sourceAvailability[0].sourceStatus).toBe("not_available");
    expect(overview.sourceAvailability[0].sourceMode).toBe("in_memory");
    expect(overview.sourceAvailability[0].freshnessState).toBe("not_available");
    expect(overview.sourceAvailability[1].sourceStatus).toBe("stale");
    expect(overview.sourceAvailability[1].sourceMode).toBe("mock");
    expect(overview.statusSummaries[0].sourceStatus).toBe("not_available");
    expect(overview.activeSignalPreview[0].recommendedRouting[0]?.readOnly).toBe(true);
    expect(overview.activeSignalPreview[0].sourceStatus).toBe("stale");
  });

  it("normalizes service list pagination, source availability and return context", async () => {
    mockedApiRequest.mockResolvedValue(listPayload([{
      service_key: "task-observer",
      display_name: "Task Observer",
      component_ref: "background_task_observer",
      status: "not_available",
      severity: "unknown",
      owner_hint: "Platform",
      source_status: "not_available",
      source_family: "background_tasks",
      summary: "Task observer source is unavailable.",
      source_availability: [{
        source_family: "background_tasks",
        source_status: "not_available",
        source_mode: "in_memory",
        freshness_state: "not_available",
      }],
    }]));

    const response = await fetchSystemMonitorServices();

    expect(response.pagination.totalCount).toBe(1);
    expect(response.items[0].status).toBe("not_available");
    expect(response.items[0].sourceAvailability[0].sourceStatus).toBe("not_available");
    expect(response.returnContext.target_route_ref).toBe("services");
  });

  it("normalizes integration health list and signal detail read-only projections", async () => {
    mockedApiRequest
      .mockResolvedValueOnce(listPayload([{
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
        source_availability: [],
      }]))
      .mockResolvedValueOnce({
        signal: signalPayload(),
        related_source_availability: [],
        related_objects: [{ object_type: "integration", object_ref: "provider-ledger", read_only: true }],
        return_context: { return_to: "signals" },
      });

    const integrations = await fetchSystemMonitorIntegrations();
    const detail = await fetchSystemMonitorSignalDetail("integration-provider-stale");

    expect(integrations.items[0].integrationType).toBe("provider");
    expect(integrations.items[0].latencyMs).toBe(420);
    expect(integrations.items[0].sourceStatus).toBe("stale");
    expect(detail.signal.acknowledgementProjection).toEqual({ read_only: true, available: false });
    expect(detail.signal.recommendedRouting[0]?.availability).toBe("available_read_only");
    expect(detail.relatedObjects[0].readOnly).toBe(true);
    expect(detail.returnContext.return_to).toBe("signals");
  });
});

function listPayload(items: Record<string, unknown>[]) {
  return {
    items,
    pagination: { page: 1, page_size: 20, total_pages: 1, total_count: items.length },
    filter_options: { status_options: ["normal", "degraded", "not_available"] },
    source_availability: [],
    return_context: { target_route_ref: "services" },
  };
}

function signalPayload() {
  return {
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
    source_availability: [],
  };
}
