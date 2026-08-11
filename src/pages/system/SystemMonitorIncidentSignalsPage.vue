<template>
  <AdminShellLayout>
    <main class="workbench-page system-monitor-page" data-testid="system-monitor-signals-page">
      <header class="page-header">
        <div class="page-header__main">
          <p class="page-eyebrow">System Monitor</p>
          <h1 class="page-title">Incident Signals</h1>
          <p class="page-subtitle">Read-only degraded, stale, unknown, and unavailable operating signals.</p>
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
          Affected area
          <select :value="filters.affectedArea || ''" @change="updateFilter({ affectedArea: selectValue($event) })">
            <option value="">All</option>
            <option value="admin_runtime">admin runtime</option>
            <option value="services_jobs_tasks">services jobs tasks</option>
            <option value="integrations">integrations</option>
            <option value="incident_signals">incident signals</option>
            <option value="unknown">unknown</option>
          </select>
        </label>
        <label>
          Status
          <select :value="filters.status || ''" @change="updateFilter({ status: selectValue($event) })">
            <option value="">All</option>
            <option value="degraded">degraded</option>
            <option value="down">down</option>
            <option value="stale">stale</option>
            <option value="unknown">unknown</option>
            <option value="not_available">not available</option>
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
        <LoadingOverlay :show="true" label="Loading incident signals..." />
        <h2>Loading</h2>
      </section>
      <template v-else>
        <section class="sm-readonly-boundary">
          <strong>Read-only boundary</strong>
          <span>No acknowledgement, assignment, alert delivery, escalation, recovery, retry, or configuration write is available here.</span>
        </section>
        <SystemMonitorSignalTimeline
          :list="signals"
          :selected="selected"
          :surface-state="surfaceState"
          @select="selectSignal"
        />
        <section class="sm-detail-grid">
          <SystemMonitorSourceFreshness :sources="sourceAvailability" />
          <article class="table-wrap sm-inline-detail">
            <div class="sm-section-header">
              <div>
                <h2>State Legend</h2>
                <p>Missing telemetry remains visible in the current result.</p>
              </div>
            </div>
            <dl class="summary-list">
              <div><dt>degraded</dt><dd>warning or failure evidence is present</dd></div>
              <div><dt>stale</dt><dd>last checked time is outside the expected window</dd></div>
              <div><dt>not available</dt><dd>source is missing and cannot be treated as healthy</dd></div>
            </dl>
          </article>
        </section>
      </template>
    </main>
  </AdminShellLayout>
</template>

<script setup lang="ts">
import { RouterLink, useRoute } from "vue-router";
import LoadingOverlay from "@/components/common/LoadingOverlay.vue";
import SystemMonitorSignalTimeline from "@/features/system-admin/system-monitor/SystemMonitorSignalTimeline.vue";
import SystemMonitorSourceFreshness from "@/features/system-admin/system-monitor/SystemMonitorSourceFreshness.vue";
import { useSystemMonitorSignals } from "@/features/system-admin/system-monitor/useSystemMonitorIntegrationSignals";
import AdminShellLayout from "@/layouts/AdminShellLayout.vue";
import "./SystemMonitorServiceJobStatusPage.css";

const route = useRoute();
const { filters, loading, selected, signals, sourceAvailability, surfaceState, load, selectSignal, updateFilter } = useSystemMonitorSignals();

filters.severity = singleQuery(route.query.severity);
filters.affectedArea = singleQuery(route.query.affected_area);
filters.status = singleQuery(route.query.status);
filters.sourceStatus = singleQuery(route.query.source_status);
filters.signalType = singleQuery(route.query.signal_type);

function selectValue(event: Event): string | undefined {
  const value = (event.target as HTMLSelectElement).value;
  return value || undefined;
}

function singleQuery(value: unknown): string | undefined {
  return Array.isArray(value) ? String(value[0] || "") || undefined : value ? String(value) : undefined;
}
</script>
