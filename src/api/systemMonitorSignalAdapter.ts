import {
  normalizeFreshnessState,
  normalizeRuntimeState,
  normalizeSourceMode,
  normalizeSourceStatus,
} from "@/features/system-admin/system-monitor/state";
import {
  readBoolean,
  readMaybeRecord,
  readNullableNumber,
  readNullableString,
  readNumber,
  readRecord,
  readRecordArray,
  readString,
} from "@/api/systemMonitorAdapterUtils";
import type {
  RoutingHintAvailability,
  SystemMonitorIncidentSignalView,
  SystemMonitorIntegrationHealthItemView,
  SystemMonitorListView,
  SystemMonitorRelatedObjectView,
  SystemMonitorRoutingHintView,
  SystemMonitorSeverity,
  SystemMonitorSignalDetailView,
  SystemMonitorSourceAvailabilityView,
} from "@/features/system-admin/system-monitor/types";

export function normalizeIntegrationList(raw: Record<string, unknown>): SystemMonitorListView<SystemMonitorIntegrationHealthItemView> {
  return normalizeList(raw, normalizeIntegrationItem);
}

export function normalizeSignalList(raw: Record<string, unknown>): SystemMonitorListView<SystemMonitorIncidentSignalView> {
  return normalizeList(raw, normalizeSignal);
}

export function normalizeSignalDetail(raw: Record<string, unknown>): SystemMonitorSignalDetailView {
  return {
    signal: normalizeSignal(readRecord(raw, "signal")),
    relatedSourceAvailability: readRecordArray(raw, "related_source_availability", "relatedSourceAvailability").map(sourceAvailability),
    relatedObjects: readRecordArray(raw, "related_objects", "relatedObjects").map(relatedObject),
    returnContext: readRecord(raw, "return_context", "returnContext"),
  };
}

export function normalizeSignal(raw: Record<string, unknown>): SystemMonitorIncidentSignalView {
  return {
    signalKey: readString(raw, "signal_key", "signalKey"),
    signalType: readString(raw, "signal_type", "signalType") || "unknown_evidence",
    affectedArea: affectedArea(readString(raw, "affected_area", "affectedArea")),
    affectedObjectType: affectedObjectType(readString(raw, "affected_object_type", "affectedObjectType")),
    affectedObjectRef: readNullableString(raw, "affected_object_ref", "affectedObjectRef"),
    status: normalizeRuntimeState(readString(raw, "status")),
    severity: severity(readString(raw, "severity")),
    detectedAt: readNullableString(raw, "detected_at", "detectedAt"),
    lastCheckedAt: readNullableString(raw, "last_checked_at", "lastCheckedAt"),
    summary: readString(raw, "summary"),
    recommendedRouting: readRecordArray(raw, "recommended_routing", "recommendedRouting").map(routingHint),
    acknowledgementProjection: readMaybeRecord(raw, "acknowledgement_projection", "acknowledgementProjection"),
    sourceStatus: normalizeSourceStatus(readString(raw, "source_status", "sourceStatus")),
    sourceAvailability: sourceList(raw),
  };
}

function normalizeList<T>(
  raw: Record<string, unknown>,
  normalizeItem: (item: Record<string, unknown>) => T,
): SystemMonitorListView<T> {
  return {
    items: readRecordArray(raw, "items").map(normalizeItem),
    pagination: {
      page: readNumber(readRecord(raw, "pagination"), "page"),
      pageSize: readNumber(readRecord(raw, "pagination"), "page_size", "pageSize"),
      totalPages: readNumber(readRecord(raw, "pagination"), "total_pages", "totalPages"),
      totalCount: readNumber(readRecord(raw, "pagination"), "total_count", "totalCount"),
    },
    filterOptions: Object.fromEntries(Object.entries(readRecord(raw, "filter_options", "filterOptions")).map(([key, value]) => [
      key,
      Array.isArray(value) ? value.map(String) : [],
    ])),
    sourceAvailability: sourceList(raw),
    returnContext: readRecord(raw, "return_context", "returnContext"),
  };
}

function normalizeIntegrationItem(raw: Record<string, unknown>): SystemMonitorIntegrationHealthItemView {
  return {
    integrationKey: readString(raw, "integration_key", "integrationKey"),
    displayName: readString(raw, "display_name", "displayName"),
    integrationType: integrationType(readString(raw, "integration_type", "integrationType")),
    status: normalizeRuntimeState(readString(raw, "status")),
    severity: severity(readString(raw, "severity")),
    lastSuccessAt: readNullableString(raw, "last_success_at", "lastSuccessAt"),
    lastFailureAt: readNullableString(raw, "last_failure_at", "lastFailureAt"),
    latencyMs: readNullableNumber(raw, "latency_ms", "latencyMs"),
    failureSummary: readNullableString(raw, "failure_summary", "failureSummary"),
    ownerHint: readNullableString(raw, "owner_hint", "ownerHint"),
    sourceStatus: normalizeSourceStatus(readString(raw, "source_status", "sourceStatus")),
    summary: readString(raw, "summary"),
    sourceAvailability: sourceList(raw),
  };
}

function relatedObject(raw: Record<string, unknown>): SystemMonitorRelatedObjectView {
  return {
    objectType: affectedObjectType(readString(raw, "object_type", "objectType")),
    objectRef: readNullableString(raw, "object_ref", "objectRef"),
    readOnly: readBoolean(raw, "read_only", "readOnly"),
  };
}

function routingHint(raw: Record<string, unknown>): SystemMonitorRoutingHintView {
  return {
    routingHintKey: readString(raw, "routing_hint_key", "routingHintKey"),
    routingType: routingType(readString(raw, "routing_type", "routingType")),
    targetRouteRef: readNullableString(raw, "target_route_ref", "targetRouteRef"),
    targetLabel: readString(raw, "target_label", "targetLabel"),
    availability: routingAvailability(readString(raw, "availability")),
    readOnly: readBoolean(raw, "read_only", "readOnly"),
    requiredPermission: readNullableString(raw, "required_permission", "requiredPermission"),
    reason: readString(raw, "reason"),
  };
}

function sourceList(raw: Record<string, unknown>): SystemMonitorSourceAvailabilityView[] {
  return readRecordArray(raw, "source_availability", "sourceAvailability").map(sourceAvailability);
}

function sourceAvailability(raw: Record<string, unknown>): SystemMonitorSourceAvailabilityView {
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

function severity(value: string): SystemMonitorSeverity {
  return ["critical", "major", "minor", "info", "unknown"].includes(value) ? value as SystemMonitorSeverity : "unknown";
}

function affectedArea(value: string): SystemMonitorIncidentSignalView["affectedArea"] {
  return ["admin_runtime", "services_jobs_tasks", "integrations", "incident_signals", "unknown"].includes(value)
    ? value as SystemMonitorIncidentSignalView["affectedArea"]
    : "unknown";
}

function affectedObjectType(value: string): SystemMonitorIncidentSignalView["affectedObjectType"] {
  return ["service", "job", "background_task", "integration", "source", "overview"].includes(value)
    ? value as SystemMonitorIncidentSignalView["affectedObjectType"]
    : "overview";
}

function integrationType(value: string): SystemMonitorIntegrationHealthItemView["integrationType"] {
  return ["provider", "internal_service", "message_channel", "data_source", "unknown"].includes(value)
    ? value as SystemMonitorIntegrationHealthItemView["integrationType"]
    : "unknown";
}

function routingType(value: string): SystemMonitorRoutingHintView["routingType"] {
  return ["investigate", "monitor", "read_only_drilldown", "unavailable_target"].includes(value)
    ? value as SystemMonitorRoutingHintView["routingType"]
    : "monitor";
}

function routingAvailability(value: string): RoutingHintAvailability {
  return ["available_read_only", "unavailable", "forbidden", "deferred"].includes(value)
    ? value as RoutingHintAvailability
    : "deferred";
}
