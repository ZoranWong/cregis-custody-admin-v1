import { apiRequest } from "@/api/request";
import {
  normalizeJobList,
  normalizeOverview,
  normalizeServiceList,
  normalizeTaskList,
  toQueryString,
} from "@/api/systemMonitorAdapter";
import {
  normalizeIntegrationList,
  normalizeSignalDetail,
  normalizeSignalList,
} from "@/api/systemMonitorSignalAdapter";
import type {
  SystemMonitorJobHealthItemView,
  SystemMonitorIncidentSignalView,
  SystemMonitorIntegrationHealthItemView,
  SystemMonitorListQuery,
  SystemMonitorListView,
  SystemMonitorOverviewQuery,
  SystemMonitorOverviewView,
  SystemMonitorServiceHealthItemView,
  SystemMonitorSignalDetailView,
  SystemMonitorTaskHealthItemView,
} from "@/features/system-admin/system-monitor/types";

const SYSTEM_MONITOR_ROOT = "/api/v1/admin/system-monitor";

export function fetchSystemMonitorOverview(query: SystemMonitorOverviewQuery = {}): Promise<SystemMonitorOverviewView> {
  return apiRequest<Record<string, unknown>>(`${SYSTEM_MONITOR_ROOT}/overview${toQueryString(query)}`)
    .then(normalizeOverview);
}

export function fetchSystemMonitorServices(
  query: SystemMonitorListQuery = {},
): Promise<SystemMonitorListView<SystemMonitorServiceHealthItemView>> {
  return apiRequest<Record<string, unknown>>(`${SYSTEM_MONITOR_ROOT}/services${toQueryString(query)}`)
    .then(normalizeServiceList);
}

export function fetchSystemMonitorJobs(
  query: SystemMonitorListQuery = {},
): Promise<SystemMonitorListView<SystemMonitorJobHealthItemView>> {
  return apiRequest<Record<string, unknown>>(`${SYSTEM_MONITOR_ROOT}/jobs${toQueryString(query)}`)
    .then(normalizeJobList);
}

export function fetchSystemMonitorTasks(
  query: SystemMonitorListQuery = {},
): Promise<SystemMonitorListView<SystemMonitorTaskHealthItemView>> {
  return apiRequest<Record<string, unknown>>(`${SYSTEM_MONITOR_ROOT}/tasks${toQueryString(query)}`)
    .then(normalizeTaskList);
}

export function fetchSystemMonitorIntegrations(
  query: SystemMonitorListQuery = {},
): Promise<SystemMonitorListView<SystemMonitorIntegrationHealthItemView>> {
  return apiRequest<Record<string, unknown>>(`${SYSTEM_MONITOR_ROOT}/integrations${toQueryString(query)}`)
    .then(normalizeIntegrationList);
}

export function fetchSystemMonitorSignals(
  query: SystemMonitorListQuery = {},
): Promise<SystemMonitorListView<SystemMonitorIncidentSignalView>> {
  return apiRequest<Record<string, unknown>>(`${SYSTEM_MONITOR_ROOT}/signals${toQueryString(query)}`)
    .then(normalizeSignalList);
}

export function fetchSystemMonitorSignalDetail(
  signalKey: string,
  query: { returnTo?: string; returnFilterContext?: string } = {},
): Promise<SystemMonitorSignalDetailView> {
  return apiRequest<Record<string, unknown>>(`${SYSTEM_MONITOR_ROOT}/signals/${encodeURIComponent(signalKey)}${toQueryString(query)}`)
    .then(normalizeSignalDetail);
}
