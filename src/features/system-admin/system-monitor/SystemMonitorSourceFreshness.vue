<template>
  <section class="table-wrap sm-source-table" data-testid="system-monitor-source-freshness">
    <div class="sm-section-header">
      <div>
        <h2>Source Freshness</h2>
        <p>{{ sources.length }} source family/families in current result.</p>
      </div>
    </div>
    <ul class="sm-source-list">
      <li v-for="source in sources" :key="source.sourceFamily">
        <span>{{ stateLabel(source.sourceFamily) }}</span>
        <span class="status-tag" :class="statusTone(source.sourceStatus)">{{ stateLabel(source.sourceStatus) }}</span>
        <small>{{ source.residualRisk || source.displayMessage }}</small>
      </li>
    </ul>
    <div v-if="!sources.length" class="empty-state">Empty inventory for this filter. No source family is being reported as healthy.</div>
  </section>
</template>

<script setup lang="ts">
import { stateLabel, statusTone } from "./state";
import type { SystemMonitorSourceAvailabilityView } from "./types";

defineProps<{
  sources: SystemMonitorSourceAvailabilityView[];
}>();
</script>
