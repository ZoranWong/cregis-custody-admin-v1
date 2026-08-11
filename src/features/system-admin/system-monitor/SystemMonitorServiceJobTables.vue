<template>
  <section class="table-wrap sm-service-table" data-testid="system-monitor-service-job-table">
    <div class="sm-section-header">
      <div>
        <h2>{{ title }}</h2>
        <p>{{ pagination.totalCount }} row(s) · page {{ pagination.page }} / {{ pagination.totalPages }}</p>
      </div>
    </div>
    <div v-if="surfaceState === 'empty'" class="empty-state">No inventory rows match this read-only filter.</div>
    <div v-else class="table-scroll">
      <table class="data-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Status</th>
            <th>Source</th>
            <th>Owner</th>
            <th>Last signal</th>
            <th>Failure summary</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in rows" :key="item.key">
            <td>
              <span class="cell-title">{{ item.name }}</span>
              <span class="cell-muted">{{ item.type }}</span>
            </td>
            <td><span class="status-tag" :class="statusTone(item.status)">{{ stateLabel(item.status) }}</span></td>
            <td>{{ stateLabel(item.sourceStatus) }}</td>
            <td>{{ item.owner || "not available" }}</td>
            <td>{{ item.lastSignal || "not available" }}</td>
            <td>{{ item.failure || item.summary }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { stateLabel, statusTone } from "./state";
import type {
  SystemMonitorJobHealthItemView,
  SystemMonitorListView,
  SystemMonitorRuntimeState,
  SystemMonitorServiceHealthItemView,
  SystemMonitorSourceStatus,
  SystemMonitorSurfaceState,
  SystemMonitorTaskHealthItemView,
} from "./types";
import type { ServiceJobTab } from "./useSystemMonitorServiceJobs";

type List = SystemMonitorListView<SystemMonitorServiceHealthItemView | SystemMonitorJobHealthItemView | SystemMonitorTaskHealthItemView> | null;

const props = defineProps<{
  activeTab: ServiceJobTab;
  list: List;
  surfaceState: SystemMonitorSurfaceState;
}>();

const pagination = computed(() => props.list?.pagination ?? { page: 1, pageSize: 20, totalPages: 1, totalCount: 0 });
const title = computed(() => props.activeTab === "jobs" ? "Scheduled Jobs" : props.activeTab === "tasks" ? "Background Tasks" : "Services");

const rows = computed(() => (props.list?.items ?? []).map((item) => {
  if ("jobKey" in item) {
    return row(item.jobKey, item.displayName, item.jobType, item.status, item.sourceStatus, item.ownerHint, item.lastRunAt, item.lastFailureSummary, item.summary);
  }
  if ("taskKey" in item) {
    return row(item.taskKey, item.displayName, item.taskType, item.status, item.sourceStatus, item.ownerHint, item.lastSeenAt, item.failureSummary, item.summary);
  }
  return row(item.serviceKey, item.displayName, item.componentRef, item.status, item.sourceStatus, item.ownerHint, item.lastSeenAt, item.failureSummary, item.summary);
}));

function row(
  key: string,
  name: string,
  type: string,
  status: SystemMonitorRuntimeState,
  sourceStatus: SystemMonitorSourceStatus,
  owner: string | null,
  lastSignal: string | null,
  failure: string | null,
  summary: string,
) {
  return { key, name, type, status, sourceStatus, owner, lastSignal, failure, summary };
}
</script>
