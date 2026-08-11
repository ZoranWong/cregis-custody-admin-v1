import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import SystemMonitorOverviewContent from "./SystemMonitorOverviewContent.vue";
import type { SystemMonitorOverviewView } from "./types";

describe("SystemMonitorOverviewContent", () => {
  it("renders distinct empty, ready, degraded, stale and unknown overview states", () => {
    expect(mountContent(null, "empty").get('[data-testid="system-monitor-state-empty"]').text())
      .toContain("No monitor data");
    expect(mountContent(overview("normal"), "ready").get('[data-testid="system-monitor-state-ready"]').text())
      .toContain("normal");
    expect(mountContent(overview("degraded"), "degraded").get('[data-testid="system-monitor-state-degraded"]').text())
      .toContain("degraded");
    expect(mountContent(overview("stale"), "stale").get('[data-testid="system-monitor-state-stale"]').text())
      .toContain("stale");
    expect(mountContent(overview("unknown"), "unknown").get('[data-testid="system-monitor-state-unknown"]').text())
      .toContain("unknown");
  });

  it("shows source freshness, family cards, signal preview, state legend and read-only drilldowns", () => {
    const wrapper = mountContent(overview("degraded"), "degraded");

    expect(wrapper.text()).toContain("Source Availability");
    expect(wrapper.text()).toContain("Services, Jobs, Tasks");
    expect(wrapper.text()).toContain("Scheduled job registry is partially observable");
    expect(wrapper.text()).toContain("State Legend");
    expect(wrapper.text()).toContain("Filtered Drilldown Links");
    expect(wrapper.findAll('[data-testid="router-link"]').length).toBeGreaterThan(0);
    expect(wrapper.findAll('[data-testid="router-link"]').map((link) => link.attributes("data-to")).join(" "))
      .toContain("system-monitor-integrations");
    expect(wrapper.findAll('[data-testid="router-link"]').map((link) => link.attributes("data-to")).join(" "))
      .toContain("system-monitor-signals");
    expect(wrapper.findAll("button")).toHaveLength(0);
    expect(wrapper.text()).not.toMatch(/restart|retry|recovery|config|audit action/i);
  });
});

function mountContent(overviewValue: SystemMonitorOverviewView | null, surfaceState: "empty" | "ready" | "degraded" | "stale" | "unknown") {
  return mount(SystemMonitorOverviewContent, {
    props: {
      overview: overviewValue,
      surfaceState,
    },
    global: {
      stubs: {
        RouterLink: {
          props: ["to"],
          template: '<a data-testid="router-link" :data-to="JSON.stringify(to)"><slot /></a>',
        },
      },
    },
  });
}

function overview(status: SystemMonitorOverviewView["overallStatus"]): SystemMonitorOverviewView {
  const sourceStatus = status === "normal" ? "ok" : status === "stale" ? "stale" : "degraded";
  return {
    overviewRef: "overview",
    observedAt: "2026-05-18T00:00:00Z",
    overallStatus: status,
    primaryDegradedArea: status === "normal" ? null : "services_jobs_tasks",
    severityCounts: { critical: 0, major: status === "degraded" ? 1 : 0, minor: status === "stale" ? 1 : 0, info: 1, unknown: status === "unknown" ? 1 : 0 },
    lastCheckedAt: "2026-05-18T00:00:00Z",
    missingSourceWarning: status === "normal" ? null : "Missing telemetry is not healthy evidence.",
    sourceAvailability: [{
      sourceFamily: "scheduled_jobs",
      sourceStatus,
      sourceMode: "in_memory",
      freshnessState: status === "stale" ? "stale" : "unknown",
      lastCheckedAt: "2026-05-18T00:00:00Z",
      lastSuccessAt: null,
      reason: "partial_registry_available",
      displayMessage: "Scheduled job source is partially available.",
      residualRisk: "source_mode=in_memory",
    }],
    statusSummaries: [{
      summaryKey: "services_jobs_tasks",
      familyKey: "services_jobs_tasks",
      familyType: "services_jobs_tasks",
      displayName: "Services, Jobs, Tasks",
      status,
      severity: status === "normal" ? "info" : status === "stale" ? "minor" : "major",
      count: 3,
      affectedCount: status === "normal" ? 0 : 2,
      lastCheckedAt: "2026-05-18T00:00:00Z",
      sourceStatus,
      summary: "Scheduled jobs are partially observable.",
    }],
    activeSignalPreview: [{
      signalKey: "scheduled-jobs-degraded",
      signalType: "job_failure",
      affectedArea: "services_jobs_tasks",
      affectedObjectType: "job",
      affectedObjectRef: "scheduled_jobs",
      status,
      severity: status === "normal" ? "info" : "major",
      detectedAt: "2026-05-18T00:00:00Z",
      lastCheckedAt: "2026-05-18T00:00:00Z",
      summary: "Scheduled job registry is partially observable.",
      recommendedRouting: [{
        routingHintKey: "inspect-jobs",
        routingType: "read_only_drilldown",
        targetRouteRef: "jobs",
        targetLabel: "View jobs",
        availability: "available_read_only",
        readOnly: true,
        requiredPermission: "system_monitor_read_permission",
        reason: "Inspect only",
      }],
      acknowledgementProjection: { read_only: true, available: false },
      sourceStatus,
      sourceAvailability: [],
    }],
    drilldownLinks: [{
      targetRouteRef: "jobs",
      filterContext: { status, affected_area: "services_jobs_tasks", source_status: sourceStatus },
      readOnly: true,
    }, {
      targetRouteRef: "integrations",
      filterContext: { severity: "major", integration_type: "provider", source_status: sourceStatus },
      readOnly: true,
    }, {
      targetRouteRef: "signals",
      filterContext: { severity: "major", affected_area: "integrations", source_status: sourceStatus },
      readOnly: true,
    }],
  };
}
