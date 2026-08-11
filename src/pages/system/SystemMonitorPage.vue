<template>
  <AdminShellLayout>
    <main class="workbench-page system-monitor-page" data-testid="system-monitor-page">
      <header class="page-header">
        <div class="page-header__main">
          <p class="page-eyebrow">System Administration</p>
          <h1 class="page-title">System Monitor</h1>
          <p class="page-subtitle">Read-only system posture, source availability, and investigation routing.</p>
        </div>
        <div class="page-header__actions">
          <span v-if="overview" class="status-tag" :class="statusTone(overview.overallStatus)">
            {{ stateLabel(overview.overallStatus) }}
          </span>
          <button class="btn btn-secondary" type="button" :disabled="loading" @click="load(true)">
            {{ loading ? "Refreshing" : "Refresh" }}
          </button>
        </div>
      </header>

      <section v-if="surfaceState === 'forbidden'" class="sm-state-panel" data-testid="system-monitor-state-forbidden">
        <h2>Access unavailable</h2>
        <p>System Monitor requires system administration read access.</p>
      </section>

      <section v-else-if="surfaceState === 'loading'" class="sm-state-panel" data-testid="system-monitor-state-loading">
        <LoadingOverlay :show="true" label="Loading System Monitor..." />
        <h2>Loading</h2>
      </section>

      <SystemMonitorOverviewContent v-else :overview="overview" :surface-state="surfaceState" />
    </main>
  </AdminShellLayout>
</template>

<script setup lang="ts">
import AdminShellLayout from "@/layouts/AdminShellLayout.vue";
import LoadingOverlay from "@/components/common/LoadingOverlay.vue";
import SystemMonitorOverviewContent from "@/features/system-admin/system-monitor/SystemMonitorOverviewContent.vue";
import { stateLabel, statusTone } from "@/features/system-admin/system-monitor/state";
import { useSystemMonitorOverview } from "@/features/system-admin/system-monitor/useSystemMonitorOverview";

const { loading, overview, surfaceState, load } = useSystemMonitorOverview();
</script>

<style scoped>
.sm-state-panel {
  background: var(--surface-0);
  border: 1px solid var(--ink-200);
  border-radius: 8px;
  box-shadow: var(--shadow-sm);
  padding: 18px;
  position: relative;
}

.sm-state-panel h2 {
  font-size: 16px;
  margin-bottom: 8px;
}

.sm-state-panel p {
  color: var(--ink-600);
}
</style>
