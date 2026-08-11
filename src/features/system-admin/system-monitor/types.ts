export type SystemMonitorRuntimeState =
  | "normal"
  | "degraded"
  | "down"
  | "unknown"
  | "stale"
  | "not_available";

export type SystemMonitorSourceStatus =
  | "ok"
  | "degraded"
  | "unavailable"
  | "stale"
  | "not_available"
  | "forbidden";

export type SystemMonitorSourceMode =
  | "production"
  | "in_memory"
  | "mock"
  | "legacy_candidate"
  | "not_available";

export type SystemMonitorFreshnessState = "fresh" | "stale" | "unknown" | "not_available";
export type SystemMonitorSeverity = "critical" | "major" | "minor" | "info" | "unknown";
export type SystemMonitorSurfaceState =
  | "loading"
  | "empty"
  | "ready"
  | "degraded"
  | "stale"
  | "unknown"
  | "forbidden";
export type RoutingHintAvailability = "available_read_only" | "unavailable" | "forbidden" | "deferred";

export interface SystemMonitorSourceAvailabilityView {
  sourceFamily: string;
  sourceStatus: SystemMonitorSourceStatus;
  sourceMode: SystemMonitorSourceMode;
  freshnessState: SystemMonitorFreshnessState;
  lastCheckedAt: string | null;
  lastSuccessAt: string | null;
  reason: string;
  displayMessage: string;
  residualRisk: string | null;
}

export interface SystemMonitorHealthSummaryView {
  summaryKey: string;
  familyKey: string;
  familyType: "admin_runtime" | "services_jobs_tasks" | "integrations" | "incident_signals";
  displayName: string;
  status: SystemMonitorRuntimeState;
  severity: SystemMonitorSeverity;
  count: number;
  affectedCount: number;
  lastCheckedAt: string | null;
  sourceStatus: SystemMonitorSourceStatus;
  summary: string;
}

export interface SystemMonitorRoutingHintView {
  routingHintKey: string;
  routingType: "investigate" | "monitor" | "read_only_drilldown" | "unavailable_target";
  targetRouteRef: string | null;
  targetLabel: string;
  availability: RoutingHintAvailability;
  readOnly: boolean;
  requiredPermission: string | null;
  reason: string;
}

export interface SystemMonitorIncidentSignalView {
  signalKey: string;
  signalType: string;
  affectedArea: "admin_runtime" | "services_jobs_tasks" | "integrations" | "incident_signals" | "unknown";
  affectedObjectType: "service" | "job" | "background_task" | "integration" | "source" | "overview";
  affectedObjectRef: string | null;
  status: SystemMonitorRuntimeState;
  severity: SystemMonitorSeverity;
  detectedAt: string | null;
  lastCheckedAt: string | null;
  summary: string;
  recommendedRouting: SystemMonitorRoutingHintView[];
  acknowledgementProjection: Record<string, unknown> | null;
  sourceStatus: SystemMonitorSourceStatus;
  sourceAvailability: SystemMonitorSourceAvailabilityView[];
}

export interface SystemMonitorDrilldownLinkView {
  targetRouteRef: "services" | "jobs" | "tasks" | "integrations" | "signals";
  filterContext: Record<string, unknown>;
  readOnly: boolean;
}

export interface SystemMonitorOverviewView {
  overviewRef: string;
  observedAt: string;
  overallStatus: SystemMonitorRuntimeState;
  primaryDegradedArea: string | null;
  severityCounts: Record<SystemMonitorSeverity, number>;
  lastCheckedAt: string | null;
  missingSourceWarning: string | null;
  sourceAvailability: SystemMonitorSourceAvailabilityView[];
  statusSummaries: SystemMonitorHealthSummaryView[];
  activeSignalPreview: SystemMonitorIncidentSignalView[];
  drilldownLinks: SystemMonitorDrilldownLinkView[];
}

export interface SystemMonitorOverviewQuery {
  status?: string;
  severity?: string;
  affectedArea?: string;
  sourceStatus?: string;
  includeSourceDetails?: boolean;
}

export interface SystemMonitorPaginationView {
  page: number;
  pageSize: number;
  totalPages: number;
  totalCount: number;
}

export interface SystemMonitorListQuery {
  status?: string;
  severity?: string;
  ownerHint?: string;
  sourceStatus?: string;
  query?: string;
  page?: number;
  pageSize?: number;
  sortField?: string;
  sortDirection?: "asc" | "desc";
  jobType?: string;
  taskType?: string;
  integrationType?: string;
  affectedArea?: string;
  signalType?: string;
  fromDetectedAt?: string;
  toDetectedAt?: string;
}

export interface SystemMonitorListView<T> {
  items: T[];
  pagination: SystemMonitorPaginationView;
  filterOptions: Record<string, string[]>;
  sourceAvailability: SystemMonitorSourceAvailabilityView[];
  returnContext: Record<string, unknown>;
}

export interface SystemMonitorServiceHealthItemView {
  serviceKey: string;
  displayName: string;
  componentRef: string;
  status: SystemMonitorRuntimeState;
  severity: SystemMonitorSeverity;
  ownerHint: string | null;
  lastSeenAt: string | null;
  lastFailureAt: string | null;
  failureSummary: string | null;
  sourceStatus: SystemMonitorSourceStatus;
  sourceFamily: string;
  summary: string;
  sourceAvailability: SystemMonitorSourceAvailabilityView[];
}

export interface SystemMonitorJobHealthItemView {
  jobKey: string;
  displayName: string;
  jobType: string;
  status: SystemMonitorRuntimeState;
  severity: SystemMonitorSeverity;
  lastRunAt: string | null;
  nextRunAt: string | null;
  lastSuccessAt: string | null;
  lastFailureAt: string | null;
  lastFailureSummary: string | null;
  overdueBySeconds: number | null;
  ownerHint: string | null;
  sourceStatus: SystemMonitorSourceStatus;
  summary: string;
  sourceAvailability: SystemMonitorSourceAvailabilityView[];
}

export interface SystemMonitorTaskHealthItemView {
  taskKey: string;
  displayName: string;
  taskType: string;
  status: SystemMonitorRuntimeState;
  severity: SystemMonitorSeverity;
  lastSeenAt: string | null;
  lastSuccessAt: string | null;
  lastFailureAt: string | null;
  failureSummary: string | null;
  ownerHint: string | null;
  sourceStatus: SystemMonitorSourceStatus;
  summary: string;
  sourceAvailability: SystemMonitorSourceAvailabilityView[];
}

export interface SystemMonitorIntegrationHealthItemView {
  integrationKey: string;
  displayName: string;
  integrationType: "provider" | "internal_service" | "message_channel" | "data_source" | "unknown";
  status: SystemMonitorRuntimeState;
  severity: SystemMonitorSeverity;
  lastSuccessAt: string | null;
  lastFailureAt: string | null;
  latencyMs: number | null;
  failureSummary: string | null;
  ownerHint: string | null;
  sourceStatus: SystemMonitorSourceStatus;
  summary: string;
  sourceAvailability: SystemMonitorSourceAvailabilityView[];
}

export interface SystemMonitorRelatedObjectView {
  objectType: "service" | "job" | "background_task" | "integration" | "source" | "overview";
  objectRef: string | null;
  readOnly: boolean;
}

export interface SystemMonitorSignalDetailView {
  signal: SystemMonitorIncidentSignalView;
  relatedSourceAvailability: SystemMonitorSourceAvailabilityView[];
  relatedObjects: SystemMonitorRelatedObjectView[];
  returnContext: Record<string, unknown>;
}
