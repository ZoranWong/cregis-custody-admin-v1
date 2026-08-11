<template>
  <AdminShellLayout>
    <div class="workbench-page travel-rule-page">
      <header class="page-header">
        <div class="page-header__main">
          <h1 class="page-title">{{ pageTitle }}</h1>
          <p class="page-subtitle">{{ pageDescription }}</p>
        </div>
        <div class="travel-rule-actions">
          <RouterLink class="btn btn-secondary" to="/compliance">Compliance Queue</RouterLink>
        </div>
      </header>

      <template v-if="mode === 'workbench'">
        <div class="tr-layout">
          <section class="tr-summary-grid">
            <article v-for="item in summary" :key="item.label" class="tr-summary-card" :class="item.tone">
              <div class="num">{{ item.value }}</div>
              <div class="label">{{ item.label }}</div>
            </article>
          </section>

          <section class="filter-bar filter-bar--queue" aria-label="Travel Rule filters">
              <select v-model="lifecycleFilter" aria-label="Lifecycle">
                <option value="">All lifecycle</option>
                <option value="PENDING_REVIEW">Pending review</option>
                <option value="EXCEPTION">Exception</option>
                <option value="EXCHANGING">Exchanging</option>
                <option value="CLEARED">Cleared</option>
                <option value="BLOCKED">Blocked</option>
              </select>
              <select v-model="priorityFilter" aria-label="Priority">
                <option value="">All priority</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
              <input v-model="query" type="text" placeholder="Search merchant, case, or tx hash" aria-label="Search Travel Rule cases" />
              <span class="filter-spacer"></span>
              <RouterLink class="btn btn-secondary" to="/compliance">Compliance Queue</RouterLink>
          </section>

          <section class="tr-split">
            <div class="table-wrap">
              <div class="table-scroll">
                <table class="data-table data-table--interactive tr-table">
                  <thead>
                    <tr>
                      <th>Case</th>
                      <th>Merchant</th>
                      <th>Amount</th>
                      <th>Counterparty VASP</th>
                      <th>Lifecycle</th>
                      <th>Decision</th>
                      <th>Updated</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-if="isLoading">
                      <td colspan="7"><div class="state-block">Loading Travel Rule cases...</div></td>
                    </tr>
                    <tr v-else-if="errorMessage">
                      <td colspan="7"><div class="state-block state-block--error">{{ errorMessage }}</div></td>
                    </tr>
                    <tr v-else-if="filteredCases.length === 0">
                      <td colspan="7"><div class="state-block">No Travel Rule cases match the current filters.</div></td>
                    </tr>
                    <tr
                      v-for="item in filteredCases"
                      :key="item.caseKey"
                      :class="{ selected: selectedCase?.caseKey === item.caseKey && caseDrawerOpen }"
                      @click="selectCase(item)"
                    >
                      <td><span class="mono">{{ item.caseKey }}</span><br><span class="pill" :class="priorityTone(item.priority)">{{ item.priority }}</span></td>
                      <td><span class="strong">{{ item.subjectName }}</span><br><span class="muted">{{ item.subjectRef }}</span></td>
                      <td><span class="strong">{{ item.amount }} {{ item.currency }}</span><br><span class="mono">{{ item.txHash }}</span></td>
                      <td>{{ item.counterpartyVasp }}<br><span class="pill module">Compliance source</span></td>
                      <td><span class="pill" :class="lifecyclePillTone(item.lifecycleStatus)"><span class="status-dot-mini"></span>{{ label(item.lifecycleStatus) }}</span></td>
                      <td><span class="pill" :class="decisionPillTone(item.decisionStatus)">{{ label(item.decisionStatus) }}</span></td>
                      <td><span class="muted">{{ item.updatedAt }}</span></td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </div>

        <div v-if="caseDrawerOpen" class="drawer-overlay open" @click.self="closeCaseDrawer"></div>
        <aside class="tr-drawer" :class="{ open: caseDrawerOpen }" aria-label="Travel Rule case detail" :aria-hidden="!caseDrawerOpen">
          <header class="tr-card-hd">
            <div>
              <h2>{{ selectedCase?.caseKey || "Case detail" }}</h2>
              <p>{{ selectedCase ? `${selectedCase.subjectName} · ${selectedCase.txHash}` : "Select a case to inspect details." }}</p>
            </div>
            <div class="action-row">
              <span v-if="selectedCase" class="pill" :class="lifecyclePillTone(selectedCase.lifecycleStatus)"><span class="status-dot-mini"></span>{{ label(selectedCase.lifecycleStatus) }}</span>
              <button class="drawer-close" type="button" aria-label="Close drawer" @click="closeCaseDrawer">x</button>
            </div>
          </header>
          <div class="tr-detail-body drawer-body">
            <div v-if="!selectedCase" class="state-block">Select a Travel Rule case to inspect the detail.</div>
            <template v-else>
              <div class="notice" :class="archiveNoticeTone">{{ archiveNoticeText }}</div>
              <section class="tr-section">
                <h3>Transaction Info</h3>
                <div class="tr-info-grid">
                  <div class="tr-info"><div class="label">Amount</div><div class="value">{{ selectedCase.amount }} {{ selectedCase.currency }}</div></div>
                  <div class="tr-info"><div class="label">Merchant</div><div class="value">{{ selectedCase.subjectName }}</div></div>
                  <div class="tr-info"><div class="label">Tx Hash</div><div class="value mono-value">{{ selectedCase.txHash }}</div></div>
                  <div class="tr-info"><div class="label">Jurisdiction</div><div class="value">{{ selectedCase.jurisdiction }}</div></div>
                </div>
              </section>
              <section class="tr-section">
                <h3>Threshold Trigger Snapshot</h3>
                <div class="tr-info-grid">
                  <div class="tr-info"><div class="label">Threshold</div><div class="value">{{ selectedCase.threshold }}</div></div>
                  <div class="tr-info"><div class="label">Exchange</div><div class="value">{{ label(selectedCase.exchangeStatus) }}</div></div>
                  <div class="tr-info"><div class="label">Verification</div><div class="value">{{ selectedCaseDetail?.verificationResult || "-" }}</div></div>
                  <div class="tr-info"><div class="label">Archive</div><div class="value">{{ label(selectedCaseDetail?.evidenceArchiveStatus || "-") }}</div></div>
                </div>
              </section>
              <section class="tr-section">
                <h3>VASP Facts</h3>
                <div class="tr-info-grid">
                  <div v-for="fact in selectedCaseFacts" :key="fact.label" class="tr-info">
                    <div class="label">{{ fact.label }}</div>
                    <div class="value">{{ fact.value }}</div>
                  </div>
                  <div v-if="!selectedCaseFacts.length" class="tr-info tr-info--wide"><div class="label">Facts</div><div class="value">No VASP fact records returned by the current API.</div></div>
                </div>
              </section>
              <section class="tr-section">
                <h3>Exchange Summary</h3>
                <div class="tr-info-grid">
                  <div class="tr-info"><div class="label">Exchange ID</div><div class="value">{{ selectedCaseExchangeSummary?.exchangeId || "-" }}</div></div>
                  <div class="tr-info"><div class="label">Exchange Status</div><div class="value">{{ label(selectedCaseExchangeSummary?.exchangeStatus || selectedCase.exchangeStatus) }}</div></div>
                  <div class="tr-info tr-info--wide"><div class="label">Exception Reason</div><div class="value">{{ selectedCaseExchangeSummary?.exceptionReason || "-" }}</div></div>
                </div>
              </section>
              <section class="tr-section">
                <h3>Review Action</h3>
                <label class="tr-field">
                  <span>Opinion</span>
                  <textarea v-model="reviewOpinion" placeholder="Record Travel Rule review opinion..."></textarea>
                </label>
                <div class="action-row">
                  <button class="btn btn-primary" type="button" :disabled="isSubmittingAction" @click="submitReview('CLEAR')">Clear</button>
                  <button class="btn btn-danger" type="button" :disabled="isSubmittingAction" @click="submitReview('BLOCK')">Block</button>
                  <button class="btn btn-secondary" type="button" :disabled="isSubmittingAction" @click="submitSupplement">Request Supplement</button>
                </div>
                <p v-if="actionMessage" class="inline-status">{{ actionMessage }}</p>
              </section>
              <section class="tr-section">
                <h3>History</h3>
                <ul class="timeline-list">
                  <li v-for="review in selectedCaseReviews" :key="review.reviewId">
                    {{ label(review.decisionStatus) }} - {{ review.opinion }}
                  </li>
                  <li v-for="request in selectedCaseSupplements" :key="request.requestId">
                    Supplement requested from {{ request.target }} - {{ request.deadline }}
                  </li>
                  <li v-if="!selectedCaseReviews.length && !selectedCaseSupplements.length">No manual review history yet.</li>
                </ul>
              </section>
            </template>
          </div>
        </aside>
      </template>

      <template v-else-if="mode === 'exchange'">
        <div class="drawer-layout">
          <section class="table-wrap">
            <div class="filter-bar filter-bar--queue tr-toolbar-block">
              <select v-model="directionFilter" aria-label="Direction">
                <option value="">All directions</option>
                <option value="OUTBOUND">Outbound</option>
                <option value="INBOUND">Inbound</option>
              </select>
              <select v-model="exchangeStatusFilter" aria-label="Exchange status">
                <option value="">All exchange status</option>
                <option value="SENDING">Sending</option>
                <option value="DELIVERED">Delivered</option>
                <option value="ACKNOWLEDGED">Acknowledged</option>
                <option value="EXCEPTION">Exception</option>
                <option value="TIMEOUT">Timeout</option>
              </select>
              <input v-model="vaspQuery" type="text" placeholder="Counterparty VASP" aria-label="Counterparty VASP" />
              <span class="filter-spacer"></span>
              <RouterLink class="btn btn-secondary" to="/compliance/travel-rule/workbench">Open Workbench</RouterLink>
            </div>
            <div class="table-scroll">
              <table class="data-table data-table--interactive tr-table">
                <thead>
                  <tr>
                    <th>Exchange</th>
                    <th>Case</th>
                    <th>Direction</th>
                    <th>Counterparty VASP</th>
                    <th>Exchange Status</th>
                    <th>Evidence</th>
                    <th>Retry</th>
                    <th>Initiated</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-if="isLoading">
                    <td colspan="8"><div class="state-block">Loading exchange ledger...</div></td>
                  </tr>
                  <tr v-else-if="errorMessage">
                    <td colspan="8"><div class="state-block state-block--error">{{ errorMessage }}</div></td>
                  </tr>
                  <tr v-else-if="exchanges.length === 0">
                    <td colspan="8"><div class="state-block">No exchange records are available.</div></td>
                  </tr>
                  <tr
                    v-for="exchange in exchanges"
                    :key="exchange.id"
                    :class="{ selected: selectedExchange?.id === exchange.id && exchangeDrawerOpen }"
                    @click="selectExchange(exchange)"
                  >
                    <td><span class="mono">{{ exchange.id }}</span></td>
                    <td>{{ exchange.caseRef }}</td>
                    <td><span class="pill ink">{{ exchange.direction }}</span></td>
                    <td><span class="strong">{{ exchange.vasp }}</span></td>
                    <td><span class="pill" :class="exchangePillTone(exchange.status)"><span class="status-dot-mini"></span>{{ label(exchange.status) }}</span></td>
                    <td><span class="pill" :class="evidencePillTone(exchange.evidence)">{{ label(exchange.evidence) }}</span></td>
                    <td>{{ exchange.retry }}</td>
                    <td><span class="muted">{{ exchange.initiatedAt || "-" }}</span></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <div v-if="exchangeDrawerOpen" class="drawer-overlay open" @click.self="closeExchangeDrawer"></div>
        <aside class="tr-drawer" :class="{ open: exchangeDrawerOpen }" aria-label="Travel Rule exchange detail" :aria-hidden="!exchangeDrawerOpen">
          <header class="tr-card-hd">
            <div>
              <h2>{{ selectedExchange?.id || "Exchange detail" }}</h2>
              <p>{{ selectedExchange ? `${selectedExchange.caseRef} · ${selectedExchange.vasp}` : "Select an exchange to inspect details." }}</p>
            </div>
            <div class="action-row">
              <span v-if="selectedExchange" class="pill" :class="exchangePillTone(selectedExchange.status)"><span class="status-dot-mini"></span>{{ label(selectedExchange.status) }}</span>
              <button class="drawer-close" type="button" aria-label="Close drawer" @click="closeExchangeDrawer">x</button>
            </div>
          </header>
          <div class="tab-strip">
            <button class="tab-btn" :class="{ active: exchangeDrawerTab === 'exchange' }" type="button" @click="exchangeDrawerTab = 'exchange'">Exchange Status</button>
            <button class="tab-btn" :class="{ active: exchangeDrawerTab === 'evidence' }" type="button" @click="exchangeDrawerTab = 'evidence'">Evidence Chain</button>
            <button class="tab-btn" :class="{ active: exchangeDrawerTab === 'report' }" type="button" @click="exchangeDrawerTab = 'report'">Report Basis</button>
          </div>
          <div class="tr-detail-body drawer-body">
            <div v-if="!selectedExchange" class="state-block">Select an exchange to inspect the receipt timeline.</div>
            <template v-else-if="exchangeDrawerTab === 'exchange'">
              <div class="notice" :class="canRetrySelectedExchange ? 'danger' : ''">
                {{ selectedExchange.exceptionReason || "Canonical exchange state is read from the exchange status record only." }}
              </div>
              <section class="tr-section">
                <h3>VASP Minimal Facts</h3>
                <div class="tr-info-grid">
                  <div v-for="fact in selectedExchangeFacts" :key="fact.label" class="tr-info">
                    <div class="label">{{ fact.label }}</div>
                    <div class="value">{{ fact.value }}</div>
                  </div>
                  <div v-if="!selectedExchangeFacts.length" class="tr-info tr-info--wide"><div class="label">Facts</div><div class="value">No VASP fact records returned by the current API.</div></div>
                </div>
              </section>
              <section class="tr-section">
                <h3>Status Timeline</h3>
                <ul class="timeline-list">
                  <li v-for="node in selectedExchangeTimeline" :key="node.status" :class="{ active: node.active }">
                    {{ node.label || label(node.status) }} - {{ node.occurredAt || "pending" }}
                  </li>
                </ul>
              </section>
              <section class="tr-section">
                <h3>Exchange Facts</h3>
                <div class="tr-info-grid">
                  <div class="tr-info"><div class="label">Initiated</div><div class="value">{{ selectedExchange.initiatedAt || "-" }}</div></div>
                  <div class="tr-info"><div class="label">Delivered</div><div class="value">{{ selectedExchange.deliveredAt || "-" }}</div></div>
                  <div class="tr-info"><div class="label">Acknowledged</div><div class="value">{{ selectedExchange.acknowledgedAt || "-" }}</div></div>
                  <div class="tr-info"><div class="label">Retry Count</div><div class="value">{{ selectedExchange.retry }}</div></div>
                </div>
              </section>
              <section class="tr-section">
                <h3>Exception Actions</h3>
                <label class="tr-field">
                  <span>Retry reason</span>
                  <textarea v-model="retryReason" placeholder="Retry request note"></textarea>
                </label>
                <div class="action-stack">
                  <button class="btn btn-primary" type="button" :disabled="!canRetrySelectedExchange || isSubmittingAction" @click="submitRetry">Create Retry Request</button>
                  <button class="btn btn-secondary" type="button" disabled>Request Supplement</button>
                  <button class="btn btn-secondary" type="button" disabled>Move to Workbench</button>
                </div>
                <p class="muted">No provider raw message editing or VASP directory maintenance is available here.</p>
                <p v-if="retryMessage" class="inline-status">{{ retryMessage }}</p>
              </section>
            </template>
            <template v-else-if="exchangeDrawerTab === 'evidence'">
              <div class="notice" :class="selectedExchange.evidence === 'missing' ? 'danger' : 'success'">
                {{ selectedExchange.evidence === "missing" ? "Evidence chain has missing node(s). Missing items are flagged, not backfilled." : "Evidence chain complete. Mandatory nodes are archived." }}
              </div>
              <ul class="timeline-list">
                <li v-for="node in selectedExchangeTimeline" :key="`evidence-${node.status}`" :class="{ active: node.active }">
                  {{ node.label || label(node.status) }} - {{ node.occurredAt || "pending" }}
                </li>
              </ul>
            </template>
            <template v-else>
              <div class="notice">Report basis is read-only in the current API surface. Export and regulatory submission remain unavailable here.</div>
              <div class="tr-info-grid">
                <div class="tr-info"><div class="label">Linked Case</div><div class="value">{{ selectedExchangeDetail?.linkedCaseRef || selectedExchange.caseRef }}</div></div>
                <div class="tr-info"><div class="label">Evidence Node</div><div class="value">{{ selectedExchangeDetail?.evidenceNodeRef || "-" }}</div></div>
                <div class="tr-info"><div class="label">Exchange Status</div><div class="value">{{ label(selectedExchange.status) }}</div></div>
                <div class="tr-info"><div class="label">Evidence</div><div class="value">{{ label(selectedExchange.evidence) }}</div></div>
              </div>
            </template>
          </div>
        </aside>
      </template>

      <template v-else>
        <div class="tr-stack">
          <section class="tr-card pad">
            <div v-if="isLoading" class="state-block">Loading Travel Rule configuration...</div>
            <div v-else-if="errorMessage" class="state-block state-block--error">{{ errorMessage }}</div>
            <div v-else class="tr-toolbar">
              <span class="tr-kicker">Current Version</span>
              <span class="mono">{{ configuration?.version || "-" }}</span>
              <span class="pill success">{{ label(configuration?.status || "ACTIVE") }}</span>
              <span class="muted">Updated {{ configuration?.updatedAt || "-" }} - Scope: {{ configuration?.scope || "-" }}</span>
              <span class="spacer"></span>
              <button class="btn btn-secondary" type="button" disabled>Edit Draft</button>
              <button class="btn btn-primary" type="button" disabled>Submit Approval</button>
            </div>
          </section>

          <section class="tr-card">
            <div class="tr-card-hd">
              <div>
                <h2>Trigger Conditions</h2>
                <p>Structured condition groups only. No free-form DSL or provider selection is available here.</p>
              </div>
              <span class="pill accent">{{ enabledConditionCount }} enabled groups</span>
            </div>
            <div class="tr-detail-body">
              <div class="condition-grid">
                <article v-for="condition in conditions" :key="condition.title" class="condition-card" :class="{ active: condition.enabled }">
                  <div class="condition-card__head">
                    <span class="strong">{{ condition.title }}</span>
                    <span class="pill" :class="condition.enabled ? 'success' : 'ink'">{{ condition.enabled ? "Enabled" : "Disabled" }}</span>
                  </div>
                  <div class="tr-info-grid">
                    <div class="tr-info"><div class="label">Threshold</div><div class="value">{{ condition.threshold }}</div></div>
                    <div class="tr-info"><div class="label">Scope</div><div class="value">{{ condition.scope }}</div></div>
                  </div>
                </article>
              </div>
            </div>
          </section>

          <section class="tr-card">
            <div class="tr-card-hd">
              <div>
                <h2>Validation Rules</h2>
                <p>Canonical requirements are visible as governed, read-only controls until edit APIs are available.</p>
              </div>
            </div>
            <div class="tr-detail-body">
              <div class="tr-info-grid">
                <label class="tr-field"><span>Originator Info Completeness</span><select disabled><option>required</option></select></label>
                <label class="tr-field"><span>Beneficiary Info Completeness</span><select disabled><option>required</option></select></label>
                <label class="tr-field"><span>VASP Entity Validity</span><select disabled><option>required</option></select></label>
                <label class="tr-field"><span>Exchange Timeliness</span><select disabled><option>required</option></select></label>
              </div>
            </div>
          </section>

          <div class="tr-two-col">
            <section class="tr-card">
              <div class="tr-card-hd">
                <div><h2>Simulation Test</h2><p>Simulation API is not exposed yet; inputs are disabled to avoid implying execution.</p></div>
                <button class="btn btn-primary" type="button" disabled>Run Simulation</button>
              </div>
              <div class="tr-detail-body">
                <div class="tr-info-grid">
                  <label class="tr-field"><span>Amount</span><input value="12500" disabled /></label>
                  <label class="tr-field"><span>Currency</span><select disabled><option>USDC</option></select></label>
                  <label class="tr-field"><span>Jurisdiction</span><select disabled><option>SG -&gt; HK</option></select></label>
                  <label class="tr-field"><span>VASP Minimal Facts</span><input value="Verified, governed facts" disabled /></label>
                </div>
                <div class="notice accent">Simulation not available in the current API surface.</div>
              </div>
            </section>

            <aside class="tr-card tr-sticky">
              <div class="tr-card-hd">
                <div><h2>Approval Guardrail</h2><p>Single-user direct activation is not permitted.</p></div>
              </div>
              <div class="tr-detail-body">
                <div class="notice warning">{{ configuration?.guardrail || "Configuration changes require supervisor approval before becoming active." }}</div>
                <div class="action-stack">
                  <button class="btn btn-secondary" type="button" disabled>Save Draft</button>
                  <button class="btn btn-primary" type="button" disabled>Submit Approval</button>
                  <button class="btn btn-secondary" type="button" disabled>Archive Draft</button>
                </div>
              </div>
            </aside>
          </div>

          <section class="tr-card">
            <div class="tr-card-hd">
              <div><h2>Version History & Diff</h2><p>Read-only historical versions are not returned by the current API.</p></div>
            </div>
            <div class="tr-detail-body">
              <div class="notice">No version history records returned by the current Travel Rule configuration endpoint.</div>
            </div>
          </section>
        </div>
      </template>
    </div>
  </AdminShellLayout>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { RouterLink, useRoute } from "vue-router";
import {
  fetchTravelRuleCaseDetail,
  fetchTravelRuleCases,
  fetchTravelRuleConfiguration,
  fetchTravelRuleExchangeDetail,
  fetchTravelRuleExchanges,
  submitTravelRuleRetryRequest,
  submitTravelRuleReview,
  submitTravelRuleSupplementRequest
} from "@/api/compliance";
import type {
  TravelRuleCase,
  TravelRuleCaseDetail,
  TravelRuleConfiguration,
  TravelRuleExchange,
  TravelRuleExchangeDetail,
  TravelRuleReviewRequest
} from "@/features/compliance/types";
import AdminShellLayout from "@/layouts/AdminShellLayout.vue";

type TravelRuleMode = "workbench" | "exchange" | "configuration";
type ExchangeDrawerTab = "exchange" | "evidence" | "report";

const route = useRoute();
const lifecycleFilter = ref("");
const priorityFilter = ref("");
const query = ref("");
const directionFilter = ref("");
const exchangeStatusFilter = ref("");
const vaspQuery = ref("");
const cases = ref<TravelRuleCase[]>([]);
const exchanges = ref<TravelRuleExchange[]>([]);
const configuration = ref<TravelRuleConfiguration | null>(null);
const selectedCase = ref<TravelRuleCase | null>(null);
const selectedCaseDetail = ref<TravelRuleCaseDetail | null>(null);
const selectedExchange = ref<TravelRuleExchange | null>(null);
const selectedExchangeDetail = ref<TravelRuleExchangeDetail | null>(null);
const caseDrawerOpen = ref(false);
const exchangeDrawerOpen = ref(false);
const exchangeDrawerTab = ref<ExchangeDrawerTab>("exchange");
const isLoading = ref(false);
const isSubmittingAction = ref(false);
const errorMessage = ref("");
const actionMessage = ref("");
const retryMessage = ref("");
const reviewOpinion = ref("");
const retryReason = ref("");

const mode = computed<TravelRuleMode>(() => {
  if (route.name === "travel-rule-exchange-status") return "exchange";
  if (route.name === "travel-rule-configuration") return "configuration";
  return "workbench";
});

const pageTitle = computed(() => {
  if (mode.value === "exchange") return "Travel Rule Exchange & Evidence";
  if (mode.value === "configuration") return "Travel Rule Configuration";
  return "Travel Rule Workbench";
});

const pageDescription = computed(() => {
  if (mode.value === "exchange") return "Monitor Travel Rule exchange delivery, evidence integrity, and inspection packages in one ledger.";
  if (mode.value === "configuration") return "Configure Travel Rule trigger conditions and validation rules with version approval. Active rules cannot bypass supervisor review.";
  return "Review Travel Rule exceptions, record compliance decisions, and trigger evidence archive status without transaction execution.";
});

const summary = computed(() => [
  { label: "Pending review", value: cases.value.filter((item) => item.lifecycleStatus === "PENDING_REVIEW").length, tone: "" },
  { label: "Exceptions", value: cases.value.filter((item) => item.lifecycleStatus === "EXCEPTION").length, tone: "danger" },
  { label: "Timed out", value: cases.value.filter((item) => item.exchangeStatus === "TIMEOUT").length, tone: "warning" },
  { label: "Need supplement", value: cases.value.filter((item) => item.decisionStatus === "NEED_SUPPLEMENT").length, tone: "" },
]);

const filteredCases = computed(() => cases.value.filter((item) => {
  const text = `${item.caseKey} ${item.subjectName} ${item.subjectRef} ${item.txHash}`.toLowerCase();
  return (!lifecycleFilter.value || item.lifecycleStatus === lifecycleFilter.value)
    && (!priorityFilter.value || item.priority === priorityFilter.value)
    && (!query.value || text.includes(query.value.toLowerCase()));
}));

const conditions = computed(() => configuration.value?.conditions || []);
const enabledConditionCount = computed(() => conditions.value.filter((condition) => condition.enabled).length);
const canRetrySelectedExchange = computed(() => selectedExchange.value?.status === "TIMEOUT" || selectedExchange.value?.status === "EXCEPTION");
const selectedCaseFacts = computed(() => selectedCaseDetail.value?.vaspFacts ?? []);
const selectedCaseReviews = computed(() => selectedCaseDetail.value?.reviewHistory ?? []);
const selectedCaseSupplements = computed(() => selectedCaseDetail.value?.supplementRequests ?? []);
const selectedCaseExchangeSummary = computed(() => selectedCaseDetail.value?.exchangeSummary ?? null);
const selectedExchangeFacts = computed(() => selectedExchangeDetail.value?.vaspFacts ?? []);
const selectedExchangeTimeline = computed(() => selectedExchangeDetail.value?.receiptTimeline ?? []);
const archiveNoticeTone = computed(() => {
  if (selectedCaseDetail.value?.evidenceArchiveStatus === "archived") return "success";
  if (selectedCaseDetail.value?.evidenceArchiveStatus === "archiving") return "accent";
  return "";
});
const archiveNoticeText = computed(() => {
  if (selectedCaseDetail.value?.evidenceArchiveStatus === "archived") {
    return "Evidence archive completed and linked to the immutable evidence chain.";
  }
  if (selectedCaseDetail.value?.evidenceArchiveStatus === "archiving") {
    return "Evidence archive is running. Decision is recorded; archive completion is still pending.";
  }
  return "Evidence archive will be triggered after clear or block decision.";
});

onMounted(() => {
  void loadModeData();
});

watch(mode, () => {
  closeCaseDrawer();
  closeExchangeDrawer();
  void loadModeData();
});

watch([lifecycleFilter, priorityFilter, query], () => {
  if (mode.value === "workbench") {
    closeCaseDrawer();
    void loadCases();
  }
});

watch([directionFilter, exchangeStatusFilter, vaspQuery], () => {
  if (mode.value === "exchange") {
    closeExchangeDrawer();
    void loadExchanges();
  }
});

async function loadModeData(): Promise<void> {
  if (mode.value === "exchange") {
    await loadExchanges();
    return;
  }
  if (mode.value === "configuration") {
    await loadConfiguration();
    return;
  }
  await loadCases();
}

async function loadCases(): Promise<void> {
  isLoading.value = true;
  errorMessage.value = "";
  try {
    const response = await fetchTravelRuleCases({
      lifecycleStatus: lifecycleFilter.value,
      priority: priorityFilter.value,
      query: query.value,
      page: 1,
      pageSize: 20
    });
    cases.value = response.items;
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : "Unable to load Travel Rule cases.";
  } finally {
    isLoading.value = false;
  }
}

async function loadExchanges(): Promise<void> {
  isLoading.value = true;
  errorMessage.value = "";
  try {
    const response = await fetchTravelRuleExchanges({
      direction: directionFilter.value,
      status: exchangeStatusFilter.value,
      vasp: vaspQuery.value,
      page: 1,
      pageSize: 20
    });
    exchanges.value = response.items;
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : "Unable to load exchange ledger.";
  } finally {
    isLoading.value = false;
  }
}

async function selectCase(item: TravelRuleCase): Promise<void> {
  selectedCase.value = item;
  selectedCaseDetail.value = null;
  actionMessage.value = "";
  caseDrawerOpen.value = true;
  try {
    selectedCaseDetail.value = await fetchTravelRuleCaseDetail(item.caseKey);
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : "Unable to load Travel Rule case detail.";
  }
}

async function selectExchange(item: TravelRuleExchange): Promise<void> {
  selectedExchange.value = item;
  selectedExchangeDetail.value = null;
  retryMessage.value = "";
  exchangeDrawerTab.value = "exchange";
  exchangeDrawerOpen.value = true;
  try {
    selectedExchangeDetail.value = await fetchTravelRuleExchangeDetail(item.id);
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : "Unable to load exchange detail.";
  }
}

function closeCaseDrawer(): void {
  caseDrawerOpen.value = false;
}

function closeExchangeDrawer(): void {
  exchangeDrawerOpen.value = false;
}

async function submitReview(decision: TravelRuleReviewRequest["decision"]): Promise<void> {
  if (!selectedCase.value) return;
  isSubmittingAction.value = true;
  actionMessage.value = "";
  try {
    const result = await submitTravelRuleReview(selectedCase.value.caseKey, {
      decision,
      opinion: reviewOpinion.value || `${label(decision)} reviewed from Travel Rule Workbench.`,
    });
    selectedCase.value = result.caseView;
    actionMessage.value = `${label(result.caseView.decisionStatus)} saved. No funds or chain execution was triggered.`;
    reviewOpinion.value = "";
    await loadCases();
  } catch (error) {
    actionMessage.value = error instanceof Error ? error.message : "Unable to submit Travel Rule review.";
  } finally {
    isSubmittingAction.value = false;
  }
}

async function submitSupplement(): Promise<void> {
  if (!selectedCase.value) return;
  isSubmittingAction.value = true;
  actionMessage.value = "";
  try {
    const result = await submitTravelRuleSupplementRequest(selectedCase.value.caseKey, {
      target: "counterparty_vasp",
      description: reviewOpinion.value || "Request counterparty VASP supplement materials.",
      deadline: "2026-05-08 18:00",
    });
    selectedCase.value = result.caseView;
    actionMessage.value = "Supplement request created and decision status set to NEED SUPPLEMENT.";
    reviewOpinion.value = "";
    await loadCases();
  } catch (error) {
    actionMessage.value = error instanceof Error ? error.message : "Unable to create supplement request.";
  } finally {
    isSubmittingAction.value = false;
  }
}

async function submitRetry(): Promise<void> {
  if (!selectedExchange.value) return;
  isSubmittingAction.value = true;
  retryMessage.value = "";
  try {
    const result = await submitTravelRuleRetryRequest(selectedExchange.value.id, {
      retryReason: retryReason.value || "Provider-neutral retry requested from Exchange Status.",
    });
    selectedExchange.value = result.exchange;
    retryReason.value = "";
    await loadExchanges();
    retryMessage.value = `${result.providerError.semanticCode}: ${result.providerError.message}`;
  } catch (error) {
    retryMessage.value = error instanceof Error ? error.message : "Unable to request retry.";
  } finally {
    isSubmittingAction.value = false;
  }
}

async function loadConfiguration(): Promise<void> {
  isLoading.value = true;
  errorMessage.value = "";
  try {
    configuration.value = await fetchTravelRuleConfiguration();
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : "Unable to load Travel Rule configuration.";
  } finally {
    isLoading.value = false;
  }
}

function label(value: string | undefined): string {
  return (value || "").replaceAll("_", " ");
}

function lifecyclePillTone(status: string): string {
  if (status === "CLEARED") return "success";
  if (status === "EXCEPTION" || status === "BLOCKED") return "danger";
  if (status === "EXCHANGING") return "accent";
  return "warning";
}

function decisionPillTone(status: string): string {
  if (status === "CLEARED") return "success";
  if (status === "BLOCKED") return "danger";
  if (status === "NEED_SUPPLEMENT") return "warning";
  return "pending";
}

function exchangePillTone(status: string): string {
  if (status === "ACKNOWLEDGED") return "success";
  if (status === "TIMEOUT" || status === "EXCEPTION") return "danger";
  if (status === "SENDING" || status === "DELIVERED") return "accent";
  return "ink";
}

function evidencePillTone(status: string): string {
  if (status === "complete") return "success";
  if (status === "missing") return "danger";
  return "accent";
}

function priorityTone(priority: string): string {
  if (priority === "High") return "danger";
  if (priority === "Medium") return "warning";
  return "ink";
}
</script>

<style scoped>
.travel-rule-page {
  max-width: none;
}

.travel-rule-actions {
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  justify-content: flex-end;
}

.tr-layout,
.tr-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.tr-split,
.drawer-layout {
  display: block;
}

.tr-two-col {
  align-items: start;
  display: grid;
  gap: 16px;
  grid-template-columns: minmax(0, 1fr) 340px;
}

.tr-card {
  background: var(--surface-0);
  border: 1px solid var(--ink-200);
  border-radius: 8px;
  box-shadow: var(--shadow-sm);
  overflow: hidden;
}

.tr-card.pad {
  padding: 16px;
}

.tr-card-hd {
  align-items: flex-start;
  border-bottom: 1px solid var(--ink-100);
  display: flex;
  gap: 12px;
  justify-content: space-between;
  padding: 14px 16px;
}

.tr-card-hd h2,
.tr-card-hd h3 {
  color: var(--ink-950);
  font-size: 14px;
  font-weight: 600;
}

.tr-card-hd p {
  color: var(--ink-500);
  font-size: 12px;
  line-height: 1.45;
  margin-top: 2px;
}

.tr-toolbar {
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.tr-toolbar-block {
  border-bottom: 1px solid var(--ink-100);
  padding: 12px 16px;
}

.tr-toolbar .spacer {
  flex: 1;
}

.filter-spacer {
  flex: 1;
}

.tr-toolbar select,
.tr-toolbar input,
.tr-field input,
.tr-field select,
.tr-field textarea {
  background: #fff;
  border: 1px solid var(--ink-200);
  border-radius: 7px;
  color: var(--ink-700);
  font: inherit;
  font-size: 13px;
  min-height: 38px;
  padding: 7px 12px;
}

.tr-toolbar input[type="text"] {
  min-width: 220px;
}

.tr-toolbar select:focus,
.tr-toolbar input:focus,
.tr-field input:focus,
.tr-field select:focus,
.tr-field textarea:focus {
  border-color: var(--accent-600);
  box-shadow: 0 0 0 3px var(--accent-100);
  outline: none;
}

.tr-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.tr-field span,
.tr-kicker {
  color: var(--ink-500);
  font-size: 11px;
  font-weight: 650;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.tr-field textarea {
  min-height: 82px;
  resize: vertical;
}

.tr-field input:disabled,
.tr-field select:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}

.tr-summary-grid {
  display: grid;
  gap: 10px;
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

.tr-summary-card {
  background: #fff;
  border: 1px solid var(--ink-200);
  border-radius: 8px;
  padding: 12px 14px;
}

.tr-summary-card .num {
  color: var(--ink-950);
  font-size: 22px;
  font-weight: 700;
  line-height: 1.1;
}

.tr-summary-card .label {
  color: var(--ink-500);
  font-size: 12px;
  margin-top: 4px;
}

.tr-summary-card.warning {
  background: var(--warning-50);
  border-color: rgba(245, 158, 11, 0.3);
}

.tr-summary-card.danger {
  background: var(--danger-50);
  border-color: rgba(239, 68, 68, 0.25);
}

.tr-table {
  min-width: 920px;
}

.tr-table th {
  font-weight: 650;
  letter-spacing: 0.04em;
  white-space: nowrap;
}

.tr-table td {
  vertical-align: top;
}

.tr-table tbody tr.selected {
  background: var(--accent-50);
}

.mono,
.mono-value {
  color: var(--accent-700);
  font-family: "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  font-weight: 500;
}

.muted {
  color: var(--ink-500);
}

.strong {
  color: var(--ink-950);
  font-weight: 600;
}

.pill {
  align-items: center;
  border-radius: 999px;
  display: inline-flex;
  font-size: 11px;
  font-weight: 600;
  gap: 5px;
  padding: 2px 9px;
  white-space: nowrap;
}

.pill.ink {
  background: var(--ink-50);
  color: var(--ink-600);
}

.pill.accent {
  background: var(--accent-50);
  color: var(--accent-700);
}

.pill.warning,
.pill.pending {
  background: var(--warning-50);
  color: var(--warning-700);
}

.pill.danger {
  background: var(--danger-50);
  color: var(--danger-700);
}

.pill.success {
  background: var(--success-50);
  color: var(--success-700);
}

.pill.module {
  background: #f0fdf4;
  color: #15803d;
}

.status-dot-mini {
  background: currentColor;
  border-radius: 999px;
  height: 6px;
  width: 6px;
}

.tr-drawer {
  background: #fff;
  border-left: 1px solid var(--ink-200);
  bottom: 0;
  box-shadow: -20px 0 60px rgba(15, 23, 42, 0.18);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  position: fixed;
  right: 0;
  top: 0;
  transform: translateX(100%);
  transition: transform var(--transition-fast);
  width: min(760px, calc(100vw - 32px));
  z-index: 901;
}

.tr-drawer.open {
  transform: translateX(0);
}

.drawer-overlay {
  background: rgba(15, 23, 42, 0.24);
  inset: 0;
  opacity: 0;
  pointer-events: none;
  position: fixed;
  transition: opacity var(--transition-fast);
  z-index: 900;
}

.drawer-overlay.open {
  opacity: 1;
  pointer-events: auto;
}

.drawer-close {
  background: #fff;
  border: 1px solid var(--ink-200);
  border-radius: 7px;
  color: var(--ink-600);
  cursor: pointer;
  font-size: 18px;
  line-height: 1;
  min-height: 34px;
  min-width: 34px;
}

.drawer-close:hover {
  background: var(--ink-50);
}

.drawer-body {
  flex: 1;
  overflow-y: auto;
}

.tr-detail-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 16px;
}

.tr-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.tr-section h3 {
  border-bottom: 1px solid var(--ink-100);
  color: var(--ink-950);
  font-size: 13px;
  font-weight: 600;
  padding-bottom: 7px;
}

.tr-info-grid {
  display: grid;
  gap: 10px 14px;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.tr-info {
  min-width: 0;
}

.tr-info--wide {
  grid-column: 1 / -1;
}

.tr-info .label {
  color: var(--ink-500);
  font-size: 11px;
  margin-bottom: 2px;
}

.tr-info .value {
  color: var(--ink-800);
  font-size: 13px;
  overflow-wrap: anywhere;
}

.notice {
  align-items: flex-start;
  background: var(--ink-50);
  border: 1px solid var(--ink-200);
  border-radius: 8px;
  color: var(--ink-700);
  display: flex;
  font-size: 12px;
  gap: 8px;
  line-height: 1.45;
  padding: 10px 12px;
}

.notice.warning {
  background: var(--warning-50);
  border-color: rgba(245, 158, 11, 0.32);
  color: var(--warning-700);
}

.notice.danger {
  background: var(--danger-50);
  border-color: rgba(239, 68, 68, 0.28);
  color: var(--danger-700);
}

.notice.success {
  background: var(--success-50);
  border-color: rgba(34, 197, 94, 0.28);
  color: var(--success-700);
}

.notice.accent {
  background: var(--accent-50);
  border-color: var(--accent-100);
  color: var(--accent-700);
}

.action-stack {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.action-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.tab-strip {
  background: #fff;
  border-bottom: 1px solid var(--ink-100);
  display: flex;
  gap: 4px;
  padding: 0 16px 12px;
}

.tab-btn {
  background: transparent;
  border: 1px solid transparent;
  border-radius: 7px;
  color: var(--ink-600);
  cursor: pointer;
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  min-height: 32px;
  padding: 6px 10px;
}

.tab-btn:hover {
  background: var(--ink-50);
}

.tab-btn.active {
  background: var(--accent-50);
  border-color: var(--accent-100);
  color: var(--accent-700);
}

.timeline-list {
  display: grid;
  gap: 8px;
  list-style: none;
  margin: 0;
  padding: 0;
}

.timeline-list > li {
  background: var(--ink-50);
  border: 1px solid var(--ink-100);
  border-radius: 6px;
  color: var(--ink-700);
  display: grid;
  gap: 2px;
  padding: 8px 10px;
}

.timeline-list > li.active {
  border-color: var(--accent-200);
  color: var(--ink-950);
}

.condition-grid {
  display: grid;
  gap: 12px;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.condition-card {
  background: #fff;
  border: 1px solid var(--ink-200);
  border-radius: 8px;
  padding: 14px;
}

.condition-card.active {
  background: var(--accent-50);
  border-color: var(--accent-100);
}

.condition-card__head {
  align-items: center;
  display: flex;
  justify-content: space-between;
  margin-bottom: 10px;
}

.tr-sticky {
  position: sticky;
  top: calc(var(--topbar-height) + 16px);
}

.inline-status {
  color: var(--ink-600);
  font-size: 13px;
}

@media (max-width: 1180px) {
  .tr-two-col,
  .condition-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 760px) {
  .tr-summary-grid,
  .tr-info-grid {
    grid-template-columns: 1fr;
  }

  .tr-drawer {
    width: min(100vw, 560px);
  }
}
</style>
