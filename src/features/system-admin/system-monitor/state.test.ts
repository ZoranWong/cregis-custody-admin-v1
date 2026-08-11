import { describe, expect, it } from "vitest";
import {
  normalizeFreshnessState,
  normalizeRuntimeState,
  normalizeSourceMode,
  normalizeSourceStatus,
  overviewSurfaceState,
  runtimeStateForSource,
} from "@/features/system-admin/system-monitor/state";
import type { SystemMonitorOverviewView } from "@/features/system-admin/system-monitor/types";

describe("system monitor state helpers", () => {
  it("preserves confirmed status and source vocabulary", () => {
    expect(normalizeRuntimeState("normal")).toBe("normal");
    expect(normalizeRuntimeState("degraded")).toBe("degraded");
    expect(normalizeRuntimeState("down")).toBe("down");
    expect(normalizeRuntimeState("unknown")).toBe("unknown");
    expect(normalizeRuntimeState("stale")).toBe("stale");
    expect(normalizeRuntimeState("not_available")).toBe("not_available");

    expect(normalizeSourceStatus("ok")).toBe("ok");
    expect(normalizeSourceStatus("forbidden")).toBe("forbidden");
    expect(normalizeSourceStatus("not_available")).toBe("not_available");
    expect(normalizeSourceMode("mock")).toBe("mock");
    expect(normalizeSourceMode("in_memory")).toBe("in_memory");
    expect(normalizeFreshnessState("stale")).toBe("stale");
  });

  it("does not map stale, unknown, or not_available source states to normal", () => {
    expect(runtimeStateForSource("not_available")).toBe("not_available");
    expect(runtimeStateForSource("stale")).toBe("stale");
    expect(runtimeStateForSource("unavailable")).toBe("down");
    expect(normalizeRuntimeState("unexpected")).toBe("unknown");
    expect(normalizeSourceStatus("unknown")).toBe("not_available");
  });

  it("derives distinct overview surface states", () => {
    expect(overviewSurfaceState(null)).toBe("empty");
    expect(overviewSurfaceState(overview("normal"))).toBe("ready");
    expect(overviewSurfaceState(overview("degraded"))).toBe("degraded");
    expect(overviewSurfaceState(overview("not_available"))).toBe("degraded");
    expect(overviewSurfaceState(overview("stale"))).toBe("stale");
    expect(overviewSurfaceState(overview("unknown"))).toBe("unknown");
    expect(overviewSurfaceState({ ...overview("normal"), statusSummaries: [], sourceAvailability: [], activeSignalPreview: [] })).toBe("empty");
  });
});

function overview(status: SystemMonitorOverviewView["overallStatus"]): SystemMonitorOverviewView {
  return {
    overviewRef: "overview",
    observedAt: "2026-05-18T00:00:00Z",
    overallStatus: status,
    primaryDegradedArea: null,
    severityCounts: { critical: 0, major: 0, minor: 0, info: 1, unknown: 0 },
    lastCheckedAt: "2026-05-18T00:00:00Z",
    missingSourceWarning: null,
    sourceAvailability: [],
    statusSummaries: [{
      summaryKey: "admin_runtime",
      familyKey: "admin_runtime",
      familyType: "admin_runtime",
      displayName: "Admin Runtime",
      status,
      severity: "info",
      count: 1,
      affectedCount: status === "normal" ? 0 : 1,
      lastCheckedAt: "2026-05-18T00:00:00Z",
      sourceStatus: status === "normal" ? "ok" : "degraded",
      summary: "summary",
    }],
    activeSignalPreview: [],
    drilldownLinks: [],
  };
}
