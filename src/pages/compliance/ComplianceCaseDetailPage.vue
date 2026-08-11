<template>
  <AdminShellLayout>
    <div class="workbench-page detail-layout">
      <header class="page-header">
        <div class="page-header__main">
          <p class="page-eyebrow">Compliance Case</p>
          <h1 class="page-title">{{ detail?.complianceCase.caseId || "Compliance case detail" }}</h1>
          <p v-if="detail" class="page-subtitle">{{ label(detail.complianceCase.caseType) }} · {{ detail.complianceCase.subjectName }}</p>
        </div>
        <div class="page-header__actions">
          <RouterLink class="btn btn-secondary" to="/compliance">Back to Queue</RouterLink>
          <span v-if="detail" class="status-tag" :class="statusTone(detail.complianceCase.status)">{{ label(detail.complianceCase.status) }}</span>
        </div>
      </header>

      <section v-if="loading" class="detail-panel state-block">Loading compliance case...</section>
      <section v-else-if="!detail" class="detail-panel state-block">Compliance case detail unavailable.</section>
      <template v-else>
        <section v-if="conflictMessage" class="detail-panel alert-panel" role="status">{{ conflictMessage }}</section>

        <section class="compliance-review-layout">
          <div class="review-main">
            <article class="detail-panel case-summary-panel">
              <div class="panel-title-row">
                <h2>{{ detail.complianceCase.caseType === "rule_review" ? "Rule review ticket" : "Compliance risk escalation ticket" }}</h2>
                <span class="type-tag">{{ label(detail.complianceCase.caseType) }}</span>
              </div>
              <dl class="info-list">
                <div><dt>Ticket</dt><dd>{{ detail.ticketShell.ticket.ticketNumber }}</dd></div>
                <div><dt>Subject</dt><dd>{{ detail.complianceCase.subjectName }}</dd></div>
                <div><dt>Priority</dt><dd><span class="urgency-tag" :class="`urgency-tag--${detail.complianceCase.priority}`">{{ label(detail.complianceCase.priority) }}</span></dd></div>
                <div><dt>Submitted</dt><dd>{{ detail.complianceCase.submittedAt }}</dd></div>
                <div><dt>Assignee</dt><dd>{{ detail.ticketShell.ticket.assignee.displayName || "Unassigned" }}</dd></div>
                <div><dt>SLA</dt><dd><span class="sla-tag" :class="`sla-tag--${detail.ticketShell.businessContext.sla.severity}`">{{ detail.ticketShell.businessContext.sla.remainingText }}</span></dd></div>
              </dl>
            </article>

            <section v-if="detail.complianceCase.caseType === 'rule_review'" class="detail-panel">
              <h2>Rule change diff</h2>
              <div v-if="detail.ruleDiff" class="diff-meta">
                <span>Submitter: {{ detail.ruleDiff.submitter }}</span>
                <span>{{ detail.ruleDiff.addedCount }} added</span>
                <span>{{ detail.ruleDiff.removedCount }} removed</span>
              </div>
              <div class="diff-grid">
                <article>
                  <h3>Old rule</h3>
                  <p>{{ detail.ruleDiff?.oldRule || "No previous rule content supplied." }}</p>
                </article>
                <article>
                  <h3>New rule</h3>
                  <p>{{ detail.ruleDiff?.newRule || "No proposed rule content supplied." }}</p>
                </article>
              </div>
              <div v-if="detail.ruleDiff?.highlightedLines?.length" class="diff-lines">
                <div
                  v-for="(line, index) in detail.ruleDiff.highlightedLines"
                  :key="`${line.type || 'line'}-${index}`"
                  class="diff-line"
                  :class="`diff-line--${line.type || 'context'}`"
                >
                  {{ line.content || JSON.stringify(line) }}
                </div>
              </div>
            </section>

            <section v-if="detail.complianceCase.caseType === 'rule_review'" class="detail-panel">
              <h2>Regulation references</h2>
              <div v-if="!detail.regulationReferences?.length" class="state-block">No regulation references attached.</div>
              <details v-for="ref in detail.regulationReferences" v-else :key="ref.regulationRefId" class="reference-row" :open="ref.expanded">
                <summary>{{ ref.title }}</summary>
                <p>{{ ref.content }}</p>
              </details>
            </section>

            <section v-if="detail.complianceCase.caseType !== 'rule_review'" class="detail-panel">
              <h2>Escalation package</h2>
              <dl class="info-list">
                <div><dt>Escalated from</dt><dd>{{ detail.escalationPackage?.escalatedFrom }}</dd></div>
                <div><dt>Escalated by</dt><dd>{{ detail.escalationPackage?.escalatedBy }}</dd></div>
                <div><dt>Reason</dt><dd>{{ label(detail.escalationPackage?.escalationReason) }}</dd></div>
                <div><dt>Risk type</dt><dd>{{ label(detail.escalationPackage?.riskType) }}</dd></div>
              </dl>
            </section>

            <section v-if="detail.complianceCase.caseType !== 'rule_review'" class="detail-panel">
              <h2>ML-006 disposition history</h2>
              <div v-if="!detail.ml006DispositionHistory?.length" class="state-block">No ML-006 history supplied with this escalation.</div>
              <div v-for="(event, index) in detail.ml006DispositionHistory" v-else :key="`ml006-event-${index}`" class="stacked-row">
                <strong>{{ eventTitle(event) }}</strong>
                <span>{{ eventMeta(event) }}</span>
                <p>{{ eventSummary(event) }}</p>
              </div>
            </section>

            <section v-if="detail.complianceCase.caseType !== 'rule_review'" class="detail-panel">
              <h2>ML-006 raw data</h2>
              <div v-if="!detail.ml006RawData?.length" class="state-block">No raw data bundle attached.</div>
              <details v-for="item in detail.ml006RawData" v-else :key="item.rawItemId" class="reference-row" :open="item.expanded">
                <summary>{{ item.title }}</summary>
                <pre>{{ formatJson(item.content) }}</pre>
              </details>
            </section>
          </div>

          <aside class="review-rail">
            <article class="detail-panel operation-panel">
              <header class="operation-panel__header">
                <h2>Compliance Review</h2>
                <span class="status-tag" :class="detail.review.submitted ? 'status-tag--success' : 'status-tag--warning'">{{ detail.review.submitted ? "Submitted" : "Pending" }}</span>
              </header>
              <p v-if="detail.review.opinion" class="operation-copy">{{ detail.review.opinion }}</p>
              <p v-else class="muted">No review opinion submitted yet.</p>
              <button class="btn btn-primary" type="button" :disabled="actionPending || !canReview" @click="submitReview('Reviewed against compliance policy')">
                Submit review
              </button>
              <p v-if="detail.review.submitted" class="muted">Review submitted. Awaiting supervisor final decision.</p>
            </article>

            <article class="detail-panel operation-panel">
              <header class="operation-panel__header">
                <h2>Final decision</h2>
                <span class="status-tag" :class="canFinalDecision ? 'status-tag--warning' : statusTone(detail.complianceCase.status)">{{ canFinalDecision ? "Actionable" : label(detail.complianceCase.status) }}</span>
              </header>
              <p v-if="detail.finalDecision.opinion" class="operation-copy">{{ detail.finalDecision.opinion }}</p>
              <p v-else class="muted">Awaiting final decision.</p>
              <div class="action-row action-row--vertical">
                <button data-testid="compliance-decision-primary" class="btn btn-primary" type="button" :disabled="actionPending || !canFinalDecision" @click="decidePrimary">
                  {{ detail.complianceCase.caseType === "rule_review" ? "Approve" : "Confirm" }}
                </button>
                <button data-testid="compliance-decision-secondary" class="btn btn-secondary btn-danger" type="button" :disabled="actionPending || !canFinalDecision" @click="decideSecondary">
                  {{ detail.complianceCase.caseType === "rule_review" ? "Reject" : "Overturn" }}
                </button>
                <button data-testid="compliance-decision-return" class="btn btn-secondary" type="button" :disabled="actionPending || !canFinalDecision" @click="decideReturn">
                  {{ detail.complianceCase.caseType === "rule_review" ? "Request revision" : "Return supplement" }}
                </button>
              </div>
              <p v-if="detail.finalDecision.syncedToMl006" class="muted">Final decision synced to ML-006.</p>
              <p v-if="detail.ml006SyncResult" class="muted">Synced to ML-006: {{ detail.ml006SyncResult.decision }}</p>
              <p v-if="detail.outboxNotification" class="muted">Outbox notice: {{ detail.outboxNotification.notificationId }}</p>
            </article>
          </aside>
        </section>
      </template>
    </div>
  </AdminShellLayout>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { RouterLink, useRoute } from "vue-router";
import AdminShellLayout from "@/layouts/AdminShellLayout.vue";
import { useComplianceCaseDetail } from "@/features/compliance/useComplianceCaseDetail";

const route = useRoute();
const ticketId = computed(() => String(route.params.ticketId || "TK-4"));
const { loading, actionPending, conflictMessage, detail, canReview, canFinalDecision, submitReview, submitFinalDecision } = useComplianceCaseDetail(ticketId.value);

function label(value: string | undefined): string {
  return (value || "").replaceAll("_", " ");
}

function statusTone(status: string | undefined): string {
  if (status === "approved") return "status-tag--success";
  if (status === "rejected" || status === "returned") return "status-tag--danger";
  return "status-tag--warning";
}

function formatJson(value: Record<string, unknown>): string {
  return JSON.stringify(value, null, 2);
}

function eventTitle(event: Record<string, unknown>): string {
  return String(event.title || event.action || event.event || "Disposition event");
}

function eventMeta(event: Record<string, unknown>): string {
  return [event.actor, event.createdAt || event.occurredAt || event.time].filter(Boolean).join(" · ");
}

function eventSummary(event: Record<string, unknown>): string {
  return String(event.summary || event.description || event.note || JSON.stringify(event));
}

function decidePrimary(): void {
  const decision = detail.value?.complianceCase.caseType === "rule_review" ? "approve" : "confirm";
  void submitFinalDecision(decision, "Final decision approved by compliance supervisor");
}

function decideSecondary(): void {
  const decision = detail.value?.complianceCase.caseType === "rule_review" ? "reject" : "overturn";
  void submitFinalDecision(decision, "Final decision rejected by compliance supervisor");
}

function decideReturn(): void {
  const decision = detail.value?.complianceCase.caseType === "rule_review" ? "request_revision" : "return_for_supplement";
  void submitFinalDecision(decision, "Final decision returned for additional review");
}
</script>

<style scoped>
.detail-layout {
  max-width: none;
}

.page-header__actions {
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  justify-content: flex-end;
}

.compliance-review-layout {
  align-items: start;
  display: grid;
  gap: 16px;
  grid-template-columns: minmax(0, 1fr) 320px;
}

.review-main {
  display: grid;
  gap: 16px;
  min-width: 0;
}

.review-rail {
  display: grid;
  gap: 16px;
  position: sticky;
  top: calc(var(--topbar-height) + 24px);
}

.operation-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.case-summary-panel {
  position: sticky;
  top: calc(var(--topbar-height) + 16px);
  z-index: 2;
}

.diff-meta {
  color: var(--ink-500);
  display: flex;
  flex-wrap: wrap;
  font-size: 12px;
  gap: 8px;
  margin-bottom: 12px;
}

.diff-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.diff-grid article {
  background: var(--ink-50);
  border: 1px solid var(--ink-100);
  border-radius: 6px;
  padding: 12px;
}

.diff-grid h3 {
  color: var(--ink-600);
  font-size: 12px;
  margin-bottom: 8px;
}

.diff-grid p {
  color: var(--ink-800);
  font-size: 13px;
  line-height: 1.55;
  white-space: pre-line;
}

.diff-lines {
  display: grid;
  gap: 6px;
  margin-top: 12px;
}

.diff-line {
  border-left: 3px solid var(--ink-200);
  color: var(--ink-700);
  font-family: var(--font-mono);
  font-size: 12px;
  padding: 6px 10px;
}

.diff-line--added {
  background: var(--success-50);
  border-color: var(--success-500);
}

.diff-line--removed,
.diff-line--old {
  background: var(--danger-50);
  border-color: var(--danger-500);
}

.reference-row {
  border-top: 1px solid var(--ink-100);
  padding: 12px 0;
}

.reference-row:first-of-type {
  border-top: 0;
  padding-top: 0;
}

.reference-row summary {
  color: var(--ink-900);
  cursor: pointer;
  font-size: 13px;
  font-weight: 650;
}

.reference-row p,
.reference-row pre {
  color: var(--ink-700);
  font-size: 13px;
  line-height: 1.5;
  margin: 8px 0 0;
}

.reference-row pre {
  background: var(--ink-50);
  border-radius: 6px;
  overflow-x: auto;
  padding: 10px;
}

.action-row--vertical {
  align-items: stretch;
  flex-direction: column;
}

@media (max-width: 1180px) {
  .compliance-review-layout {
    grid-template-columns: 1fr;
  }

  .review-rail,
  .case-summary-panel {
    position: static;
  }
}

@media (max-width: 760px) {
  .diff-grid {
    grid-template-columns: 1fr;
  }
}
</style>
