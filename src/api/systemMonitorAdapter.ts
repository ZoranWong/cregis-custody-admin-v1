import {
  normalizeFreshnessState,
  normalizeRuntimeState,
  normalizeSourceMode,
  normalizeSourceStatus,
} from "@/features/system-admin/system-monitor/state";
import {
  readBoolean,
  readNullableNumber,
  readNullableString,
  readNumber,
  readRecord,
  readRecordArray,
  readString,
} from "@/api/systemMonitorAdapterUtils";
import { normalizeSignal } from "@/api/systemMonitorSignalAdapter";
import type {
  SystemMonitorDrilldownLinkView,
  SystemMonitorHealthSummaryView,
  SystemMonitorJobHealthItemView,
  SystemMonitorListView,
  SystemMonitorOverviewView,
  SystemMonitorPaginationView,
  SystemMonitorSeverity,
  SystemMonitorServiceHealthItemView,
  SystemMonitorSourceAvailabilityView,
  SystemMonitorTaskHealthItemView,
} from "@/features/system-admin/system-monitor/types";

export function normalizeOverview(raw: Record<string, unknown>): SystemMonitorOverviewView {
  const counts = readRecord(raw, "severity_counts", "severityCounts");
  return {
    overviewRef: readString(raw, "overview_ref", "overviewRef"),
    observedAt: readString(raw, "observed_at", "observedAt"),
    overallStatus: normalizeRuntimeState(readString(raw, "overall_status", "overallStatus")),
    primaryDegradedArea: readNullableString(raw, "primary_degraded_area", "primaryDegradedArea"),
    severityCounts: severityCounts(counts),
    lastCheckedAt: readNullableString(raw, "last_checked_at", "lastCheckedAt"),
    missingSourceWarning: readNullableString(raw, "missing_source_warning", "missingSourceWarning"),
    sourceAvailability: sourceList(raw),
    statusSummaries: readRecordArray(raw, "status_summaries", "statusSummaries").map(normalizeSummary),
    activeSignalPreview: readRecordArray(raw, "active_signal_preview", "activeSignalPreview").map(normalizeSignal),
    drilldownLinks: readRecordArray(raw, "drilldown_links", "drilldownLinks").map(normalizeDrilldownLink),
  };
}

export function normalizeServiceList(raw: Record<string, unknown>): SystemMonitorListView<SystemMonitorServiceHealthItemView> {
  return normalizeList(raw, normalizeServiceItem);
}

export function normalizeJobList(raw: Record<string, unknown>): SystemMonitorListView<SystemMonitorJobHealthItemView> {
  return normalizeList(raw, normalizeJobItem);
}

export function normalizeTaskList(raw: Record<string, unknown>): SystemMonitorListView<SystemMonitorTaskHealthItemView> {
  return normalizeList(raw, normalizeTaskItem);
}

export function toQueryString(values: object): string {
  const params = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      params.set(key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`), String(value));
    }
  });
  const query = params.toString();
  return query ? `?${query}` : "";
}

function normalizeList<T>(
  raw: Record<string, unknown>,
  normalizeItem: (item: Record<string, unknown>) => T,
): SystemMonitorListView<T> {
  return {
    items: readRecordArray(raw, "items").map(normalizeItem),
    pagination: normalizePagination(readRecord(raw, "pagination")),
    filterOptions: normalizeFilterOptions(readRecord(raw, "filter_options", "filterOptions")),
    sourceAvailability: sourceList(raw),
    returnContext: readRecord(raw, "return_context", "returnContext"),
  };
}

function normalizeSourceAvailability(raw: Record<string, unknown>): SystemMonitorSourceAvailabilityView {
  return {
    sourceFamily: readString(raw, "source_family", "sourceFamily"),
    sourceStatus: normalizeSourceStatus(readString(raw, "source_status", "sourceStatus")),
    sourceMode: normalizeSourceMode(readString(raw, "source_mode", "sourceMode")),
    freshnessState: normalizeFreshnessState(readString(raw, "freshness_state", "freshnessState")),
    lastCheckedAt: readNullableString(raw, "last_checked_at", "lastCheckedAt"),
    lastSuccessAt: readNullableString(raw, "last_success_at", "lastSuccessAt"),
    reason: readString(raw, "reason"),
    displayMessage: readString(raw, "display_message", "displayMessage"),
    residualRisk: readNullableString(raw, "residual_risk", "residualRisk"),
  };
}

function normalizeSummary(raw: Record<string, unknown>): SystemMonitorHealthSummaryView {
  return {
    summaryKey: readString(raw, "summary_key", "summaryKey"),
    familyKey: readString(raw, "family_key", "familyKey"),
    familyType: familyType(readString(raw, "family_type", "familyType")),
    displayName: readString(raw, "display_name", "displayName"),
    status: normalizeRuntimeState(readString(raw, "status")),
    severity: severity(readString(raw, "severity")),
    count: readNumber(raw, "count"),
    affectedCount: readNumber(raw, "affected_count", "affectedCount"),
    lastCheckedAt: readNullableString(raw, "last_checked_at", "lastCheckedAt"),
    sourceStatus: normalizeSourceStatus(readString(raw, "source_status", "sourceStatus")),
    summary: readString(raw, "summary"),
  };
}

function normalizeDrilldownLink(raw: Record<string, unknown>): SystemMonitorDrilldownLinkView {
  return {
    targetRouteRef: drilldownTarget(readString(raw, "target_route_ref", "targetRouteRef")),
    filterContext: readRecord(raw, "filter_context", "filterContext"),
    readOnly: readBoolean(raw, "read_only", "readOnly"),
  };
}

function normalizeServiceItem(raw: Record<string, unknown>): SystemMonitorServiceHealthItemView {
  return {
    serviceKey: readString(raw, "service_key", "serviceKey"),
    displayName: readString(raw, "display_name", "displayName"),
    componentRef: readString(raw, "component_ref", "componentRef"),
    status: normalizeRuntimeState(readString(raw, "status")),
    severity: severity(readString(raw, "severity")),
    ownerHint: readNullableString(raw, "owner_hint", "ownerHint"),
    lastSeenAt: readNullableString(raw, "last_seen_at", "lastSeenAt"),
    lastFailureAt: readNullableString(raw, "last_failure_at", "lastFailureAt"),
    failureSummary: readNullableString(raw, "failure_summary", "failureSummary"),
    sourceStatus: normalizeSourceStatus(readString(raw, "source_status", "sourceStatus")),
    sourceFamily: readString(raw, "source_family", "sourceFamily"),
    summary: readString(raw, "summary"),
    sourceAvailability: sourceList(raw),
  };
}

function normalizeJobItem(raw: Record<string, unknown>): SystemMonitorJobHealthItemView {
  return {
    jobKey: readString(raw, "job_key", "jobKey"),
    displayName: readString(raw, "display_name", "displayName"),
    jobType: readString(raw, "job_type", "jobType"),
    status: normalizeRuntimeState(readString(raw, "status")),
    severity: severity(readString(raw, "severity")),
    lastRunAt: readNullableString(raw, "last_run_at", "lastRunAt"),
    nextRunAt: readNullableString(raw, "next_run_at", "nextRunAt"),
    lastSuccessAt: readNullableString(raw, "last_success_at", "lastSuccessAt"),
    lastFailureAt: readNullableString(raw, "last_failure_at", "lastFailureAt"),
    lastFailureSummary: readNullableString(raw, "last_failure_summary", "lastFailureSummary"),
    overdueBySeconds: readNullableNumber(raw, "overdue_by_seconds", "overdueBySeconds"),
    ownerHint: readNullableString(raw, "owner_hint", "ownerHint"),
    sourceStatus: normalizeSourceStatus(readString(raw, "source_status", "sourceStatus")),
    summary: readString(raw, "summary"),
    sourceAvailability: sourceList(raw),
  };
}

function normalizeTaskItem(raw: Record<string, unknown>): SystemMonitorTaskHealthItemView {
  return {
    taskKey: readString(raw, "task_key", "taskKey"),
    displayName: readString(raw, "display_name", "displayName"),
    taskType: readString(raw, "task_type", "taskType"),
    status: normalizeRuntimeState(readString(raw, "status")),
    severity: severity(readString(raw, "severity")),
    lastSeenAt: readNullableString(raw, "last_seen_at", "lastSeenAt"),
    lastSuccessAt: readNullableString(raw, "last_success_at", "lastSuccessAt"),
    lastFailureAt: readNullableString(raw, "last_failure_at", "lastFailureAt"),
    failureSummary: readNullableString(raw, "failure_summary", "failureSummary"),
    ownerHint: readNullableString(raw, "owner_hint", "ownerHint"),
    sourceStatus: normalizeSourceStatus(readString(raw, "source_status", "sourceStatus")),
    summary: readString(raw, "summary"),
    sourceAvailability: sourceList(raw),
  };
}

function normalizePagination(raw: Record<string, unknown>): SystemMonitorPaginationView {
  return {
    page: readNumber(raw, "page"),
    pageSize: readNumber(raw, "page_size", "pageSize"),
    totalPages: readNumber(raw, "total_pages", "totalPages"),
    totalCount: readNumber(raw, "total_count", "totalCount"),
  };
}

function normalizeFilterOptions(raw: Record<string, unknown>): Record<string, string[]> {
  return Object.fromEntries(Object.entries(raw).map(([key, value]) => [
    key,
    Array.isArray(value) ? value.map(String) : [],
  ]));
}

function sourceList(raw: Record<string, unknown>): SystemMonitorSourceAvailabilityView[] {
  return readRecordArray(raw, "source_availability", "sourceAvailability").map(normalizeSourceAvailability);
}

function severityCounts(raw: Record<string, unknown>): Record<SystemMonitorSeverity, number> {
  return {
    critical: readNumber(raw, "critical"),
    major: readNumber(raw, "major"),
    minor: readNumber(raw, "minor"),
    info: readNumber(raw, "info"),
    unknown: readNumber(raw, "unknown"),
  };
}

function severity(value: string): SystemMonitorSeverity {
  return ["critical", "major", "minor", "info", "unknown"].includes(value) ? value as SystemMonitorSeverity : "unknown";
}

function familyType(value: string): SystemMonitorHealthSummaryView["familyType"] {
  return ["admin_runtime", "services_jobs_tasks", "integrations", "incident_signals"].includes(value)
    ? value as SystemMonitorHealthSummaryView["familyType"]
    : "admin_runtime";
}

function drilldownTarget(value: string): SystemMonitorDrilldownLinkView["targetRouteRef"] {
  return ["services", "jobs", "tasks", "integrations", "signals"].includes(value)
    ? value as SystemMonitorDrilldownLinkView["targetRouteRef"]
    : "signals";
}
