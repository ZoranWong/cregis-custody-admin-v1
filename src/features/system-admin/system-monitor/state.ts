import type {
  SystemMonitorFreshnessState,
  SystemMonitorOverviewView,
  SystemMonitorRuntimeState,
  SystemMonitorSourceMode,
  SystemMonitorSourceStatus
} from "@/features/system-admin/system-monitor/types";

const RUNTIME_STATES: readonly SystemMonitorRuntimeState[] = [
  "normal",
  "degraded",
  "down",
  "unknown",
  "stale",
  "not_available",
];
const SOURCE_STATUSES: readonly SystemMonitorSourceStatus[] = [
  "ok",
  "degraded",
  "unavailable",
  "stale",
  "not_available",
  "forbidden",
];
const SOURCE_MODES: readonly SystemMonitorSourceMode[] = [
  "production",
  "in_memory",
  "mock",
  "legacy_candidate",
  "not_available",
];
const FRESHNESS_STATES: readonly SystemMonitorFreshnessState[] = [
  "fresh",
  "stale",
  "unknown",
  "not_available",
];

export function normalizeRuntimeState(value: unknown): SystemMonitorRuntimeState {
  return includes(RUNTIME_STATES, value) ? value : "unknown";
}

export function normalizeSourceStatus(value: unknown): SystemMonitorSourceStatus {
  return includes(SOURCE_STATUSES, value) ? value : "not_available";
}

export function normalizeSourceMode(value: unknown): SystemMonitorSourceMode {
  return includes(SOURCE_MODES, value) ? value : "not_available";
}

export function normalizeFreshnessState(value: unknown): SystemMonitorFreshnessState {
  return includes(FRESHNESS_STATES, value) ? value : "unknown";
}

export function runtimeStateForSource(status: SystemMonitorSourceStatus): SystemMonitorRuntimeState {
  switch (status) {
    case "ok":
      return "unknown";
    case "degraded":
      return "degraded";
    case "unavailable":
    case "forbidden":
      return "down";
    case "stale":
      return "stale";
    case "not_available":
      return "not_available";
    default:
      return "unknown";
  }
}

export function overviewSurfaceState(overview: SystemMonitorOverviewView | null): "empty" | "ready" | "degraded" | "stale" | "unknown" {
  if (!overview) {
    return "empty";
  }
  const hasPayload = overview.statusSummaries.length > 0
    || overview.sourceAvailability.length > 0
    || overview.activeSignalPreview.length > 0;
  if (!hasPayload) {
    return "empty";
  }
  if (overview.overallStatus === "degraded" || overview.overallStatus === "down" || overview.overallStatus === "not_available") {
    return "degraded";
  }
  if (overview.overallStatus === "stale") {
    return "stale";
  }
  if (overview.overallStatus === "unknown") {
    return "unknown";
  }
  return "ready";
}

export function statusTone(status: SystemMonitorRuntimeState | SystemMonitorSourceStatus): string {
  if (status === "normal" || status === "ok") {
    return "status-tag--success";
  }
  if (status === "degraded" || status === "stale") {
    return "status-tag--warning";
  }
  if (status === "down" || status === "unavailable" || status === "forbidden") {
    return "status-tag--danger";
  }
  return "status-tag--neutral";
}

export function sourceModeLabel(mode: SystemMonitorSourceMode): string {
  return mode.replaceAll("_", " ");
}

export function stateLabel(value: string | null | undefined): string {
  return value ? value.replaceAll("_", " ") : "not available";
}

function includes<T extends string>(allowed: readonly T[], value: unknown): value is T {
  return typeof value === "string" && allowed.includes(value.trim().toLowerCase() as T);
}
