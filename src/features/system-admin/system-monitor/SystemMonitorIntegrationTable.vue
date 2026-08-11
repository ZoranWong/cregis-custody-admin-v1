<template>
  <section class="table-wrap sm-service-table" data-testid="system-monitor-integration-table">
    <div class="sm-section-header">
      <div>
        <h2>Integration Health</h2>
        <p>{{ pagination.totalCount }} row(s) · page {{ pagination.page }} / {{ pagination.totalPages }}</p>
      </div>
    </div>
    <div v-if="surfaceState === 'empty'" class="empty-state">No integration rows match this read-only filter.</div>
    <div v-else class="table-scroll">
      <table class="data-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Status</th>
            <th>Source</th>
            <th>Owner</th>
            <th>Last success</th>
            <th>Last failure</th>
            <th>Latency</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="item in list?.items ?? []"
            :key="item.integrationKey"
            :class="{ 'is-selected': item.integrationKey === selectedKey }"
            @click="$emit('select', item.integrationKey)"
          >
            <td>
              <span class="cell-title">{{ item.displayName }}</span>
              <span class="cell-muted">{{ item.integrationType }}</span>
            </td>
            <td><span class="status-tag" :class="statusTone(item.status)">{{ stateLabel(item.status) }}</span></td>
            <td>{{ stateLabel(item.sourceStatus) }}</td>
            <td>{{ item.ownerHint || "not available" }}</td>
            <td>{{ item.lastSuccessAt || "not available" }}</td>
            <td>{{ item.failureSummary || item.lastFailureAt || "not available" }}</td>
            <td>{{ item.latencyMs == null ? "not available" : `${item.latencyMs} ms` }}</td>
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
  SystemMonitorIntegrationHealthItemView,
  SystemMonitorListView,
  SystemMonitorSurfaceState,
} from "./types";

const props = defineProps<{
  list: SystemMonitorListView<SystemMonitorIntegrationHealthItemView> | null;
  selectedKey: string | null;
  surfaceState: SystemMonitorSurfaceState;
}>();
defineEmits<{ select: [integrationKey: string] }>();

const pagination = computed(() => props.list?.pagination ?? { page: 1, pageSize: 20, totalPages: 1, totalCount: 0 });
</script>
