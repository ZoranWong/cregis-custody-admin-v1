<template>
  <section v-if="!overview" class="sm-state-panel" data-testid="system-monitor-state-empty">
    <h2>No monitor data</h2>
    <p>The overview returned no source evidence for this filter context.</p>
  </section>

  <template v-else>
    <section class="sm-posture-panel" :data-testid="`system-monitor-state-${surfaceState}`">
      <div>
        <p class="sm-label">Overall Health Summary</p>
        <h2>{{ stateLabel(overview.overallStatus) }}</h2>
        <p>{{ postureSummary }}</p>
      </div>
      <dl>
        <div>
          <dt>Observed</dt>
          <dd>{{ overview.observedAt || "not available" }}</dd>
        </div>
        <div>
          <dt>Last checked</dt>
          <dd>{{ overview.lastCheckedAt || "not available" }}</dd>
        </div>
        <div>
          <dt>Source freshness</dt>
          <dd>{{ sourceFreshness }}</dd>
        </div>
      </dl>
    </section>

    <section v-if="overview.missingSourceWarning" class="sm-warning-band">
      {{ overview.missingSourceWarning }}
    </section>

    <section class="sm-severity-strip" aria-label="Severity counts">
      <span v-for="item in severityItems" :key="item.key">
        {{ item.label }} <strong>{{ item.value }}</strong>
      </span>
    </section>

    <section class="sm-summary-grid" aria-label="System Monitor status summaries">
      <article v-for="summary in overview.statusSummaries" :key="summary.summaryKey" class="sm-summary-cell">
        <div class="sm-summary-cell__header">
          <h2>{{ summary.displayName }}</h2>
          <span class="status-tag" :class="statusTone(summary.status)">
            {{ stateLabel(summary.status) }}
          </span>
        </div>
        <p>{{ summary.summary }}</p>
        <dl>
          <div>
            <dt>Source</dt>
            <dd>{{ stateLabel(summary.sourceStatus) }}</dd>
          </div>
          <div>
            <dt>Observed</dt>
            <dd>{{ summary.count }}</dd>
          </div>
          <div>
            <dt>Affected</dt>
            <dd>{{ summary.affectedCount }}</dd>
          </div>
        </dl>
      </article>
    </section>

    <section class="table-wrap sm-source-table">
      <div class="sm-section-header">
        <div>
          <h2>Source Availability</h2>
          <p>{{ overview.sourceAvailability.length }} source families</p>
        </div>
      </div>
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>Source Family</th>
              <th>Status</th>
              <th>Mode</th>
              <th>Freshness</th>
              <th>Last Checked</th>
              <th>Reason</th>
            </tr>
          </thead>
          <tbody v-if="overview.sourceAvailability.length">
            <tr v-for="source in overview.sourceAvailability" :key="source.sourceFamily">
              <td>
                <span class="cell-title">{{ stateLabel(source.sourceFamily) }}</span>
                <span v-if="source.residualRisk" class="cell-muted">{{ source.residualRisk }}</span>
              </td>
              <td><span class="status-tag" :class="statusTone(source.sourceStatus)">{{ stateLabel(source.sourceStatus) }}</span></td>
              <td>{{ sourceModeLabel(source.sourceMode) }}</td>
              <td>{{ stateLabel(source.freshnessState) }}</td>
              <td>{{ source.lastCheckedAt || "not available" }}</td>
              <td>{{ source.reason || source.displayMessage }}</td>
            </tr>
          </tbody>
          <tbody v-else>
            <tr>
              <td colspan="6" class="empty-state">No source availability payload was returned.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="sm-lower-grid">
      <div class="table-wrap">
        <div class="sm-section-header">
          <div>
            <h2>Active Signals Preview</h2>
            <p>{{ overview.activeSignalPreview.length }} signal(s)</p>
          </div>
        </div>
        <div v-if="overview.activeSignalPreview.length" class="sm-signal-list">
          <article v-for="signal in overview.activeSignalPreview" :key="signal.signalKey" class="sm-signal-row">
            <div>
              <strong>{{ signal.summary }}</strong>
              <span>{{ stateLabel(signal.affectedArea) }} · {{ signal.detectedAt || "not available" }}</span>
              <small v-if="signal.recommendedRouting.length">
                {{ signal.recommendedRouting[0]?.targetLabel }} · read-only
              </small>
            </div>
            <span class="status-tag" :class="statusTone(signal.status)">{{ stateLabel(signal.status) }}</span>
          </article>
        </div>
        <div v-else class="empty-state">No active signal preview is available.</div>
      </div>

      <div class="table-wrap">
        <div class="sm-section-header">
          <div>
            <h2>Filtered Drilldown Links</h2>
            <p>{{ overview.drilldownLinks.length }} route hint(s)</p>
          </div>
        </div>
        <div class="sm-link-list">
          <RouterLink v-for="link in overview.drilldownLinks" :key="link.targetRouteRef" class="btn btn-secondary sm-link-button" :to="drilldownTo(link)">
            {{ stateLabel(link.targetRouteRef) }}
          </RouterLink>
        </div>
      </div>
    </section>

    <section class="sm-legend table-wrap">
      <div class="sm-section-header">
        <div>
          <h2>State Legend</h2>
          <p>Positive source evidence is required before a family can be shown as normal.</p>
        </div>
      </div>
      <ul>
        <li><strong>Normal</strong> positive source evidence proves current posture.</li>
        <li><strong>Degraded</strong> source exists and warning or failure evidence is present.</li>
        <li><strong>Stale</strong> latest source evidence is older than the freshness policy.</li>
        <li><strong>Unknown</strong> source exists but cannot prove current posture.</li>
        <li><strong>Not available</strong> source or field is missing, unreadable, or deferred.</li>
      </ul>
    </section>
  </template>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { RouterLink } from "vue-router";
import type { LocationQueryRaw, RouteLocationRaw } from "vue-router";
import { sourceModeLabel, stateLabel, statusTone } from "@/features/system-admin/system-monitor/state";
import type { SystemMonitorDrilldownLinkView, SystemMonitorOverviewView, SystemMonitorSeverity, SystemMonitorSurfaceState } from "./types";
import "./SystemMonitorOverviewContent.css";

const props = defineProps<{
  overview: SystemMonitorOverviewView | null;
  surfaceState: SystemMonitorSurfaceState;
}>();

const severityOrder: SystemMonitorSeverity[] = ["critical", "major", "minor", "info", "unknown"];

const severityItems = computed(() => severityOrder.map((key) => ({
  key,
  label: stateLabel(key),
  value: props.overview?.severityCounts[key] ?? 0,
})));

const sourceFreshness = computed(() => {
  const states = props.overview?.sourceAvailability.map((source) => source.freshnessState) ?? [];
  if (states.length === 0) return "not available";
  if (states.includes("stale")) return "stale";
  if (states.includes("not_available")) return "partial";
  if (states.includes("unknown")) return "unknown";
  return "fresh";
});

const postureSummary = computed(() => {
  if (!props.overview) return "";
  const affected = props.overview.primaryDegradedArea ? stateLabel(props.overview.primaryDegradedArea) : "no affected family";
  return `${affected}; missing telemetry is never shown as normal.`;
});

function drilldownTo(link: SystemMonitorDrilldownLinkView): RouteLocationRaw {
  if (["services", "jobs", "tasks"].includes(link.targetRouteRef)) {
    return {
      name: "system-monitor-service-jobs",
      query: {
        tab: link.targetRouteRef,
        ...queryFromFilterContext(link.filterContext),
      },
    };
  }
  if (link.targetRouteRef === "integrations") {
    return {
      name: "system-monitor-integrations",
      query: queryFromFilterContext(link.filterContext),
    };
  }
  if (link.targetRouteRef === "signals") {
    return {
      name: "system-monitor-signals",
      query: queryFromFilterContext(link.filterContext),
    };
  }
  return { name: "system-monitor" };
}

function queryFromFilterContext(filterContext: Record<string, unknown>): LocationQueryRaw {
  const query: LocationQueryRaw = {};
  Object.entries(filterContext).forEach(([key, value]) => {
    if (value === undefined) {
      return;
    }
    if (Array.isArray(value)) {
      query[key] = value.map((item) => item == null ? null : String(item));
      return;
    }
    query[key] = value == null ? null : String(value);
  });
  return query;
}
</script>
