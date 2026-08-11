<template>
  <AdminShellLayout>
    <div class="workbench-page risk-case-page">
      <header class="page-header">
        <div class="page-header__main">
          <h1 class="page-title">{{ detail?.riskCase.caseNumber || "Risk case detail" }}</h1>
          <p v-if="detail" class="page-subtitle">
            {{ detail.ticketShell.ticket.ticketNumber }} · {{ detail.ticketShell.businessContext.currentQueue }}
          </p>
        </div>
        <div class="page-header__actions">
          <RouterLink class="btn btn-secondary" to="/risk">Back to Queue</RouterLink>
          <span v-if="detail" class="status-tag" :class="statusTone(detail.riskCase.status)">{{ label(detail.riskCase.status) }}</span>
        </div>
      </header>

      <section v-if="loading" class="detail-panel state-block">Loading risk case...</section>
      <section v-else-if="!detail" class="detail-panel state-block">Risk case detail unavailable.</section>
      <template v-else>
        <section v-if="conflictMessage" class="detail-panel alert-panel" role="status">
          {{ conflictMessage }}
        </section>

        <section class="case-detail-layout">
          <div class="case-detail-left">
            <section class="detail-panel case-summary-panel">
              <div class="panel-title-row">
                <div>
                  <h2>{{ detail.ticketShell.ticket.ticketNumber }}</h2>
                  <p>{{ detail.ticketShell.ticket.title }}</p>
                </div>
                <span class="type-tag">{{ label(detail.riskCase.riskType) }}</span>
              </div>
              <div class="summary-meta">
                <span>{{ detail.ticketShell.ticket.ticketType }}</span>
                <span>{{ detail.merchantContext.merchantName }}</span>
                <span class="urgency-tag" :class="`urgency-tag--${detail.riskCase.domainPriority}`">{{ label(detail.riskCase.domainPriority) }}</span>
                <span class="status-tag" :class="statusTone(detail.riskCase.status)">{{ label(detail.riskCase.status) }}</span>
              </div>
              <div class="summary-meta">
                <span><strong>Queue:</strong> {{ detail.ticketShell.businessContext.currentQueue }}</span>
                <span><strong>Assignee:</strong> {{ detail.ticketShell.ticket.assignee.displayName || "Unassigned" }}</span>
                <span><strong>SLA:</strong> {{ detail.ticketShell.businessContext.sla.remainingText }}</span>
                <span><strong>Source:</strong> {{ detail.ticketShell.businessContext.upstreamTriggerSource }}</span>
              </div>
            </section>

            <article class="detail-panel">
              <h2>Ticket Shell</h2>
              <dl class="definition-grid">
                <div>
                  <dt>Ticket Owner</dt>
                  <dd>Risk Center</dd>
                </div>
                <div>
                  <dt>Lifecycle Status</dt>
                  <dd>{{ label(detail.ticketShell.ticket.displayStatus) }}</dd>
                </div>
                <div>
                  <dt>Created By</dt>
                  <dd>{{ detail.ticketShell.ticket.creator.displayName }}</dd>
                </div>
                <div>
                  <dt>Follow-up Channel</dt>
                  <dd>Comments, evidence, audit trail</dd>
                </div>
              </dl>
            </article>

            <article class="detail-panel">
              <h2>Risk Case Extension</h2>
              <dl class="definition-grid">
                <div>
                  <dt>Risk Score</dt>
                  <dd class="kyt-score">{{ detail.kytSummary.riskScore }}</dd>
                </div>
                <div>
                  <dt>Risk Category</dt>
                  <dd>{{ label(detail.kytSummary.riskCategory) }}</dd>
                </div>
                <div>
                  <dt>Provider</dt>
                  <dd>{{ detail.kytSummary.provider }}</dd>
                </div>
                <div>
                  <dt>Query Time</dt>
                  <dd>{{ detail.kytSummary.queryTime }}</dd>
                </div>
              </dl>
              <div class="match-list">
                <div v-for="hit in detail.kytSummary.matchHits" :key="String(hit.match_desc)" class="match-hit">
                  <span class="match-dot"></span>
                  <strong>{{ hit.match_type }}</strong>
                  <span>{{ hit.match_desc }}</span>
                </div>
              </div>
              <button class="btn btn-ghost" type="button" :disabled="!detail.kytSummary.rawReportAvailable" @click="rawReportOpen = true">
                View Raw KYT Report
              </button>
            </article>

            <article class="detail-panel">
              <h2>Merchant Context</h2>
              <dl class="definition-grid">
                <div>
                  <dt>Merchant Name</dt>
                  <dd>{{ detail.merchantContext.merchantName }}</dd>
                </div>
                <div>
                  <dt>Type</dt>
                  <dd>{{ detail.merchantContext.merchantType }}</dd>
                </div>
                <div>
                  <dt>Status</dt>
                  <dd>{{ detail.merchantContext.merchantStatus }}</dd>
                </div>
                <div>
                  <dt>Onboarded</dt>
                  <dd>{{ detail.merchantContext.onboardedAt }}</dd>
                </div>
              </dl>
              <p class="muted">
                {{ detail.merchantContext.recentTxCount30d }} transactions · {{ detail.merchantContext.recentTxVolume30d }} · {{ detail.merchantContext.recentTxSummary30d }}
              </p>
            </article>

            <article class="detail-panel">
              <h2>Ticket Audit Trail</h2>
              <div v-for="event in detail.operationHistory" :key="event.eventId" class="stacked-row">
                <strong>{{ label(event.eventType) }}</strong>
                <span>{{ event.occurredAt }} · {{ event.actor }}</span>
                <p>{{ event.summary }}</p>
              </div>
              <div v-if="!detail.operationHistory.length" class="state-block">No audit events recorded.</div>
            </article>
          </div>

          <aside class="case-action-column">
            <article class="detail-panel op-panel">
              <header class="operation-panel__header">
                <h2>Ticket Action</h2>
                <span class="status-tag" :class="canSubmitDisposition ? 'status-tag--warning' : 'status-tag--neutral'">{{ canSubmitDisposition ? "Actionable" : "Locked" }}</span>
              </header>
              <p v-if="detail.disposition.opinion" class="operation-copy">{{ detail.disposition.opinion }}</p>
              <p v-else class="muted">No reviewer disposition submitted yet.</p>
              <p v-if="detail.disposition.notes" class="muted">{{ detail.disposition.notes }}</p>
              <label>
                Disposition Opinion
                <textarea v-model="dispositionOpinion" rows="4" placeholder="Enter reviewer opinion"></textarea>
              </label>
              <label>
                Internal Notes
                <textarea v-model="dispositionNotes" rows="3" placeholder="Add supporting context for supervisor review"></textarea>
              </label>
              <button
                class="btn btn-primary"
                type="button"
                :disabled="actionPending || !canSubmitDisposition"
                @click="submitDisposition(dispositionOpinion, dispositionNotes)"
              >
                Submit Disposition
              </button>
            </article>

            <article class="detail-panel op-panel">
              <header class="operation-panel__header">
                <h2>Supervisor Adjudication</h2>
                <span class="status-tag" :class="canSubmitAdjudication ? 'status-tag--warning' : 'status-tag--neutral'">{{ canSubmitAdjudication ? "Actionable" : "Pending" }}</span>
              </header>
              <p v-if="detail.adjudication.opinion" class="operation-copy">{{ detail.adjudication.opinion }}</p>
              <p v-else class="muted">Awaiting supervisor adjudication.</p>
              <label>
                Supervisor Opinion
                <textarea v-model="supervisorOpinion" rows="4" placeholder="Enter adjudication opinion"></textarea>
              </label>
              <label>
                Escalation Notes
                <textarea v-model="escalationNotes" rows="3" placeholder="Add compliance escalation context"></textarea>
              </label>
              <button class="btn btn-primary" type="button" :disabled="actionPending || !canSubmitAdjudication" @click="adjudicate('approve', supervisorOpinion)">
                Approve
              </button>
              <button class="btn btn-secondary btn-danger" type="button" :disabled="actionPending || !canSubmitAdjudication" @click="adjudicate('reject', supervisorOpinion)">
                Reject
              </button>
              <button class="btn btn-secondary" type="button" :disabled="actionPending || !canEscalate" @click="escalate('regulatory_risk', escalationNotes)">
                Escalate
              </button>
              <p v-if="detail.escalationRequest" class="muted">
                Linked {{ detail.escalationRequest.complianceTicketType }} · {{ detail.escalationRequest.complianceTicketId }}
              </p>
            </article>
          </aside>
        </section>

        <div v-if="rawReportOpen" class="modal-overlay" @click.self="rawReportOpen = false">
          <section class="modal" role="dialog" aria-modal="true" aria-label="KYT raw report">
            <header class="modal-header">
              <h2>KYT Provider Raw Report - {{ detail.riskCase.caseNumber }}</h2>
              <button class="drawer-close" type="button" aria-label="Close KYT raw report" @click="rawReportOpen = false">x</button>
            </header>
            <pre class="modal-pre">{{ rawReportJson }}</pre>
          </section>
        </div>
      </template>
    </div>
  </AdminShellLayout>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { RouterLink, useRoute } from "vue-router";
import AdminShellLayout from "@/layouts/AdminShellLayout.vue";
import { useRiskCaseDetail } from "@/features/risk/useRiskCaseDetail";

const route = useRoute();
const ticketId = computed(() => String(route.params.ticketId || "TK-3"));
const {
  loading,
  actionPending,
  conflictMessage,
  detail,
  canSubmitDisposition,
  canSubmitAdjudication,
  canEscalate,
  submitDisposition,
  adjudicate,
  escalate
} = useRiskCaseDetail(ticketId.value);
const rawReportOpen = ref(false);
const dispositionOpinion = ref("Recommend supervisor approval");
const dispositionNotes = ref("Submitted from risk case detail");
const supervisorOpinion = ref("Approved by risk supervisor");
const escalationNotes = ref("Escalated to compliance final review");

const rawReportJson = computed(() => JSON.stringify({
  provider: detail.value?.kytSummary.provider,
  query_time: detail.value?.kytSummary.queryTime,
  subject: {
    name: detail.value?.merchantContext.merchantName,
    entity_type: detail.value?.merchantContext.merchantType,
    status: detail.value?.merchantContext.merchantStatus
  },
  results: {
    risk_score: detail.value?.kytSummary.riskScore,
    risk_category: detail.value?.kytSummary.riskCategory,
    matches: detail.value?.kytSummary.matchHits
  },
  raw_projection: detail.value?.riskCase.rawProjection
}, null, 2));

function label(value: string | undefined): string {
  return (value || "").replaceAll("_", " ");
}

function statusTone(status: string | undefined): string {
  if (status === "approved") {
    return "status-tag--success";
  }
  if (status === "pending_approval" || status === "escalated") {
    return "status-tag--warning";
  }
  if (status === "rejected") {
    return "status-tag--danger";
  }
  return "status-tag--neutral";
}
</script>

<style scoped>
.page-header__actions {
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.case-detail-layout {
  align-items: start;
  display: grid;
  gap: 16px;
  grid-template-columns: minmax(0, 1fr) 320px;
}

.case-detail-left,
.case-action-column {
  display: grid;
  gap: 16px;
}

.case-action-column {
  position: sticky;
  top: calc(var(--topbar-height) + 24px);
}

.case-summary-panel {
  position: sticky;
  top: calc(var(--topbar-height) + 16px);
  z-index: 2;
}

.summary-meta {
  align-items: center;
  color: var(--ink-600);
  display: flex;
  flex-wrap: wrap;
  font-size: 12px;
  gap: 8px;
}

.kyt-score {
  color: var(--danger-700);
  font-size: 26px;
  font-weight: 700;
}

.match-list {
  display: grid;
  gap: 8px;
  margin: 12px 0;
}

.match-hit {
  align-items: start;
  background: var(--danger-50);
  border: 1px solid rgba(185, 28, 28, 0.12);
  border-radius: 8px;
  display: grid;
  gap: 4px 8px;
  grid-template-columns: auto auto 1fr;
  padding: 10px;
}

.match-dot {
  background: var(--danger-500);
  border-radius: 50%;
  height: 8px;
  margin-top: 4px;
  width: 8px;
}

.op-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.op-panel label {
  color: var(--ink-600);
  display: grid;
  font-size: 11px;
  font-weight: 700;
  gap: 6px;
  letter-spacing: 0.03em;
  text-transform: uppercase;
}

.op-panel textarea {
  border: 1px solid var(--ink-200);
  border-radius: 7px;
  color: var(--ink-800);
  font: inherit;
  line-height: 1.45;
  min-height: 84px;
  padding: 10px 12px;
  resize: vertical;
  text-transform: none;
  width: 100%;
}

.op-panel textarea:focus {
  border-color: var(--accent-600);
  box-shadow: 0 0 0 3px var(--accent-100);
  outline: none;
}

.op-panel .btn {
  width: 100%;
}

.modal-overlay {
  align-items: center;
  background: rgba(15, 23, 42, 0.42);
  display: flex;
  inset: 0;
  justify-content: center;
  padding: 24px;
  position: fixed;
  z-index: 90;
}

.modal {
  background: #fff;
  border-radius: 8px;
  box-shadow: 0 18px 50px rgba(15, 23, 42, 0.24);
  max-height: min(760px, calc(100vh - 48px));
  max-width: 760px;
  overflow: hidden;
  width: 100%;
}

.modal-header {
  align-items: center;
  border-bottom: 1px solid var(--ink-200);
  display: flex;
  justify-content: space-between;
  padding: 14px 16px;
}

.modal-header h2 {
  color: var(--ink-950);
  font-size: 16px;
}

.modal-pre {
  background: var(--ink-950);
  color: var(--ink-50);
  font-family: var(--font-mono);
  font-size: 12px;
  line-height: 1.55;
  margin: 0;
  max-height: 620px;
  overflow: auto;
  padding: 16px;
}

@media (max-width: 960px) {
  .case-detail-layout {
    grid-template-columns: 1fr;
  }

  .case-action-column {
    position: static;
  }

  .case-summary-panel {
    position: static;
  }
}
</style>
