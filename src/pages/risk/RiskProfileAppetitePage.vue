<template>
  <AdminShellLayout>
    <div class="workbench-page">
      <header class="page-header">
        <div class="page-header__main">
          <h1 class="page-title">Risk Profile & Appetite</h1>
          <p class="page-subtitle">View merchant risk profiles, event timelines, and configure organizational risk appetite thresholds.</p>
        </div>
        <button class="btn btn-primary" type="button" @click="load">Refresh</button>
      </header>

      <nav class="page-tabs" aria-label="Risk profile and appetite workspace">
        <button class="page-tab" :class="{ active: activeTab === 'profile' }" type="button" @click="activeTab = 'profile'">
          Risk Profile
          <span class="tab-count">{{ profiles.length }}</span>
        </button>
        <button class="page-tab" :class="{ active: activeTab === 'appetite' }" type="button" @click="activeTab = 'appetite'">
          Risk Appetite Config
          <span class="tab-count">{{ dualConfirmationRequired ? "!" : "" }}</span>
        </button>
      </nav>

      <section v-if="activeTab === 'profile'" class="filter-bar filter-bar--queue" aria-label="Risk profile filters">
        <label>
          <span>Risk level</span>
          <select :value="filters.riskLevel || ''" @change="updateFilter({ riskLevel: ($event.target as HTMLSelectElement).value || undefined })">
            <option value="">All Risk Levels</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </label>
        <label>
          <span>Merchant type</span>
          <select :value="filters.merchantType || ''" @change="updateFilter({ merchantType: ($event.target as HTMLSelectElement).value || undefined })">
            <option value="">All Merchant Types</option>
            <option value="enterprise">Enterprise</option>
            <option value="exchange">Exchange</option>
            <option value="payment_provider">Payment provider</option>
          </select>
        </label>
        <label>
          <span>High-risk entity</span>
          <select :value="highRiskFilterValue" @change="updateFilter({ highRiskFlag: highRiskFilter(($event.target as HTMLSelectElement).value) })">
            <option value="">High-Risk Entity</option>
            <option value="true">Yes</option>
            <option value="false">No</option>
          </select>
        </label>
        <label class="queue-search">
          <span>Keyword</span>
          <input :value="filters.keyword || ''" placeholder="Search merchant name..." @change="updateFilter({ keyword: ($event.target as HTMLInputElement).value || undefined })" />
        </label>
      </section>

      <section v-if="activeTab === 'profile'" class="table-wrap">
        <div v-if="loading" class="state-block">Loading risk profiles...</div>
        <div v-else-if="errorMessage" class="state-block risk-state--error">{{ errorMessage }}</div>
        <div v-else-if="!profiles.length" class="state-block">No merchant risk profiles found.</div>
        <table v-else class="data-table data-table--interactive">
          <thead>
            <tr>
              <th>Merchant</th>
              <th>Risk Level</th>
              <th>Score</th>
              <th>Trend</th>
              <th>Recent Events</th>
              <th>High-Risk</th>
              <th>Updated</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="profile in profiles" :key="profile.profileId" :class="{ selected: selectedProfile?.profileId === profile.profileId }" @click="selectProfile(profile.profileId)">
              <td>
                <span class="mono-link">{{ profile.merchantName }}</span>
                <span class="cell-muted">{{ profile.subjectRef }}</span>
              </td>
              <td><span class="status-tag" :class="profile.riskLevel === 'high' ? 'status-tag--danger' : 'status-tag--neutral'">{{ profile.riskLevel }}</span></td>
              <td>{{ profile.riskScore }}</td>
              <td>
                <span class="trend-pill" :class="trendDelta(profile) > 0 ? 'trend-pill--up' : 'trend-pill--flat'">{{ trendLabel(profile) }}</span>
              </td>
              <td>{{ profile.recentEventCount }}</td>
              <td>{{ profile.highRiskFlag ? "Yes" : "No" }}</td>
              <td>{{ profile.updatedAt }}</td>
            </tr>
          </tbody>
        </table>
      </section>

      <section v-if="activeTab === 'profile' && selectedProfile" class="detail-panel profile-detail-panel">
        <div class="profile-overview">
          <div>
            <h2>{{ selectedProfile.merchantName }}</h2>
            <p>{{ selectedProfile.subjectRef }} · {{ selectedProfile.merchantType }}</p>
          </div>
          <span class="status-tag" :class="selectedProfile.riskLevel === 'high' ? 'status-tag--danger' : 'status-tag--neutral'">{{ selectedProfile.riskLevel }}</span>
        </div>

        <section class="summary-strip">
          <article class="summary-card summary-card--accent">
            <small>Risk score</small>
            <strong>{{ selectedProfile.riskScore }}</strong>
            <span>{{ selectedProfile.updatedAt }}</span>
          </article>
          <article class="summary-card">
            <small>Recent events</small>
            <strong>{{ selectedProfile.recentEventCount }}</strong>
            <span>latest aggregation window</span>
          </article>
          <article class="summary-card" :class="selectedProfile.highRiskFlag ? 'summary-card--danger' : 'summary-card--success'">
            <small>High-risk entity</small>
            <strong>{{ selectedProfile.highRiskFlag ? "Yes" : "No" }}</strong>
            <span>{{ selectedProfile.riskLevel }}</span>
          </article>
        </section>

        <section class="profile-timeline">
          <h3>Event Timeline</h3>
          <div v-if="!profileEvents.length" class="timeline-item">
            <strong>Risk profile updated</strong>
            <span>{{ selectedProfile.updatedAt }}</span>
            <p>{{ selectedProfile.recentEventCount }} recent events are included in the current profile aggregate.</p>
          </div>
          <template v-else>
            <div v-for="event in profileEvents" :key="`${event.timestamp}-${event.summary}`" class="timeline-item">
              <strong>{{ label(event.type || "profile_event") }}</strong>
              <span>{{ event.timestamp || selectedProfile.updatedAt }}</span>
              <p>{{ event.summary || event.linked_record_ref || event.linkedRecordRef || "Risk profile event recorded." }}</p>
            </div>
          </template>
        </section>

        <section class="trend-panel" aria-label="Risk score trend">
          <div class="trend-panel__header">
            <h3>Score Trend</h3>
            <span>{{ trendLabel(selectedProfile) }}</span>
          </div>
          <div v-if="scoreTrendPoints.length" class="trend-bars">
            <div v-for="point in scoreTrendPoints" :key="point.date" class="trend-bar">
              <span class="trend-bar__fill" :style="{ height: `${Math.max(8, point.score || 0)}%` }"></span>
              <small>{{ point.score }}</small>
            </div>
          </div>
          <div v-else class="state-block state-block--compact">No score trend available.</div>
        </section>

        <nav class="detail-tabs" aria-label="Risk profile detail tabs">
          <button class="detail-tab" :class="{ active: detailTab === 'ruleHits' }" type="button" @click="detailTab = 'ruleHits'">Rule Hits</button>
          <button class="detail-tab" :class="{ active: detailTab === 'dispositionHistory' }" type="button" @click="detailTab = 'dispositionHistory'">Disposition History</button>
        </nav>

        <section v-if="detailTab === 'ruleHits'" class="table-wrap">
          <table class="data-table data-table--detail">
            <thead>
              <tr>
                <th>Rule Name</th>
                <th>Hit Time</th>
                <th>Reason</th>
                <th>Result</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="!ruleHitRows.length">
                <td class="state-cell" colspan="4">No rule hits found for the selected profile.</td>
              </tr>
              <template v-else>
                <tr v-for="row in ruleHitRows" :key="`${row.ruleName}-${row.hitTime}`">
                  <td>{{ row.ruleName }}</td>
                  <td>{{ row.hitTime }}</td>
                  <td>{{ row.reason }}</td>
                  <td><span class="status-tag" :class="row.result === 'escalated' ? 'status-tag--danger' : 'status-tag--neutral'">{{ row.result }}</span></td>
                </tr>
              </template>
            </tbody>
          </table>
        </section>
        <section v-else class="table-wrap">
          <table class="data-table data-table--detail">
            <thead>
              <tr>
                <th>Disposition#</th>
                <th>Time</th>
                <th>Type</th>
                <th>Operator</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="!dispositionRows.length">
                <td class="state-cell" colspan="4">No disposition history found for the selected profile.</td>
              </tr>
              <template v-else>
                <tr v-for="row in dispositionRows" :key="row.dispositionId">
                  <td><span class="mono-link">{{ row.dispositionId }}</span></td>
                  <td>{{ row.time }}</td>
                  <td>{{ row.type }}</td>
                  <td>{{ row.operator }}</td>
                </tr>
              </template>
            </tbody>
          </table>
        </section>
      </section>

      <template v-if="activeTab === 'appetite'">
        <section class="summary-strip" v-if="currentConfig">
          <article class="summary-card summary-card--accent">
            <small>Appetite status</small>
            <strong>{{ label(currentConfig.configStatus) }}</strong>
            <span>{{ currentConfig.thresholdPreview }}</span>
          </article>
          <article class="summary-card">
            <small>Large amount</small>
            <strong>{{ currentConfig.largeAmountThreshold }}</strong>
            <span>{{ currentConfig.reassessmentCycle }}</span>
          </article>
          <article class="summary-card summary-card--warning">
            <small>Dual confirmation</small>
            <strong>{{ dualConfirmationRequired ? "Required" : "Clear" }}</strong>
            <span>{{ currentConfig.confirmedBy || "pending second manager" }}</span>
          </article>
        </section>

        <section v-if="currentConfig" class="detail-grid">
          <article class="detail-panel appetite-panel">
            <h2>Risk Score Thresholds</h2>
            <label>
              High risk
              <input v-model.number="appetiteDraft.highRiskThreshold" type="number" min="0" max="100" />
              <input v-model.number="appetiteDraft.highRiskThreshold" class="range-input" type="range" min="0" max="100" />
            </label>
            <label>
              Medium risk
              <input v-model.number="appetiteDraft.mediumRiskThreshold" type="number" min="0" max="100" />
              <input v-model.number="appetiteDraft.mediumRiskThreshold" class="range-input" type="range" min="0" max="100" />
            </label>
            <label>
              Auto escalation
              <input v-model="appetiteDraft.autoEscalationCondition" />
            </label>
          </article>
          <article class="detail-panel appetite-panel">
            <h2>Case Amount & Cycle</h2>
            <label>
              Large amount
              <input v-model.number="appetiteDraft.largeAmountThreshold" type="number" min="0" step="1000" />
            </label>
            <label>
              Re-evaluation
              <input v-model="appetiteDraft.reassessmentCycle" />
            </label>
            <div class="config-param-row">
              <span class="param-label">Version</span>
              <span class="param-val">v{{ currentConfig.versionNumber }}</span>
            </div>
          </article>
        </section>

        <section v-if="currentConfig" class="detail-panel current-version-panel">
          <h2>Current Active Version</h2>
          <div class="config-param-row"><span class="param-label">High Risk Threshold</span><span class="param-val">{{ currentConfig.highRiskThreshold }}</span></div>
          <div class="config-param-row"><span class="param-label">Medium Risk Threshold</span><span class="param-val">{{ currentConfig.mediumRiskThreshold }}</span></div>
          <div class="config-param-row"><span class="param-label">Large Case Amount</span><span class="param-val">{{ currentConfig.largeAmountThreshold }}</span></div>
          <div class="config-param-row"><span class="param-label">Auto-Escalation</span><span class="param-val">{{ currentConfig.autoEscalationCondition }}</span></div>
          <div class="config-param-row"><span class="param-label">Re-evaluation Cycle</span><span class="param-val">{{ currentConfig.reassessmentCycle }}</span></div>
          <p>Submitted by {{ currentConfig.submittedBy }} at {{ currentConfig.submittedAt }}</p>
        </section>

        <section class="action-row" v-if="currentConfig">
          <button class="btn btn-secondary" type="button" :disabled="submitting" @click="submit(appetiteSubmitPayload)">Submit Change</button>
          <button class="btn btn-primary" type="button" :disabled="submitting || !dualConfirmationRequired" @click="confirm(currentConfig.appetiteConfigId, { confirmationNote: 'Second manager confirmed appetite diff.' })">
            Confirm
          </button>
        </section>
      </template>
    </div>
  </AdminShellLayout>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import AdminShellLayout from "@/layouts/AdminShellLayout.vue";
import { useRiskProfileAppetite } from "@/features/risk/useRiskProfileAppetite";
import type { RiskAppetiteSubmitRequest } from "@/features/risk/strategyGovernanceTypes";

const activeTab = ref<"profile" | "appetite">("profile");
const selectedProfileId = ref<string | null>(null);
const detailTab = ref<"ruleHits" | "dispositionHistory">("ruleHits");
const { filters, loading, submitting, errorMessage, profiles, currentConfig, dualConfirmationRequired, load, submit, confirm, updateFilter } = useRiskProfileAppetite();
const selectedProfile = computed(() => {
  if (!selectedProfileId.value) {
    return null;
  }
  return profiles.value.find((profile) => profile.profileId === selectedProfileId.value) ?? null;
});
const profileEvents = computed(() => selectedProfile.value?.eventTimeline ?? []);
const highRiskFilterValue = computed(() => filters.highRiskFlag == null ? "" : String(filters.highRiskFlag));
const scoreTrendPoints = computed(() => selectedProfile.value?.scoreTrend ?? []);
const ruleHitRows = computed(() => (selectedProfile.value?.ruleHits ?? []).map((hit) => {
  const hitCount = hit.hit_count ?? hit.hitCount;
  return {
    ruleName: hit.rule_name || hit.ruleName || hit.rule_id || hit.ruleId || "Risk rule",
    hitTime: hit.hit_time || hit.hitTime || selectedProfile.value?.updatedAt || "-",
    reason: hit.reason || hit.summary || (hitCount == null ? "Rule condition matched" : `${hitCount} hits in profile window`),
    result: hit.result || hit.decision || selectedProfile.value?.riskLevel || "recorded"
  };
}));
const dispositionRows = computed(() => (selectedProfile.value?.dispositionHistory ?? []).map((entry) => ({
  dispositionId: entry.disposition_id || entry.dispositionId || entry.case_id || entry.caseId || "disposition",
  time: entry.time || entry.timestamp || selectedProfile.value?.updatedAt || "-",
  type: entry.type || entry.decision || "risk disposition",
  operator: entry.operator || entry.actor || "risk_system"
})));
const appetiteDraft = ref<RiskAppetiteSubmitRequest>({
  highRiskThreshold: 90,
  mediumRiskThreshold: 65,
  autoEscalationCondition: "risk_score >= 95",
  largeAmountThreshold: 75000,
  reassessmentCycle: "14d",
  changeDiff: "Risk appetite thresholds updated from configuration panel."
});
const appetiteSubmitPayload = computed<RiskAppetiteSubmitRequest>(() => ({
  ...appetiteDraft.value,
  changeDiff: appetiteDiff.value
}));
const appetiteDiff = computed(() => {
  const config = currentConfig.value;
  if (!config) {
    return appetiteDraft.value.changeDiff;
  }
  return [
    `High ${config.highRiskThreshold} -> ${appetiteDraft.value.highRiskThreshold}`,
    `Medium ${config.mediumRiskThreshold} -> ${appetiteDraft.value.mediumRiskThreshold}`,
    `Large amount ${config.largeAmountThreshold} -> ${appetiteDraft.value.largeAmountThreshold}`,
    `Cycle ${config.reassessmentCycle} -> ${appetiteDraft.value.reassessmentCycle}`
  ].join("; ");
});

watch(
  currentConfig,
  (config) => {
    if (!config) {
      return;
    }
    appetiteDraft.value = {
      highRiskThreshold: config.highRiskThreshold,
      mediumRiskThreshold: config.mediumRiskThreshold,
      autoEscalationCondition: config.autoEscalationCondition,
      largeAmountThreshold: config.largeAmountThreshold,
      reassessmentCycle: config.reassessmentCycle,
      changeDiff: config.changeDiff
    };
  },
  { immediate: true },
);

function selectProfile(profileId: string): void {
  selectedProfileId.value = profileId;
}

function highRiskFilter(value: string): boolean | undefined {
  if (value === "true") {
    return true;
  }
  if (value === "false") {
    return false;
  }
  return undefined;
}

function trendDelta(profile: { riskScore: number; scoreTrend?: { score?: number }[] }): number {
  const points = profile.scoreTrend ?? [];
  const first = points[0]?.score;
  const last = points[points.length - 1]?.score ?? profile.riskScore;
  return first == null ? 0 : last - first;
}

function trendLabel(profile: { riskScore: number; scoreTrend?: { score?: number }[] }): string {
  const delta = trendDelta(profile);
  if (delta > 0) {
    return `+${delta}`;
  }
  if (delta < 0) {
    return `${delta}`;
  }
  return "stable";
}

function label(value: string): string {
  return value.replaceAll("_", " ");
}
</script>

<style scoped>
.action-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.profile-detail-panel {
  display: grid;
  gap: 16px;
  padding: 16px;
}

.profile-overview {
  align-items: start;
  display: flex;
  gap: 12px;
  justify-content: space-between;
}

.profile-overview h2 {
  color: var(--ink-950);
  font-size: 18px;
}

.profile-overview p {
  color: var(--ink-500);
  font-size: 12px;
  margin-top: 4px;
}

.profile-timeline {
  border: 1px solid var(--ink-200);
  border-radius: 8px;
  display: grid;
  gap: 12px;
  padding: 14px;
}

.profile-timeline h3 {
  color: var(--ink-950);
  font-size: 14px;
}

.trend-pill {
  border-radius: 999px;
  display: inline-flex;
  font-size: 12px;
  font-weight: 650;
  min-width: 48px;
  padding: 3px 8px;
}

.trend-pill--up {
  background: var(--danger-50);
  color: var(--danger-700);
}

.trend-pill--flat {
  background: var(--ink-100);
  color: var(--ink-600);
}

.trend-panel {
  border: 1px solid var(--ink-200);
  border-radius: 8px;
  display: grid;
  gap: 12px;
  padding: 14px;
}

.trend-panel__header {
  align-items: center;
  display: flex;
  justify-content: space-between;
}

.trend-panel__header h3 {
  color: var(--ink-950);
  font-size: 14px;
}

.trend-panel__header span {
  color: var(--ink-500);
  font-size: 12px;
  font-weight: 650;
}

.trend-bars {
  align-items: end;
  display: grid;
  gap: 8px;
  grid-auto-columns: minmax(28px, 1fr);
  grid-auto-flow: column;
  min-height: 112px;
}

.trend-bar {
  align-items: center;
  display: grid;
  gap: 6px;
  justify-items: center;
}

.trend-bar__fill {
  background: var(--accent-500);
  border-radius: 4px 4px 2px 2px;
  display: block;
  min-height: 8px;
  width: 100%;
}

.trend-bar small {
  color: var(--ink-500);
  font-size: 11px;
}

.timeline-item {
  border-left: 2px solid var(--accent-500);
  display: grid;
  gap: 4px;
  padding-left: 12px;
}

.timeline-item span,
.timeline-item p {
  color: var(--ink-500);
  font-size: 12px;
}

.detail-tabs {
  align-items: end;
  border-bottom: 1px solid var(--ink-200);
  display: flex;
  gap: 4px;
}

.detail-tab {
  background: transparent;
  border: 0;
  border-bottom: 2px solid transparent;
  color: var(--ink-500);
  cursor: pointer;
  font-size: 13px;
  font-weight: 650;
  min-height: 36px;
  padding: 0 12px;
}

.detail-tab.active {
  border-bottom-color: var(--accent-600);
  color: var(--accent-700);
}

.data-table--detail {
  min-width: 560px;
}

.state-cell {
  color: var(--ink-500);
  padding: 28px 24px !important;
  text-align: center !important;
}

.state-block--compact {
  padding: 18px;
}

.appetite-panel {
  display: grid;
  gap: 12px;
  padding: 16px;
}

.appetite-panel label {
  color: var(--ink-600);
  display: grid;
  font-size: 12px;
  font-weight: 650;
  gap: 6px;
}

.appetite-panel input {
  border: 1px solid var(--ink-200);
  border-radius: 6px;
  color: var(--ink-800);
  font: inherit;
  min-height: 34px;
  padding: 0 10px;
}

.appetite-panel input:focus {
  border-color: var(--accent-600);
  box-shadow: 0 0 0 3px var(--accent-100);
  outline: none;
}

.range-input {
  accent-color: var(--accent-600);
  min-height: auto !important;
  padding: 0 !important;
}

.current-version-panel {
  display: grid;
  gap: 10px;
  padding: 16px;
}

.current-version-panel h2 {
  color: var(--ink-950);
  font-size: 16px;
}

.current-version-panel p {
  color: var(--ink-500);
  font-size: 12px;
}
</style>
