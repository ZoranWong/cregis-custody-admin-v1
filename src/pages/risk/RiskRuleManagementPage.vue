<template>
  <AdminShellLayout>
    <div class="workbench-page strategy-page">
      <header class="page-header">
        <div class="page-header__main">
          <h1 class="page-title">Rule Governance</h1>
          <p class="page-subtitle">Create, test, submit, and review risk rules in one governance workspace.</p>
        </div>
        <div class="header-actions">
          <button class="btn btn-primary" type="button" @click="load">Refresh</button>
        </div>
      </header>

      <nav class="page-tabs" aria-label="Rule Governance workspace">
        <button class="page-tab" :class="{ active: activeWorkspace === 'library' }" type="button" @click="activeWorkspace = 'library'">
          Rule Library
          <span class="tab-count">{{ rules.length }}</span>
        </button>
        <button class="page-tab" :class="{ active: activeWorkspace === 'review' }" type="button" @click="activeWorkspace = 'review'">
          Review Tickets
          <span class="tab-count">{{ reviews.length }}</span>
        </button>
      </nav>

      <section class="governance-note">
        <strong>Separation of duties:</strong>
        <span>Risk Strategists create and test rules in Rule Library. Risk Managers review submitted rule tickets in Review Tickets and coordinate Compliance final review when required.</span>
      </section>

      <section v-if="activeWorkspace === 'library'" class="filter-bar filter-bar--queue" aria-label="Strategy rule filters">
        <label>
          <span>Status</span>
          <select :value="filters.status || ''" @change="updateFilter({ status: (($event.target as HTMLSelectElement).value || undefined) as any })">
            <option value="">All Statuses</option>
            <option value="draft">Draft</option>
            <option value="testing">Testing</option>
            <option value="pending_review">Pending review</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="archived">Archived</option>
          </select>
        </label>
        <label>
          <span>Rule type</span>
          <select :value="filters.ruleType || ''" @change="updateFilter({ ruleType: ($event.target as HTMLSelectElement).value || undefined })">
            <option value="">All Types</option>
            <option value="kyt_screening">KYT screening</option>
            <option value="transaction_behavior">Transaction behavior</option>
            <option value="merchant_risk">Merchant risk</option>
          </select>
        </label>
        <label class="queue-search">
          <span>Keyword</span>
          <input :value="filters.keyword || ''" placeholder="Search rule name or scope..." @change="updateFilter({ keyword: ($event.target as HTMLInputElement).value })" />
        </label>
      </section>

      <section v-if="activeWorkspace === 'library'" class="strategy-grid strategy-grid--single">
        <div class="table-wrap">
          <div v-if="loading" class="state-block">Loading strategy rules...</div>
          <div v-else-if="errorMessage" class="state-block risk-state--error">
            <strong>Unable to load strategy rules.</strong>
            <span>{{ errorMessage }}</span>
          </div>
          <div v-else-if="!rules.length" class="state-block">No strategy rules match the current filters.</div>
          <table v-else class="data-table data-table--interactive">
            <thead>
              <tr>
                <th>Rule#</th>
                <th>Rule Name</th>
                <th>Type</th>
                <th>Status</th>
                <th>Scope</th>
                <th>Version</th>
                <th>Risk</th>
                <th>Updated</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="rule in rules" :key="rule.ruleId" :class="{ selected: selectedRule?.ruleId === rule.ruleId }" @click="openRuleDrawer(rule.ruleId)">
                <td>
                  <span class="mono-link">{{ rule.ruleId }}</span>
                </td>
                <td><strong class="cell-title">{{ rule.ruleName }}</strong></td>
                <td>{{ label(rule.ruleType) }}</td>
                <td><span class="status-tag" :class="statusTone(rule.status)">{{ label(rule.status) }}</span></td>
                <td>{{ rule.scopeSummary }}</td>
                <td>{{ rule.currentVersionRef }}</td>
                <td>{{ label(rule.riskMappingLevel) }}</td>
                <td>{{ rule.updatedBy }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section v-if="activeWorkspace === 'review'" class="filter-bar filter-bar--queue" aria-label="Strategy review filters">
        <label>
          <span>Status</span>
          <select :value="reviewFilters.reviewStatus || ''" @change="updateReviewFilter({ reviewStatus: ($event.target as HTMLSelectElement).value || undefined })">
            <option value="">All Statuses</option>
            <option value="pending_review">Pending review</option>
            <option value="approved_by_manager">Approved</option>
            <option value="rejected_by_manager">Rejected</option>
            <option value="supplement_requested">Supplement requested</option>
          </select>
        </label>
        <label>
          <span>Priority</span>
          <select :value="reviewFilters.priority || ''" @change="updateReviewFilter({ priority: ($event.target as HTMLSelectElement).value || undefined })">
            <option value="">All Priorities</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
          </select>
        </label>
      </section>

      <section v-if="activeWorkspace === 'review'" class="table-wrap">
        <div v-if="reviewsLoading" class="state-block">Loading review tickets...</div>
        <div v-else-if="reviewErrorMessage" class="state-block risk-state--error">{{ reviewErrorMessage }}</div>
        <div v-else-if="!reviews.length" class="state-block">All reviews completed.</div>
        <table v-else class="data-table data-table--interactive">
          <thead>
            <tr>
              <th>Ticket ID</th>
              <th>Change#</th>
              <th>Rule</th>
              <th>Change Type</th>
              <th>Submitted By</th>
              <th>Priority</th>
              <th>Status</th>
              <th>Compliance</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="review in reviews" :key="review.reviewId" :class="{ selected: selectedReview?.reviewId === review.reviewId }" @click="selectedReview = review">
              <td><span class="mono-link">{{ review.reviewId }}</span></td>
              <td>{{ review.versionId }}</td>
              <td>{{ review.ruleId }}</td>
              <td>{{ label(review.changeType) }}</td>
              <td>{{ review.submittedBy }}</td>
              <td><span class="urgency-tag" :class="`urgency-tag--${review.priority}`">{{ label(review.priority) }}</span></td>
              <td><span class="status-tag" :class="reviewStatusTone(review.reviewStatus)">{{ label(review.reviewStatus) }}</span></td>
              <td>
                <span>{{ review.complianceTracker?.complianceStatus || "not submitted" }}</span>
                <span class="cell-muted">{{ review.complianceTracker?.pollingIndicator || "" }}</span>
              </td>
            </tr>
          </tbody>
        </table>
        <footer class="pagination">
          Page {{ reviewPagination.page }} / {{ reviewPagination.totalPages || 1 }} · {{ reviewPagination.totalCount }} tickets
        </footer>
      </section>

      <div v-if="ruleDrawerOpen && detail" class="drawer-backdrop" @click.self="closeRuleDrawer">
        <aside class="governance-drawer" aria-label="Rule detail">
          <header class="drawer-header">
            <div>
              <h2>{{ detail.rule.ruleName }}</h2>
              <p>{{ detail.rule.ruleId }} · {{ detail.rule.updatedAt }}</p>
            </div>
            <span class="status-tag" :class="statusTone(detail.rule.status)">{{ label(detail.rule.status) }}</span>
            <button class="drawer-close" type="button" aria-label="Close rule detail" @click="closeRuleDrawer">x</button>
          </header>

          <div class="drawer-body">
            <section class="drawer-section">
              <h3>Rule Definition</h3>
              <dl class="definition-grid">
                <div>
                  <dt>Type</dt>
                  <dd>{{ label(detail.rule.ruleType) }}</dd>
                </div>
                <div>
                  <dt>Risk Map</dt>
                  <dd>{{ label(detail.rule.riskMappingLevel) }}</dd>
                </div>
                <div>
                  <dt>Scope</dt>
                  <dd>{{ detail.rule.scopeSummary }}</dd>
                </div>
                <div>
                  <dt>Version</dt>
                  <dd>v{{ detail.currentVersion.versionNumber }} · {{ label(detail.currentVersion.versionStatus) }}</dd>
                </div>
              </dl>
            </section>

            <section class="drawer-section">
              <h3>Condition Builder</h3>
              <div class="condition-list">
                <div v-for="condition in detailConditions" :key="condition.conditionId || condition.conditionPreview" class="condition-row">
                  <span>{{ condition.conditionPreview || `${condition.field} ${condition.operator} ${condition.value}` }}</span>
                  <small>{{ condition.logicToNext || "END" }}</small>
                </div>
              </div>
            </section>

            <section class="drawer-section">
              <h3>Thresholds</h3>
              <div class="threshold-grid">
                <div>
                  <strong>{{ detail.currentVersion.thresholds?.amount ?? 0 }}</strong>
                  <span>Amount</span>
                </div>
                <div>
                  <strong>{{ detail.currentVersion.thresholds?.frequency ?? 0 }}</strong>
                  <span>Frequency</span>
                </div>
                <div>
                  <strong>{{ detail.currentVersion.thresholds?.score ?? 0 }}</strong>
                  <span>Score</span>
                </div>
              </div>
            </section>

            <section class="drawer-section">
              <h3>Version History</h3>
              <div class="stacked-row" v-for="version in detailVersionHistory" :key="version.versionId">
                <strong>v{{ version.versionNumber }} · {{ label(version.versionStatus) }}</strong>
                <span>{{ version.createdAt }} · {{ version.createdBy }}</span>
                <p>{{ version.changeSummary }}</p>
              </div>
              <div v-if="!detailVersionHistory.length" class="state-block">No prior versions.</div>
            </section>

            <section class="drawer-section">
              <h3>Test Console</h3>
              <dl class="info-list">
                <div>
                  <dt>Status</dt>
                  <dd>{{ detail.testSummary?.testStatus || "not run" }}</dd>
                </div>
                <div>
                  <dt>Result</dt>
                  <dd>{{ detail.testSummary?.hitReason || "Run a test to see results." }}</dd>
                </div>
              </dl>
            </section>
          </div>

          <footer class="drawer-footer">
            <button class="btn btn-secondary" type="button" :disabled="saving || !detail.rule.editable" @click="saveDraft(defaultDraft())">
              Save Draft
            </button>
            <button class="btn btn-primary" type="button" :disabled="testing || !detail.rule.editable" @click="runTest(defaultTest())">
              Run Test
            </button>
            <button v-if="detail.rule.canSubmitReview" class="btn btn-ghost" type="button" @click="openReviewWorkspace">
              Submit Review Ready
            </button>
          </footer>
        </aside>
      </div>

      <div v-if="selectedReview" class="drawer-backdrop" @click.self="selectedReview = null">
        <aside class="governance-drawer governance-drawer--review" aria-label="Review ticket detail">
          <header class="drawer-header">
            <div>
              <h2>Review Ticket</h2>
              <p>{{ selectedReview.reviewId }} · RISK_RULE_REVIEW</p>
            </div>
            <span class="status-tag" :class="reviewStatusTone(selectedReview.reviewStatus)">{{ label(selectedReview.reviewStatus) }}</span>
            <button class="drawer-close" type="button" aria-label="Close review ticket" @click="selectedReview = null">x</button>
          </header>

          <div class="drawer-body">
            <section class="drawer-section">
              <h3>Ticket Shell</h3>
              <dl class="definition-grid">
                <div>
                  <dt>Ticket ID</dt>
                  <dd>{{ selectedReview.reviewId }}</dd>
                </div>
                <div>
                  <dt>Queue</dt>
                  <dd>Risk Rule Governance</dd>
                </div>
                <div>
                  <dt>Assignee</dt>
                  <dd>Risk Manager</dd>
                </div>
                <div>
                  <dt>Source</dt>
                  <dd>Rule Library submission</dd>
                </div>
              </dl>
            </section>

            <section class="drawer-section">
              <h3>Risk Rule Extension</h3>
              <dl class="info-list">
                <div>
                  <dt>Rule</dt>
                  <dd>{{ selectedReview.ruleId }}</dd>
                </div>
                <div>
                  <dt>Version</dt>
                  <dd>{{ selectedReview.versionId }}</dd>
                </div>
                <div>
                  <dt>Change Type</dt>
                  <dd>{{ label(selectedReview.changeType) }}</dd>
                </div>
                <div>
                  <dt>Submitted</dt>
                  <dd>{{ selectedReview.submittedAt }} · {{ selectedReview.submittedBy }}</dd>
                </div>
              </dl>
            </section>

            <section class="drawer-section" v-if="selectedReview.complianceTracker">
              <h3>Linked Compliance Center Ticket</h3>
              <div class="stacked-row">
                <strong>{{ selectedReview.complianceTracker.ml007ReviewRef }}</strong>
                <span>{{ selectedReview.complianceTracker.complianceStatus }} · {{ selectedReview.complianceTracker.pollingIndicator }}</span>
                <p>{{ selectedReview.complianceTracker.submissionPayloadSummary }}</p>
              </div>
            </section>
          </div>

          <footer class="drawer-footer">
            <button class="btn btn-secondary" type="button" :disabled="submittingReview || selectedReview.reviewStatus !== 'pending_review'" @click="approve(selectedReview.reviewId)">
              Approve
            </button>
            <button class="btn btn-secondary" type="button" :disabled="submittingReview || selectedReview.reviewStatus !== 'pending_review'" @click="requestSupplement(selectedReview.reviewId)">
              Request Supplement
            </button>
            <button class="btn btn-secondary" type="button" :disabled="submittingReview || !selectedReview.requiresComplianceSubmission" @click="submitCompliance(selectedReview.reviewId, compliancePayload(selectedReview))">
              Submit Compliance
            </button>
            <button class="btn btn-primary" type="button" :disabled="submittingReview || !selectedReview.goLivePlan?.confirmButtonEnabled" @click="confirmGoLive(selectedReview.goLivePlan!.goLiveId, goLivePayload())">
              Go Live
            </button>
          </footer>
        </aside>
      </div>
    </div>
  </AdminShellLayout>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useRoute } from "vue-router";
import AdminShellLayout from "@/layouts/AdminShellLayout.vue";
import { useRiskStrategyRules } from "@/features/risk/useRiskStrategyRules";
import { useRiskStrategyReview } from "@/features/risk/useRiskStrategyReview";
import type { RiskStrategyDraftUpsertRequest, RiskStrategyRuleTestRequest } from "@/features/risk/strategyTypes";
import type { ComplianceSubmissionRequest, GoLiveConfirmRequest, RiskStrategyReview } from "@/features/risk/strategyGovernanceTypes";

const { filters, loading, saving, testing, errorMessage, detail, rules, selectedRule, load, openRule, saveDraft, runTest, updateFilter } = useRiskStrategyRules();
const {
  filters: reviewFilters,
  loading: reviewsLoading,
  submitting: submittingReview,
  errorMessage: reviewErrorMessage,
  reviews,
  pagination: reviewPagination,
  decide,
  submitCompliance,
  confirmGoLive,
  updateFilter: updateReviewFilter
} = useRiskStrategyReview();
const route = useRoute();
const activeWorkspace = ref(route.name === "risk-strategy-reviews" ? "review" : "library");
const ruleDrawerOpen = ref(false);
const selectedReview = ref<RiskStrategyReview | null>(null);
const detailConditions = computed(() => detail.value?.conditions ?? []);
const detailVersionHistory = computed(() => detail.value?.versionHistory ?? []);

async function openRuleDrawer(ruleId: string): Promise<void> {
  await openRule(ruleId);
  ruleDrawerOpen.value = true;
}

function closeRuleDrawer(): void {
  ruleDrawerOpen.value = false;
}

function openReviewWorkspace(): void {
  activeWorkspace.value = "review";
  closeRuleDrawer();
}

function approve(reviewId: string): void {
  void decide(reviewId, { reviewAction: "approve", reviewNote: "Approved for compliance final review." });
}

function requestSupplement(reviewId: string): void {
  void decide(reviewId, { reviewAction: "request_supplement", reviewNote: "Please supplement test evidence before approval." });
}

function compliancePayload(review: RiskStrategyReview): ComplianceSubmissionRequest {
  return {
    submissionPayloadSummary: `Submit ${review.versionId} for ML-007 compliance final review.`,
    ruleVersionRef: review.versionId,
    evidenceRefs: [review.ruleId, review.reviewId]
  };
}

function goLivePayload(): GoLiveConfirmRequest {
  return {
    timing: "immediate",
    scopeConfirmation: "Scope matches approved rule version."
  };
}

function label(value: string | undefined): string {
  return (value || "").replaceAll("_", " ");
}

function statusTone(status: string | undefined): string {
  if (status === "active" || status === "testing") {
    return "status-tag--success";
  }
  if (status === "pending_review" || status === "approved_by_manager") {
    return "status-tag--warning";
  }
  return "status-tag--neutral";
}

function reviewStatusTone(status: string | undefined): string {
  if (status === "approved_by_manager") {
    return "status-tag--success";
  }
  if (status === "rejected_by_manager") {
    return "status-tag--danger";
  }
  return "status-tag--warning";
}

function defaultDraft(): RiskStrategyDraftUpsertRequest {
  return {
    ruleName: detail.value?.rule.ruleName || "High amount KYT screening",
    ruleType: detail.value?.rule.ruleType || "transaction_behavior",
    scope: detail.value?.rule.scopeSummary || "merchant_types: all; jurisdictions: HK",
    conditions: [
      { field: "amount", operator: "gte", value: "15000", logicToNext: "AND" },
      { field: "currency", operator: "eq", value: "USDT", logicToNext: null }
    ],
    thresholds: { amount: 15000, frequency: 5, score: 85 },
    riskMappingLevel: detail.value?.rule.riskMappingLevel || "high",
    changeSummary: "Adjusted amount threshold from Strategy Workbench"
  };
}

function defaultTest(): RiskStrategyRuleTestRequest {
  return {
    inputSnapshot: {
      merchantType: "enterprise",
      amount: 18000,
      transactionType: "withdrawal",
      currency: "USDT",
      jurisdiction: "HK",
      transactionFrequency: 6,
      score: 91
    }
  };
}
</script>

<style scoped>
.strategy-grid {
  display: grid;
  gap: 16px;
  grid-template-columns: minmax(0, 1.4fr) minmax(320px, 0.8fr);
}

.strategy-grid--single {
  grid-template-columns: 1fr;
}

.selected {
  background: var(--accent-50);
}

.panel-header,
.action-row,
.condition-row {
  align-items: center;
  display: flex;
  gap: 10px;
  justify-content: space-between;
}

.detail-panel,
.condition-list {
  display: grid;
  gap: 14px;
}

.condition-row {
  border: 1px solid var(--ink-200);
  border-radius: 8px;
  padding: 10px 12px;
}

.drawer-backdrop {
  background: rgba(15, 23, 42, 0.24);
  inset: 0;
  position: fixed;
  z-index: 900;
}

.governance-drawer {
  background: #fff;
  border-left: 1px solid var(--ink-200);
  box-shadow: -20px 0 60px rgba(15, 23, 42, 0.18);
  display: grid;
  grid-template-rows: auto 1fr auto;
  height: 100vh;
  margin-left: auto;
  max-width: min(760px, calc(100vw - 32px));
  width: min(760px, calc(100vw - 32px));
}

.governance-drawer--review {
  max-width: min(760px, calc(100vw - 32px));
  width: min(760px, calc(100vw - 32px));
}

.drawer-header,
.drawer-footer {
  align-items: center;
  display: flex;
  gap: 10px;
  justify-content: space-between;
  padding: 16px 18px;
}

.drawer-header {
  border-bottom: 1px solid var(--ink-100);
}

.drawer-header h2 {
  color: var(--ink-950);
  font-size: 15px;
  font-weight: 600;
  line-height: 1.2;
}

.drawer-header p {
  color: var(--ink-500);
  font-family: var(--font-mono);
  font-size: 12px;
  margin-top: 4px;
}

.drawer-close {
  align-items: center;
  background: #fff;
  border: 1px solid var(--ink-200);
  border-radius: 7px;
  color: var(--ink-600);
  cursor: pointer;
  display: inline-flex;
  font-size: 18px;
  height: 34px;
  justify-content: center;
  line-height: 1;
  width: 34px;
}

.drawer-close:hover {
  background: var(--ink-50);
}

.drawer-body {
  display: grid;
  gap: 14px;
  overflow-y: auto;
  padding: 16px 18px;
}

.drawer-section {
  border: 1px solid var(--ink-200);
  border-radius: 8px;
  display: grid;
  gap: 12px;
  padding: 14px;
}

.drawer-section h3 {
  border-bottom: 1px solid var(--ink-100);
  color: var(--ink-950);
  font-size: 13px;
  padding-bottom: 7px;
}

.drawer-footer {
  border-top: 1px solid var(--ink-200);
  flex-wrap: wrap;
  justify-content: flex-end;
}

.threshold-grid {
  display: grid;
  gap: 10px;
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.threshold-grid div {
  background: var(--ink-50);
  border: 1px solid var(--ink-100);
  border-radius: 8px;
  display: grid;
  gap: 4px;
  padding: 12px;
}

.threshold-grid strong {
  color: var(--ink-950);
  font-size: 20px;
}

.threshold-grid span {
  color: var(--ink-500);
  font-size: 12px;
}

@media (max-width: 960px) {
  .strategy-grid {
    grid-template-columns: 1fr;
  }

  .governance-drawer,
  .governance-drawer--review {
    max-width: 100vw;
    width: 100vw;
  }
}
</style>
