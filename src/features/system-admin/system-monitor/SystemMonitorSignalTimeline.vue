<template>
  <section class="table-wrap sm-signal-layout" data-testid="system-monitor-signal-timeline">
    <div class="sm-section-header">
      <div>
        <h2>Signal Timeline</h2>
        <p>{{ list?.pagination.totalCount ?? 0 }} signal(s), grouped by severity and time.</p>
      </div>
    </div>
    <div v-if="surfaceState === 'empty'" class="empty-state">No signals match this read-only filter.</div>
    <div v-else class="sm-signal-grid">
      <div class="sm-signal-list">
        <button v-for="signal in list?.items ?? []" :key="signal.signalKey" type="button" class="sm-signal-item" @click="$emit('select', signal.signalKey)">
          <span class="status-tag" :class="statusTone(signal.status)">{{ stateLabel(signal.severity) }}</span>
          <strong>{{ signal.summary }}</strong>
          <small>{{ stateLabel(signal.affectedArea) }} · {{ signal.detectedAt || "not available" }} · {{ stateLabel(signal.sourceStatus) }}</small>
        </button>
      </div>
      <aside class="sm-signal-detail">
        <h3>Selected Signal Detail</h3>
        <template v-if="selected">
          <dl class="summary-list">
            <div><dt>Severity</dt><dd>{{ stateLabel(selected.signal.severity) }}</dd></div>
            <div><dt>Affected area</dt><dd>{{ stateLabel(selected.signal.affectedArea) }}</dd></div>
            <div><dt>Object</dt><dd>{{ selected.signal.affectedObjectRef || "not available" }}</dd></div>
            <div><dt>Current state</dt><dd>{{ stateLabel(selected.signal.status) }}</dd></div>
            <div><dt>Source state</dt><dd>{{ stateLabel(selected.signal.sourceStatus) }}</dd></div>
          </dl>
          <p>{{ selected.signal.summary }}</p>
          <div class="sm-routing-list">
            <span v-for="route in selected.signal.recommendedRouting" :key="route.routingHintKey">
              Routing: {{ route.targetLabel }} · {{ stateLabel(route.availability) }}
            </span>
          </div>
          <div class="empty-state">Acknowledgement disabled: durable incident workflow is outside P0 scope.</div>
        </template>
        <p v-else class="empty-state">Select a signal to inspect read-only detail.</p>
      </aside>
    </div>
  </section>
</template>

<script setup lang="ts">
import { stateLabel, statusTone } from "./state";
import type {
  SystemMonitorIncidentSignalView,
  SystemMonitorListView,
  SystemMonitorSignalDetailView,
  SystemMonitorSurfaceState,
} from "./types";

defineEmits<{ select: [signalKey: string] }>();
defineProps<{
  list: SystemMonitorListView<SystemMonitorIncidentSignalView> | null;
  selected: SystemMonitorSignalDetailView | null;
  surfaceState: SystemMonitorSurfaceState;
}>();
</script>
