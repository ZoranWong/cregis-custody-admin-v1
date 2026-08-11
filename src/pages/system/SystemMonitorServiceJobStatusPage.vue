<template>
  <AdminShellLayout>
    <main class="workbench-page system-monitor-page" data-testid="system-monitor-service-job-page">
      <header class="page-header">
        <div class="page-header__main">
          <p class="page-eyebrow">System Monitor</p>
          <h1 class="page-title">Service And Job Status</h1>
          <p class="page-subtitle">Read-only service, scheduled job, and background task posture.</p>
        </div>
        <div class="page-header__actions">
          <RouterLink class="btn btn-secondary" to="/system/monitor">Back to Overview</RouterLink>
          <button class="btn btn-secondary" type="button" :disabled="loading" @click="load">
            {{ loading ? "Refreshing" : "Refresh" }}
          </button>
        </div>
      </header>

      <section class="sm-filter-panel">
        <div class="page-tabs">
          <button v-for="tab in tabs" :key="tab" class="page-tab" :class="{ active: activeTab === tab }" type="button" @click="setTab(tab)">
            {{ stateLabel(tab) }}
          </button>
        </div>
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
        <LoadingOverlay :show="true" label="Loading service and job status..." />
        <h2>Loading</h2>
      </section>
      <template v-else>
        <SystemMonitorServiceJobTables :active-tab="activeTab" :list="current" :surface-state="surfaceState" />
        <SystemMonitorSourceFreshness :sources="sourceAvailability" />
      </template>
    </main>
  </AdminShellLayout>
</template>

<script setup lang="ts">
import { RouterLink } from "vue-router";
import { useRoute } from "vue-router";
import AdminShellLayout from "@/layouts/AdminShellLayout.vue";
import LoadingOverlay from "@/components/common/LoadingOverlay.vue";
import SystemMonitorServiceJobTables from "@/features/system-admin/system-monitor/SystemMonitorServiceJobTables.vue";
import SystemMonitorSourceFreshness from "@/features/system-admin/system-monitor/SystemMonitorSourceFreshness.vue";
import { stateLabel } from "@/features/system-admin/system-monitor/state";
import { serviceJobTab, useSystemMonitorServiceJobs, type ServiceJobTab } from "@/features/system-admin/system-monitor/useSystemMonitorServiceJobs";
import "./SystemMonitorServiceJobStatusPage.css";

const tabs: ServiceJobTab[] = ["services", "jobs", "tasks"];
const route = useRoute();
const { activeTab, current, filters, loading, sourceAvailability, surfaceState, load, setTab, updateFilter } = useSystemMonitorServiceJobs(serviceJobTab(route.query.tab));

filters.status = singleQuery(route.query.status);
filters.sourceStatus = singleQuery(route.query.source_status);

function selectValue(event: Event): string | undefined {
  const value = (event.target as HTMLSelectElement).value;
  return value || undefined;
}

function singleQuery(value: unknown): string | undefined {
  return Array.isArray(value) ? String(value[0] || "") || undefined : value ? String(value) : undefined;
}
</script>
