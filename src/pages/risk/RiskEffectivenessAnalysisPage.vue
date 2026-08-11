<template>
  <AdminShellLayout>
    <div class="workbench-page">
      <header class="page-header">
        <div class="page-header__main">
          <h1 class="page-title">Effectiveness Analysis</h1>
          <p class="page-subtitle">Monitor rule hit rates, false positive/negative rates, and tune detection thresholds.</p>
        </div>
        <button class="btn btn-primary" type="button" @click="load">Refresh</button>
      </header>

      <section class="filter-bar filter-bar--queue" aria-label="Effectiveness filters">
        <label>
          <span>Rule</span>
          <select disabled title="Rule filtering requires effectiveness API support">
            <option>All Rules</option>
          </select>
        </label>
        <label>
          <span>Window</span>
          <select :value="filters.measurementWindow" @change="updateFilter({ measurementWindow: ($event.target as HTMLSelectElement).value })">
            <option value="7d">7 days</option>
            <option value="30d">30 days</option>
            <option value="90d">90 days</option>
          </select>
        </label>
        <label class="queue-search">
          <span>Threshold override</span>
          <input
            :value="filters.thresholdOverride || ''"
            type="number"
            min="0"
            step="100"
            placeholder="Amount"
            @change="updateFilter({ thresholdOverride: Number(($event.target as HTMLInputElement).value || 0) || undefined })"
          />
        </label>
      </section>

      <div v-if="loading" class="state-block">Loading effectiveness analysis...</div>
      <div v-else-if="errorMessage" class="state-block risk-state--error">{{ errorMessage }}</div>
      <section v-else-if="dashboard" class="sort-toggle" aria-label="Effectiveness sort">
        <button class="active" type="button">By Hits (desc)</button>
        <button type="button" disabled title="FP sorting requires multi-rule effectiveness API support">By FP Rate (desc)</button>
        <button type="button" disabled title="FN sorting requires multi-rule effectiveness API support">By FN Rate (desc)</button>
      </section>

      <section v-if="dashboard" class="effectiveness-grid">
        <button class="metric-card" :class="{ selected: tuningOpen }" type="button" @click="tuningOpen = !tuningOpen">
          <span class="metric-card__title">High amount KYT screening</span>
          <strong class="metric-card__hits">{{ dashboard.totalHits.toLocaleString() }} <small>hits</small></strong>
          <span class="disposition-bar" aria-hidden="true">
            <span
              v-for="segment in dispositionSegments"
              :key="segment.key"
              :class="`disposition-bar__segment disposition-bar__segment--${segment.key}`"
              :style="{ width: `${segment.percent}%` }"
            ></span>
          </span>
          <span class="disposition-labels">
            <span v-for="segment in dispositionSegments" :key="`${segment.key}-label`">
              <i :class="`dot dot--${segment.key}`"></i>
              {{ segment.label }} {{ segment.count }}
            </span>
          </span>
          <span class="rate-row">
            <span>FP Rate: <strong>{{ falsePositivePercent }}</strong></span>
            <span>FN Rate: <strong>{{ falseNegativePercent }}</strong></span>
            <span>Delta: <strong>{{ hitDelta }}</strong></span>
          </span>
        </button>
      </section>

      <section v-if="dashboard && tuningOpen" class="detail-panel tuning-panel">
        <div class="panel-header">
          <div>
            <h2>Threshold Tuning</h2>
            <p>Compare current threshold simulation before applying a rule editor adjustment.</p>
          </div>
          <button class="btn btn-secondary btn-sm" type="button" @click="tuningOpen = false">Close</button>
        </div>
        <div class="tuning-grid">
          <div>
            <span class="summary-card__label">Hits before</span>
            <strong class="summary-card__value">{{ dashboard.thresholdSimulation.hitsBefore }}</strong>
          </div>
          <div>
            <span class="summary-card__label">Hits after</span>
            <strong class="summary-card__value">{{ dashboard.thresholdSimulation.hitsAfter }}</strong>
          </div>
          <div>
            <span class="summary-card__label">FP rate change</span>
            <strong class="summary-card__value">{{ percentValue(dashboard.thresholdSimulation.falsePositiveRateChange) }}</strong>
          </div>
          <div>
            <span class="summary-card__label">FN rate change</span>
            <strong class="summary-card__value">{{ percentValue(dashboard.thresholdSimulation.falseNegativeRateChange) }}</strong>
          </div>
        </div>
        <div class="tuning-control">
          <label for="thresholdOverride">
            Amount Threshold
            <input
              id="thresholdOverride"
              v-model.number="tuningThreshold"
              type="number"
              min="0"
              max="100000"
              step="100"
            />
          </label>
          <input
            v-model.number="tuningThreshold"
            aria-label="Amount threshold slider"
            type="range"
            min="0"
            max="100000"
            step="100"
          />
          <div class="tuning-supported">
            <label>
              Frequency Threshold
              <input
                v-model.number="tuningFrequency"
                type="number"
                min="1"
                max="100"
                step="1"
              />
            </label>
            <label>
              Score Threshold
              <input
                v-model.number="tuningScore"
                type="number"
                min="0"
                max="100"
                step="1"
              />
            </label>
          </div>
          <div class="tuning-actions">
            <span>{{ tuningThresholdLabel }}</span>
            <button class="btn btn-primary btn-sm" type="button" @click="applyThresholdOverride">Run Simulation</button>
          </div>
        </div>
      </section>

      <nav v-if="dashboard" class="page-tabs" aria-label="Effectiveness analysis type">
        <button class="page-tab" :class="{ active: activeTab === 'fp' }" type="button" @click="activeTab = 'fp'">False Positive Analysis</button>
        <button class="page-tab" :class="{ active: activeTab === 'fn' }" type="button" @click="activeTab = 'fn'">False Negative Analysis</button>
      </nav>

      <section v-if="dashboard" class="filter-bar filter-bar--queue" aria-label="Effectiveness detail filters">
        <span class="analysis-filter-label">{{ activeTab === "fp" ? "FP FILTERS" : "FN FILTERS" }}</span>
        <label>
          <span>Rule</span>
          <select disabled title="Rule filtering requires row-level effectiveness API support">
            <option>All Rules</option>
          </select>
        </label>
        <label class="queue-search">
          <span>Search</span>
          <input
            disabled
            :placeholder="activeTab === 'fp' ? 'Search merchant...' : 'Search discovery channel...'"
            title="Search requires row-level effectiveness API support"
          />
        </label>
      </section>

      <section v-if="dashboard" class="table-wrap">
        <table class="data-table">
          <thead>
            <tr v-if="activeTab === 'fp'">
              <th>Case#</th>
              <th>Merchant</th>
              <th>Hit Rule</th>
              <th>Hit Time</th>
              <th>Disposition</th>
              <th>Release Reason</th>
            </tr>
            <tr v-else>
              <th>Case#</th>
              <th>Merchant</th>
              <th>Discovery Channel</th>
              <th>Discovery Time</th>
              <th>Should-Hit Rule</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td class="state-cell" :colspan="activeTab === 'fp' ? 6 : 5">
                {{ detailEmptyText }}
              </td>
            </tr>
          </tbody>
        </table>
        <footer class="pagination">
          0-0 of 0 records
        </footer>
      </section>
    </div>
  </AdminShellLayout>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import AdminShellLayout from "@/layouts/AdminShellLayout.vue";
import { useRiskStrategyEffectiveness } from "@/features/risk/useRiskStrategyEffectiveness";

const { filters, loading, errorMessage, dashboard, falsePositivePercent, falseNegativePercent, hitDelta, load, updateFilter } =
  useRiskStrategyEffectiveness("rule-kyt-high-amount");
const activeTab = ref<"fp" | "fn">("fp");
const tuningOpen = ref(false);
const tuningThreshold = ref(filters.thresholdOverride ?? 0);
const tuningFrequency = ref(filters.thresholds?.frequency ?? 3);
const tuningScore = ref(filters.thresholds?.score ?? 75);

const dispositionSegments = computed(() => {
  const distribution = dashboard.value?.dispositionDistribution ?? {};
  const segments = [
    { key: "hold", label: "Hold", count: distribution.hold_count ?? distribution.hold ?? 0 },
    { key: "release", label: "Release", count: distribution.release_count ?? distribution.release ?? 0 },
    { key: "block", label: "Block", count: distribution.block_count ?? distribution.block ?? 0 },
    { key: "escalate", label: "Escalate", count: distribution.escalate_count ?? distribution.escalate ?? 0 }
  ];
  const total = segments.reduce((sum, segment) => sum + segment.count, 0) || dashboard.value?.totalHits || 1;
  return segments.map((segment) => ({
    ...segment,
    percent: Math.max(segment.count > 0 ? 3 : 0, (segment.count / total) * 100)
  }));
});

const detailEmptyText = computed(() => {
  if (activeTab.value === "fp") {
    const release = dashboard.value?.dispositionDistribution.release_count ?? dashboard.value?.dispositionDistribution.release ?? 0;
    return `Row-level false positive traces require effectiveness detail API support. Current aggregate release count: ${release}.`;
  }
  return "Row-level false negative traces require effectiveness detail API support.";
});

const tuningThresholdLabel = computed(() => {
  return tuningThreshold.value ? `Override ${tuningThreshold.value}` : "Using current rule threshold";
});

watch(
  () => filters.thresholdOverride,
  (nextThreshold) => {
    tuningThreshold.value = nextThreshold ?? 0;
  },
);

watch(
  () => filters.thresholds,
  (nextThresholds) => {
    tuningFrequency.value = nextThresholds?.frequency ?? 3;
    tuningScore.value = nextThresholds?.score ?? 75;
  },
);

function applyThresholdOverride(): void {
  updateFilter({
    thresholdOverride: tuningThreshold.value || undefined,
    thresholds: {
      amount: tuningThreshold.value || 0,
      frequency: tuningFrequency.value,
      score: tuningScore.value
    }
  });
}

function label(value: string): string {
  return value.replaceAll("_", " ");
}

function percentValue(value: number): string {
  return `${Math.round(value * 1000) / 10}%`;
}
</script>

<style scoped>
.filter-bar input:disabled,
.filter-bar select:disabled {
  background: var(--ink-50);
  color: var(--ink-400);
  cursor: not-allowed;
}

.sort-toggle {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.sort-toggle button {
  background: #fff;
  border: 1px solid var(--ink-200);
  border-radius: 6px;
  color: var(--ink-600);
  cursor: pointer;
  font-size: 12px;
  font-weight: 500;
  min-height: 30px;
  padding: 0 12px;
}

.sort-toggle button.active {
  background: var(--warning-500);
  border-color: var(--warning-500);
  color: #fff;
}

.sort-toggle button:disabled {
  color: var(--ink-400);
  cursor: not-allowed;
}

.effectiveness-grid {
  display: grid;
  gap: 16px;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.metric-card {
  background: #fff;
  border: 1px solid var(--ink-200);
  border-radius: 10px;
  box-shadow: var(--shadow-sm);
  cursor: pointer;
  display: grid;
  gap: 10px;
  padding: 18px 20px;
  text-align: left;
}

.metric-card:hover,
.metric-card.selected {
  border-color: var(--warning-500);
  box-shadow: 0 2px 12px rgba(249, 115, 22, 0.12);
}

.metric-card__title {
  color: var(--ink-950);
  font-size: 14px;
  font-weight: 650;
}

.metric-card__hits {
  color: var(--ink-950);
  font-size: 28px;
  line-height: 1.1;
}

.metric-card__hits small {
  color: var(--ink-500);
  font-size: 14px;
  font-weight: 400;
}

.disposition-bar {
  border-radius: 999px;
  display: flex;
  height: 8px;
  overflow: hidden;
}

.disposition-bar__segment--hold,
.dot--hold {
  background: var(--accent-500);
}

.disposition-bar__segment--release,
.dot--release {
  background: var(--ink-400);
}

.disposition-bar__segment--block,
.dot--block {
  background: var(--danger-500);
}

.disposition-bar__segment--escalate,
.dot--escalate {
  background: var(--warning-500);
}

.disposition-labels,
.rate-row {
  align-items: center;
  color: var(--ink-600);
  display: flex;
  flex-wrap: wrap;
  font-size: 12px;
  gap: 12px;
}

.dot {
  border-radius: 2px;
  display: inline-block;
  height: 8px;
  margin-right: 4px;
  width: 8px;
}

.analysis-filter-label {
  color: var(--ink-500);
  font-size: 11px;
  font-weight: 650;
  letter-spacing: 0.04em;
}

.tuning-grid {
  display: grid;
  gap: 12px;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  padding: 16px;
}

.tuning-control {
  border-top: 1px solid var(--ink-100);
  display: grid;
  gap: 10px;
  padding: 0 16px 16px;
}

.tuning-control label {
  color: var(--ink-600);
  display: grid;
  font-size: 12px;
  font-weight: 650;
  gap: 6px;
}

.tuning-control input[type="number"] {
  border: 1px solid var(--ink-200);
  border-radius: 6px;
  color: var(--ink-800);
  min-height: 34px;
  padding: 0 10px;
}

.tuning-control input:disabled {
  background: var(--ink-50);
  color: var(--ink-400);
  cursor: not-allowed;
}

.tuning-control input[type="range"] {
  accent-color: var(--accent-600);
}

.tuning-supported {
  border: 1px dashed var(--ink-200);
  border-radius: 8px;
  display: grid;
  gap: 10px;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  padding: 12px;
}

.tuning-actions {
  align-items: center;
  color: var(--ink-500);
  display: flex;
  flex-wrap: wrap;
  font-size: 12px;
  gap: 10px;
  justify-content: space-between;
}

.state-cell {
  color: var(--ink-500);
  padding: 28px 24px !important;
  text-align: center !important;
}

@media (max-width: 960px) {
  .effectiveness-grid {
    grid-template-columns: 1fr;
  }
}
</style>
