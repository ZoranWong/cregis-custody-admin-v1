<template>
  <AdminShellLayout>
    <div v-if="loading || !detail" class="detail-shell">
      <div class="panel">
        <div class="panel-body">
          <div class="panel-loading-skeleton" aria-hidden="true">
            <div class="skeleton-row">
              <span class="skeleton-line medium"></span>
              <span class="skeleton-chip"></span>
            </div>
            <div class="skeleton-card-grid detail-skeleton-grid">
              <div v-for="index in 4" :key="index" class="skeleton-card">
                <span class="skeleton-line short"></span>
                <span class="skeleton-line medium"></span>
                <span class="skeleton-line long"></span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div v-else class="detail-shell kyb-case-detail-page" data-testid="kyb-case-detail-page">
      <section class="top-grid">
        <article class="panel">
          <div class="panel-head">
            <div class="panel-head-copy">
              <strong>Object</strong>
              <span>Current onboarding review object and final case status.</span>
            </div>
            <span class="panel-chip" data-testid="case-detail-status-chip" :class="chipTone(detail.decisionStatusLabel || detail.processingStatusLabel)">{{ detail.decisionStatusLabel || detail.processingStatusLabel || "Pending" }}</span>
          </div>
          <div class="panel-body">
            <div class="info-grid">
              <div v-for="item in objectItems" :key="item.label" class="info-block">
                <div class="info-label">{{ item.label }}</div>
                <div class="info-value">{{ item.value }}</div>
              </div>
            </div>
          </div>
        </article>

        <article class="panel">
          <div class="panel-head">
            <div class="panel-head-copy">
              <strong>Handling context</strong>
              <span>Owner, stage, SLA watch, and final decision posture.</span>
            </div>
            <span class="panel-chip" :class="chipTone(detail.handlingContext?.slaStateLabel || detail.handlingContext?.decisionStateLabel)">{{ detail.handlingContext?.decisionStateLabel || detail.handlingContext?.slaStateLabel || "Review" }}</span>
          </div>
          <div class="panel-body">
            <div class="summary-list">
              <div v-for="item in handlingItems" :key="item.title" class="summary-item">
                <span class="summary-dot" :class="item.tone"></span>
                <div>
                  <div class="summary-main">{{ item.title }}</div>
                  <div class="summary-sub">{{ item.copy }}</div>
                </div>
                <div class="summary-value">{{ item.value }}</div>
              </div>
            </div>
          </div>
        </article>
      </section>

      <section class="detail-grid">
        <article class="panel">
          <div class="panel-head">
            <div class="panel-head-copy">
              <strong>Merchant profile</strong>
              <span>Business model, registration, contact, and licensing context.</span>
            </div>
            <span class="panel-chip info">Profile</span>
          </div>
          <div class="panel-body">
            <div class="summary-list">
              <div v-for="item in merchantProfileItems" :key="item.title" class="summary-item">
                <span class="summary-dot" :class="item.tone"></span>
                <div>
                  <div class="summary-main">{{ item.title }}</div>
                  <div class="summary-sub">{{ item.copy }}</div>
                </div>
                <div class="summary-value">{{ item.value }}</div>
              </div>
            </div>
          </div>
        </article>

        <article class="panel">
          <div class="panel-head">
            <div class="panel-head-copy">
              <strong>Document checklist</strong>
              <span>Submitted, missing, and pending evidence for the current review.</span>
            </div>
            <span class="panel-chip" :class="chipTone(detail.documentChecklist?.overallStatusLabel)">{{ detail.documentChecklist?.overallStatusLabel || "Checklist" }}</span>
          </div>
          <div class="panel-body">
            <div class="summary-list">
              <div v-for="item in checklistItems" :key="item.title" class="summary-item">
                <span class="summary-dot" :class="item.tone"></span>
                <div>
                  <div class="summary-main">{{ item.title }}</div>
                  <div class="summary-sub">{{ item.copy }}</div>
                </div>
                <div class="summary-value">{{ item.value }}</div>
              </div>
            </div>
          </div>
        </article>

        <article class="panel">
          <div class="panel-head">
            <div class="panel-head-copy">
              <strong>Ownership &amp; compliance notes</strong>
              <span>Ownership findings and compliance watch items shaping the decision.</span>
            </div>
            <span class="panel-chip teal">{{ detail.ownershipComplianceNotes?.complianceSummaryLabel || detail.ownershipComplianceNotes?.ownershipSummaryLabel || "Notes" }}</span>
          </div>
          <div class="panel-body">
            <div class="summary-list">
              <div v-for="item in noteItems" :key="item.title" class="summary-item">
                <span class="summary-dot" :class="item.tone"></span>
                <div>
                  <div class="summary-main">{{ item.title }}</div>
                  <div class="summary-sub">{{ item.copy }}</div>
                </div>
                <div class="summary-value">{{ item.value }}</div>
              </div>
            </div>
          </div>
        </article>

        <article class="panel">
          <div class="panel-head">
            <div class="panel-head-copy">
              <strong>Review log</strong>
              <span>Provider callbacks and operator actions recorded on this review.</span>
            </div>
            <span class="panel-chip info">{{ (detail.reviewLogs || []).length }} entries</span>
          </div>
          <div class="panel-body">
            <div class="summary-list">
              <div v-for="item in reviewLogItems" :key="item.title + item.value" class="summary-item">
                <span class="summary-dot" :class="item.tone"></span>
                <div>
                  <div class="summary-main">{{ item.title }}</div>
                  <div class="summary-sub">{{ item.copy }}</div>
                </div>
                <div class="summary-value">{{ item.value }}</div>
              </div>
            </div>
          </div>
        </article>
      </section>

      <section class="panel">
        <div class="panel-head">
          <div class="panel-head-copy">
            <strong>Decision</strong>
            <span>Primary operator actions for supplements, assignment, and final outcome.</span>
          </div>
          <span class="panel-chip teal">{{ detail.decisionPanel?.readinessStatusLabel || "Decision" }}</span>
        </div>
        <div class="panel-body">
          <div class="decision-grid">
            <div v-for="item in decisionCards" :key="item.label" class="decision-card" :class="item.tone">
              <div class="decision-label">{{ item.label }}</div>
              <div class="decision-copy">{{ item.copy }}</div>
              <button class="btn btn-secondary" :data-testid="item.testId" type="button" :disabled="item.disabled" @click="item.action">{{ item.label }}</button>
            </div>
          </div>
          <div class="decision-secondary">
            <div class="decision-secondary-copy">
              <div class="decision-secondary-label">Secondary actions</div>
              <div class="decision-secondary-text">Escalation and export stay available here as supporting review actions.</div>
            </div>
            <div class="inline-actions">
              <button class="btn btn-secondary" data-testid="case-detail-escalate" type="button" @click="openDecisionDialog('escalate')">Escalate</button>
              <button class="btn btn-secondary" data-testid="case-detail-export" type="button" @click="openExportDialog('case')">Export snapshot</button>
            </div>
          </div>
        </div>
      </section>

      <section class="trace-rail">
        <div class="trace-rail-copy">
          <div class="trace-rail-label">Review trace</div>
          <p>Supporting provider and task trace kept outside the main decision structure.</p>
        </div>

        <div class="trace-rail-grid">
          <details class="trace-disclosure">
            <summary class="trace-disclosure-summary">
              <div>
                <div class="trace-disclosure-title">Provider trace</div>
                <div class="trace-disclosure-copy">Session launch, bindings, backoffice links, and callback detail.</div>
              </div>
              <span class="panel-chip info">{{ providerTraceItems.length }} trace</span>
            </summary>
            <div class="trace-disclosure-body">
              <div class="trace-list">
                <article v-for="item in providerTraceItems" :key="item.title + item.copy + item.badge" class="trace-item">
                  <div class="trace-item-head">
                    <div>
                      <div class="card-main">{{ item.title }}</div>
                      <div class="card-sub">{{ item.copy }}</div>
                    </div>
                    <span class="panel-chip" :class="item.tone">{{ item.badge }}</span>
                  </div>
                  <div v-if="item.meta" class="trace-meta">{{ item.meta }}</div>
                </article>
                <div v-if="!providerTraceItems.length" class="state-card">
                  <strong>No provider trace</strong>
                  <p>Provider session and callback detail will appear here once upstream activity exists.</p>
                </div>
              </div>
            </div>
          </details>

          <details class="trace-disclosure">
            <summary class="trace-disclosure-summary">
              <div>
                <div class="trace-disclosure-title">Manual task trace</div>
                <div class="trace-disclosure-copy">Assignment, viewed state, and export actions for related review tasks.</div>
              </div>
              <span class="panel-chip info">{{ (detail.manualReviewTasks || []).length }} live</span>
            </summary>
            <div class="trace-disclosure-body">
              <div class="task-stack">
                <article
                  v-for="task in detail.manualReviewTasks || []"
                  :key="task.id"
                  class="task-card"
                  :data-testid="`case-detail-task-${task.taskNo || task.id}`"
                >
                  <div class="task-card-head">
                    <div>
                      <div class="card-main" :data-testid="`case-detail-task-assignment-${task.taskNo || task.id}`">{{ task.assignmentSummary || task.assignedRoleLabel || `Task ${task.id}` }}</div>
                      <div class="card-sub" :data-testid="`case-detail-task-state-${task.taskNo || task.id}`">{{ task.taskStateSummary || task.decisionSummary || "-" }}</div>
                    </div>
                    <span class="panel-chip" :class="chipTone(task.taskStatusLabel)">{{ task.taskStatusLabel || "Open" }}</span>
                  </div>
                  <div class="inline-actions">
                    <button
                      class="btn btn-secondary btn-sm"
                      type="button"
                      :data-testid="`case-detail-task-claim-${task.taskNo || task.id}`"
                      :disabled="task.claimAvailable === false"
                      @click="runTaskAction(task.id, 'claim')"
                    >
                      Claim
                    </button>
                    <button
                      class="btn btn-secondary btn-sm"
                      type="button"
                      :data-testid="`case-detail-task-assign-${task.taskNo || task.id}`"
                      :disabled="task.assignAvailable === false"
                      @click="openAssignDialog(task.id)"
                    >
                      Assign
                    </button>
                    <button
                      class="btn btn-secondary btn-sm"
                      type="button"
                      :data-testid="`case-detail-task-mark-viewed-${task.taskNo || task.id}`"
                      :disabled="task.markViewedAvailable === false"
                      @click="runTaskAction(task.id, 'mark-viewed')"
                    >
                      Mark viewed
                    </button>
                    <button
                      class="btn btn-secondary btn-sm"
                      type="button"
                      :data-testid="`case-detail-task-export-${task.taskNo || task.id}`"
                      @click="openExportDialog('task', task.id)"
                    >
                      Export
                    </button>
                  </div>
                </article>
                <div v-if="!(detail.manualReviewTasks || []).length" class="state-card">
                  <strong>No manual review task</strong>
                  <p>This case has no open task follow-up at the moment.</p>
                </div>
              </div>
            </div>
          </details>
        </div>
      </section>

      <ActionDialog
        :open="reasonDialog.open"
        test-id="case-detail-decision-dialog"
        close-test-id="case-detail-decision-close"
        cancel-test-id="case-detail-decision-cancel"
        confirm-test-id="case-detail-decision-confirm"
        :title="reasonDialog.title"
        :description="reasonDialog.description"
        :confirm-label="reasonDialog.confirmLabel"
        :confirm-tone="reasonDialog.confirmTone"
        :confirm-disabled="reasonDialog.requireReason && !reasonText.trim()"
        :submitting="reasonSubmitting"
        submitting-label="Submitting..."
        @close="closeReasonDialog"
        @confirm="submitReasonDialog"
      >
        <div class="dialog-stack">
          <label class="field-grid">
            <span class="dialog-caption">Operator note</span>
            <textarea
              v-model="reasonText"
              data-testid="case-detail-decision-note"
              class="form-input"
              rows="5"
              :placeholder="reasonDialog.placeholder"
            ></textarea>
          </label>
          <div v-if="detail?.decisionPanel?.blockingReason" class="feedback feedback-error">
            <strong>Current blocking signal</strong>
            <span>{{ detail.decisionPanel.blockingReason }}</span>
          </div>
        </div>
      </ActionDialog>

      <ActionDialog
        :open="assignDialog.open"
        test-id="case-detail-assign-dialog"
        close-test-id="case-detail-assign-close"
        cancel-test-id="case-detail-assign-cancel"
        confirm-test-id="case-detail-assign-confirm"
        title="Assign manual review task"
        description="Route the task to an operations reviewer. The queue will refresh after assignment."
        confirm-label="Assign"
        :confirm-disabled="!assignDialog.assignedUserId"
        :submitting="assignSubmitting"
        submitting-label="Assigning..."
        @close="closeAssignDialog"
        @confirm="submitAssignDialog"
      >
        <div class="dialog-stack">
          <label class="field-grid">
            <span class="dialog-caption">Assignee</span>
            <select v-model="assignDialog.assignedUserId" class="form-select" data-testid="case-detail-assign-select">
              <option value="">Select operator</option>
              <option v-for="staff in staffOptions" :key="staff.id" :value="String(staff.id)">
                {{ staff.name || staff.username || staff.email || `Operator ${staff.id}` }}
              </option>
            </select>
          </label>
        </div>
      </ActionDialog>

      <ActionDialog
        :open="exportDialog.open"
        test-id="case-detail-export-dialog"
        close-test-id="case-detail-export-close"
        cancel-test-id="case-detail-export-cancel"
        confirm-test-id="case-detail-export-confirm"
        :title="exportDialog.title"
        :description="exportDialog.description"
        :show-footer="true"
        :confirm-label="exportDialog.copyReady ? 'Copy JSON' : ''"
        confirm-tone="secondary"
        @close="closeExportDialog"
        @confirm="copyExportPayload"
      >
        <pre class="dialog-code" data-testid="case-detail-export-content">{{ exportDialog.content }}</pre>
      </ActionDialog>
    </div>
  </AdminShellLayout>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from "vue";
import ActionDialog from "@/components/common/ActionDialog.vue";
import AdminShellLayout from "@/layouts/AdminShellLayout.vue";
import { useKybCaseDetail } from "@/features/kyb-workbench/useKybCaseDetail";
import { useUiStore } from "@/stores/ui";
import { formatDateTime } from "@/utils/format";

type ReasonActionKind = "approve" | "reject" | "request-documents" | "escalate";

const uiStore = useUiStore();
const {
  detail,
  loading,
  staffOptions,
  runDecision,
  runEscalate,
  runTaskAction,
  showCaseExport,
  showTaskExport
} = useKybCaseDetail();

const reasonText = ref("");
const reasonSubmitting = ref(false);
const assignSubmitting = ref(false);
const reasonDialog = reactive<{
  open: boolean;
  action: ReasonActionKind;
  title: string;
  description: string;
  confirmLabel: string;
  confirmTone: "primary" | "secondary" | "danger";
  requireReason: boolean;
  placeholder: string;
}>({
  open: false,
  action: "approve",
  title: "Approve case",
  description: "",
  confirmLabel: "Approve",
  confirmTone: "primary",
  requireReason: false,
  placeholder: "Optional operator note"
});
const assignDialog = reactive<{
  open: boolean;
  taskId: string | number | null;
  assignedUserId: string;
}>({
  open: false,
  taskId: null,
  assignedUserId: ""
});
const exportDialog = reactive<{
  open: boolean;
  title: string;
  description: string;
  content: string;
  copyReady: boolean;
}>({
  open: false,
  title: "Export snapshot",
  description: "",
  content: "",
  copyReady: false
});

const objectItems = computed(() => {
  const current = detail.value;
  if (!current) {
    return [];
  }
  return [
    { label: "Merchant", value: current.object?.merchantName || current.subjectName || "-" },
    { label: "Review", value: current.object?.reviewId || current.reviewId || "-" },
    { label: "Jurisdiction", value: current.object?.jurisdiction || "-" },
    { label: "Entity", value: current.object?.entityTypeLabel || "-" }
  ];
});

const handlingItems = computed(() => {
  const current = detail.value;
  if (!current) {
    return [];
  }
  return [
    {
      title: current.handlingContext?.currentStageLabel || current.currentStageLabel || "Current stage",
      copy: current.handlingContext?.contextSummary || "Canonical review stage for this onboarding case.",
      value: "Stage",
      tone: chipTone(current.handlingContext?.currentStageLabel || current.currentStageLabel)
    },
    {
      title: current.handlingContext?.owner || "Owner",
      copy: current.handlingContext?.ownerSummary || current.contextSummary || "Primary reviewer context",
      value: "Owner",
      tone: "info"
    },
    {
      title: current.handlingContext?.slaSummary || current.handlingContext?.slaStateLabel || "SLA watch",
      copy: current.handlingContext?.contextSummary || "Current decision window and queue watch context.",
      value: current.handlingContext?.slaStateLabel || "SLA",
      tone: chipTone(current.handlingContext?.slaStateLabel)
    },
    {
      title: current.handlingContext?.gapSummary || `${current.documentChecklist?.missingCount || 0} open gaps`,
      copy: current.documentChecklist?.summary || "Checklist-driven review gaps and pending evidence.",
      value: "Gap",
      tone: (current.documentChecklist?.missingCount || 0) > 0 ? "danger" : "success"
    },
    {
      title: current.handlingContext?.decisionRequirement || current.decisionPanel?.primaryActionReason || "Decision guidance",
      copy: current.decisionPanel?.readinessSummary || "Canonical decision panel guidance.",
      value: current.handlingContext?.decisionStateLabel || "Decision",
      tone: chipTone(current.handlingContext?.decisionStateLabel)
    }
  ];
});

const merchantProfileItems = computed(() => {
  const current = detail.value;
  if (!current) {
    return [];
  }
  return [
    {
      title: "Business status",
      copy: current.merchant?.summary || current.merchantProfile?.registrationSummary || "-",
      value: current.merchant?.statusLabel || "Scope",
      tone: "info"
    },
    {
      title: "Registration",
      copy: current.merchantProfile?.registrationSummary || "-",
      value: "Entity",
      tone: "success"
    },
    {
      title: "Primary contact",
      copy: current.merchantProfile?.contactSummary || current.merchantProfile?.contactEmail || "-",
      value: "Contact",
      tone: "teal"
    },
    {
      title: "Licensing",
      copy: current.merchantProfile?.licensingSummary || "License status not yet confirmed.",
      value: current.merchantProfile?.licenseStatusLabel || "License",
      tone: chipTone(current.merchantProfile?.licenseStatusLabel)
    }
  ];
});

const checklistItems = computed(() => {
  const current = detail.value;
  if (!current) {
    return [];
  }
  const submitted = (current.documentChecklist?.submittedItems || []).map((item) => ({
    title: item.typeLabel || "Submitted",
    copy: item.itemSummary || "-",
    value: "Complete",
    tone: "success"
  }));
  const missing = (current.documentChecklist?.missingItems || []).map((item) => ({
    title: item.typeLabel || "Missing",
    copy: item.itemSummary || "-",
    value: "Gap",
    tone: "danger"
  }));
  const pending = (current.documentChecklist?.reviewPendingItems || []).map((item) => ({
    title: item.typeLabel || "Review pending",
    copy: item.itemSummary || "-",
    value: "Review",
    tone: "warn"
  }));
  return [...submitted, ...missing, ...pending];
});

const noteItems = computed(() => {
  const current = detail.value;
  if (!current) {
    return [];
  }
  const ownership = (current.ownershipComplianceNotes?.ownershipItems || []).map((item) => ({
    title: item.label || "Ownership note",
    copy: item.value || "-",
    value: "UBO",
    tone: "success"
  }));
  const compliance = (current.ownershipComplianceNotes?.complianceItems || []).map((item) => ({
    title: item.label || "Compliance note",
    copy: item.value || "-",
    value: "Watch",
    tone: "warn"
  }));
  return [...ownership, ...compliance];
});

const reviewLogItems = computed(() => {
  const current = detail.value;
  if (!current) {
    return [];
  }
  return (current.reviewLogs || []).map((item) => ({
    title: `${formatShortDate(item.createdAt)} · ${item.displayAction || item.sourceTypeLabel || "Review event"}`,
    copy: [item.actorName || "System", item.displayResult || item.content || "-"].filter(Boolean).join(" · "),
    value: formatShortTime(item.createdAt),
    tone: chipTone(item.actionCategoryLabel || item.sourceTypeLabel)
  }));
});

const providerTraceItems = computed(() => {
  const current = detail.value;
  if (!current) {
    return [];
  }
  const items: Array<{ title: string; copy: string; badge: string; tone: string; meta?: string }> = [];
  if (current.latestSession) {
    items.push({
      title: current.latestSession.providerLabel || current.providerLabel || "Provider session",
      copy: current.latestSession.activitySummary || current.latestSession.providerReferenceSummary || "Provider session is available for this case.",
      badge: current.latestSession.sessionStatusLabel || "Session",
      tone: chipTone(current.latestSession.sessionStatusLabel),
      meta: [current.latestSession.flowModeLabel, formatDateTime(current.latestSession.lastCallbackAt || current.latestSession.lastLaunchedAt || current.latestSession.expireAt), current.latestSession.nextActionHint]
        .filter(Boolean)
        .join(" · ")
    });
  }
  (current.providerBindings || []).forEach((item) => {
    items.push({
      title: `${item.providerLabel || "Provider"} · ${item.bindingTypeLabel || "Binding"}`,
      copy: item.providerObjectSummary || item.bindingStatusSummary || "Provider binding available for drill-down.",
      badge: item.bindingStatusSummary || "Binding",
      tone: chipTone(item.bindingStatusSummary),
      meta: "Upstream object linkage"
    });
  });
  (current.providerBackofficeLinks || []).forEach((item) => {
    items.push({
      title: `${item.providerLabel || "Provider"} · Backoffice link`,
      copy: item.linkSummary || item.backofficeUrl || "Backoffice deep link is available.",
      badge: item.providerObjectTypeLabel || "Link",
      tone: "info",
      meta: item.backofficeUrl || "Backoffice reference"
    });
  });
  (current.providerEvents || []).forEach((item) => {
    items.push({
      title: item.displayEventType || item.providerLabel || "Provider event",
      copy: item.eventSummary || item.processingSummary || "Provider callback received.",
      badge: formatShortDate(item.createdAt),
      tone: chipTone(item.processingSummary || item.integritySummary),
      meta: [item.processingSummary, item.integritySummary, formatDateTime(item.createdAt)].filter(Boolean).join(" · ")
    });
  });
  return items;
});

const preferredAssignableTaskId = computed<string | number | null>(() => {
  const current = detail.value;
  if (!current?.manualReviewTasks?.length) {
    return null;
  }
  const preferred = current.manualReviewTasks.find((task) => task.assignAvailable !== false);
  return preferred?.id ?? current.manualReviewTasks[0]?.id ?? null;
});

const decisionCards = computed(() => [
  {
    label: "Request docs",
    copy: detail.value?.decisionPanel?.requestDocumentsHint || "Ask the merchant for missing material and clarify the open review gaps.",
    tone: "warn",
    disabled: !detail.value?.decisionPanel?.canRequestDocuments,
    action: () => openDecisionDialog("request-documents"),
    testId: "case-detail-request-documents"
  },
  {
    label: "Assign",
    copy: detail.value?.decisionPanel?.assignHint || "Route the current manual review task to an operations reviewer for follow-up.",
    tone: "info",
    disabled: !detail.value?.decisionPanel?.canAssign || !preferredAssignableTaskId.value,
    action: () => {
      if (preferredAssignableTaskId.value != null) {
        openAssignDialog(preferredAssignableTaskId.value);
      }
    },
    testId: "case-detail-assign-primary"
  },
  {
    label: "Approve",
    copy: detail.value?.decisionPanel?.approveHint || "Use only when all checklist gaps are closed and the case is decision-ready.",
    tone: "success",
    disabled: !detail.value?.decisionPanel?.canApprove,
    action: () => openDecisionDialog("approve"),
    testId: "case-detail-approve"
  },
  {
    label: "Reject",
    copy: detail.value?.decisionPanel?.rejectHint || "Reject when the submitted material cannot satisfy onboarding requirements.",
    tone: "danger",
    disabled: !detail.value?.decisionPanel?.canReject,
    action: () => openDecisionDialog("reject"),
    testId: "case-detail-reject"
  }
]);

function openDecisionDialog(action: ReasonActionKind): void {
  reasonText.value = "";
  if (action === "approve") {
    Object.assign(reasonDialog, {
      open: true,
      action,
      title: "Approve onboarding case",
      description: "Confirm that the KYB case is ready for approval. Add an optional operator note for the audit trail.",
      confirmLabel: "Approve",
      confirmTone: "primary",
      requireReason: false,
      placeholder: "Optional approval note"
    });
    return;
  }
  if (action === "reject") {
    Object.assign(reasonDialog, {
      open: true,
      action,
      title: "Reject onboarding case",
      description: "Explain why the submitted package cannot satisfy onboarding requirements. This note is required.",
      confirmLabel: "Reject",
      confirmTone: "danger",
      requireReason: true,
      placeholder: "Required rejection reason"
    });
    return;
  }
  if (action === "request-documents") {
    Object.assign(reasonDialog, {
      open: true,
      action,
      title: "Request additional documents",
      description: "Specify the missing material or clarification needed from the merchant. This note is required.",
      confirmLabel: "Request documents",
      confirmTone: "secondary",
      requireReason: true,
      placeholder: "Required supplement request"
    });
    return;
  }
  Object.assign(reasonDialog, {
    open: true,
    action,
    title: "Escalate case",
    description: "Move the case into a manual review lane and record why escalation is required.",
    confirmLabel: "Escalate",
    confirmTone: "secondary",
    requireReason: true,
    placeholder: "Required escalation reason"
  });
}

function closeReasonDialog(): void {
  reasonDialog.open = false;
  reasonText.value = "";
}

async function submitReasonDialog(): Promise<void> {
  if (reasonDialog.requireReason && !reasonText.value.trim()) {
    return;
  }
  reasonSubmitting.value = true;
  try {
    const note = reasonText.value.trim();
    const ok = reasonDialog.action === "escalate"
      ? await runEscalate(note)
      : await runDecision(reasonDialog.action, note);
    if (ok) {
      closeReasonDialog();
    }
  } finally {
    reasonSubmitting.value = false;
  }
}

function openAssignDialog(taskId: string | number): void {
  assignDialog.open = true;
  assignDialog.taskId = taskId;
  assignDialog.assignedUserId = "";
}

function closeAssignDialog(): void {
  assignDialog.open = false;
  assignDialog.taskId = null;
  assignDialog.assignedUserId = "";
}

async function submitAssignDialog(): Promise<void> {
  if (!assignDialog.taskId || !assignDialog.assignedUserId) {
    return;
  }
  assignSubmitting.value = true;
  try {
    const ok = await runTaskAction(assignDialog.taskId, "assign", {
      assignedUserId: assignDialog.assignedUserId,
      assignedRole: "OPERATIONS"
    });
    if (ok) {
      closeAssignDialog();
    }
  } finally {
    assignSubmitting.value = false;
  }
}

async function openExportDialog(scope: "case" | "task", taskId?: string | number): Promise<void> {
  const payload = scope === "case"
    ? await showCaseExport()
    : taskId != null
      ? await showTaskExport(taskId)
      : null;
  if (!payload) {
    return;
  }
  exportDialog.open = true;
  exportDialog.title = scope === "case" ? "Case export snapshot" : "Task export snapshot";
  exportDialog.description = scope === "case"
    ? "Canonical case export payload for audit or handoff."
    : "Canonical task export payload for audit or handoff.";
  exportDialog.content = JSON.stringify(payload, null, 2);
  exportDialog.copyReady = true;
}

function closeExportDialog(): void {
  exportDialog.open = false;
  exportDialog.title = "Export snapshot";
  exportDialog.description = "";
  exportDialog.content = "";
  exportDialog.copyReady = false;
}

async function copyExportPayload(): Promise<void> {
  if (!exportDialog.content) {
    return;
  }
  await navigator.clipboard.writeText(exportDialog.content);
  uiStore.showToast("success", "Copied", "Export payload copied to clipboard.");
}

function chipTone(value?: string | null): string {
  const text = (value || "").toLowerCase();
  if (text.includes("approve") || text.includes("active") || text.includes("complete") || text.includes("verified") || text.includes("configured")) {
    return "success";
  }
  if (text.includes("reject") || text.includes("overdue") || text.includes("blocked") || text.includes("missing")) {
    return "danger";
  }
  if (text.includes("supplement") || text.includes("manual") || text.includes("near") || text.includes("wait")) {
    return "warn";
  }
  if (text.includes("note") || text.includes("teal")) {
    return "teal";
  }
  return "info";
}

function formatShortDate(value?: string): string {
  if (!value) {
    return "-";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return `${date.toLocaleString("en-US", { month: "short" })} ${String(date.getDate()).padStart(2, "0")}`;
}

function formatShortTime(value?: string): string {
  if (!value) {
    return "-";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  });
}
</script>
