<template>
  <AdminShellLayout>
    <main class="workbench-page system-monitor-page" data-testid="system-monitor-integration-page">
      <header class="page-header">
        <div class="page-header__main">
          <p class="page-eyebrow">System Monitor</p>
          <h1 class="page-title">Integration Health</h1>
          <p class="page-subtitle">Read-only integration and dependency posture.</p>
        </div>
        <div class="page-header__actions">
          <RouterLink class="btn btn-secondary" to="/system/monitor">Back to Overview</RouterLink>
          <button class="btn btn-secondary" type="button" :disabled="loading" @click="load">
            {{ loading ? "Refreshing" : "Refresh" }}
          </button>
        </div>
      </header>

      <section class="sm-filter-panel">
        <label>
          Status
          <select :value="filters.status || ''" @change="updateFilter({ status: selectValue($event) })">
            <option value="">All</option>
            <option value="degraded">degraded</option>
            <option value="stale">stale</option>
            <option value="not_available">not available</option>
            <option value="normal">normal</option>
          </select>
        </label>
        <label>
          Severity
          <select :value="filters.severity || ''" @change="updateFilter({ severity: selectValue($event) })">
            <option value="">All</option>
            <option value="critical">critical</option>
            <option value="major">major</option>
            <option value="minor">minor</option>
            <option value="info">info</option>
            <option value="unknown">unknown</option>
          </select>
        </label>
        <label>
          Integration
          <select :value="filters.integrationType || ''" @change="updateFilter({ integrationType: selectValue($event) })">
            <option value="">All</option>
            <option value="provider">provider</option>
            <option value="internal_service">internal service</option>
            <option value="message_channel">message channel</option>
            <option value="data_source">data source</option>
          </select>
        </label>
        <label>
          Source
          <select :value="filters.sourceStatus || ''" @change="updateFilter({ sourceStatus: selectValue($event) })">
            <option value="">All</option>
            <option value="ok">ok</option>
            <option value="degraded">degraded</option>
            <option value="stale">stale</option>
            <option value="not_available">not available</option>
          </select>
        </label>
      </section>

      <section v-if="surfaceState === 'forbidden'" class="sm-state-panel">
        <h2>Access unavailable</h2>
        <p>System Monitor requires system administration read access.</p>
      </section>
      <section v-else-if="surfaceState === 'loading'" class="sm-state-panel">
        <LoadingOverlay :show="true" label="Loading integration health..." />
        <h2>Loading</h2>
      </section>
      <template v-else>
        <SystemMonitorIntegrationTable
          :list="integrations"
          :selected-key="selectedIntegrationKey"
          :surface-state="surfaceState"
          @select="selectIntegration"
        />
        <section class="sm-detail-grid">
          <article class="table-wrap sm-inline-detail">
            <div class="sm-section-header">
              <div>
                <h2>Integration Detail</h2>
                <p>{{ selectedIntegration?.integrationKey || "not available" }}</p>
              </div>
            </div>
            <dl v-if="selectedIntegration" class="summary-list">
              <div><dt>Status</dt><dd>{{ stateLabel(selectedIntegration.status) }}</dd></div>
              <div><dt>Severity</dt><dd>{{ stateLabel(selectedIntegration.severity) }}</dd></div>
              <div><dt>Owner</dt><dd>{{ selectedIntegration.ownerHint || "not available" }}</dd></div>
              <div><dt>Source</dt><dd>{{ stateLabel(selectedIntegration.sourceStatus) }}</dd></div>
              <div><dt>Summary</dt><dd>{{ selectedIntegration.summary }}</dd></div>
            </dl>
            <div v-else class="empty-state">No integration detail is available for this filter.</div>
          </article>
          <SystemMonitorSourceFreshness :sources="sourceAvailability" />
        </section>
      </template>
    </main>
  </AdminShellLayout>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { RouterLink, useRoute } from "vue-router";
import LoadingOverlay from "@/components/common/LoadingOverlay.vue";
import SystemMonitorIntegrationTable from "@/features/system-admin/system-monitor/SystemMonitorIntegrationTable.vue";
import SystemMonitorSourceFreshness from "@/features/system-admin/system-monitor/SystemMonitorSourceFreshness.vue";
import { stateLabel } from "@/features/system-admin/system-monitor/state";
import { useSystemMonitorIntegrations } from "@/features/system-admin/system-monitor/useSystemMonitorIntegrationSignals";
import AdminShellLayout from "@/layouts/AdminShellLayout.vue";
import "./SystemMonitorServiceJobStatusPage.css";

const route = useRoute();
const { filters, integrations, loading, sourceAvailability, surfaceState, load, updateFilter } = useSystemMonitorIntegrations();
const selectedIntegrationKey = ref<string | null>(null);

filters.status = singleQuery(route.query.status);
filters.severity = singleQuery(route.query.severity);
filters.integrationType = singleQuery(route.query.integration_type);
filters.sourceStatus = singleQuery(route.query.source_status);

const selectedIntegration = computed(() => {
  const items = integrations.value?.items ?? [];
  return items.find((item) => item.integrationKey === selectedIntegrationKey.value) ?? items[0] ?? null;
});

watch(integrations, (next) => {
  if (!next?.items.some((item) => item.integrationKey === selectedIntegrationKey.value)) {
    selectedIntegrationKey.value = next?.items[0]?.integrationKey ?? null;
  }
});

function selectIntegration(integrationKey: string): void {
  selectedIntegrationKey.value = integrationKey;
}

function selectValue(event: Event): string | undefined {
  const value = (event.target as HTMLSelectElement).value;
  return value || undefined;
}

function singleQuery(value: unknown): string | undefined {
  return Array.isArray(value) ? String(value[0] || "") || undefined : value ? String(value) : undefined;
}
</script>
