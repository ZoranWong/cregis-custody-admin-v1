<template>
  <AdminShellLayout>
    <div class="workbench-page detail-layout" data-testid="ops-onboarding-detail-page">
      <header class="page-header">
        <div class="page-header__main">
          <p class="page-eyebrow">Merchant Onboarding</p>
          <h1 class="page-title">{{ detail?.application.merchantName || "Admin Merchant Onboarding Detail" }}</h1>
          <p v-if="detail" class="page-subtitle">
            {{ detail.application.caseCode || detail.application.applicationId }} · {{ detail.workflowStatus.currentStageLabel }} · KYB coordination extension
          </p>
        </div>
        <RouterLink class="btn btn-secondary" to="/onboarding">Back to list</RouterLink>
      </header>

    <section v-if="loading" class="detail-panel state-block">Loading onboarding detail...</section>
    <section v-else-if="errorMessage" class="detail-panel state-block state-block--error">
      {{ errorMessage }}
      <button class="btn btn-secondary btn-sm" type="button" @click="load">Retry</button>
    </section>
    <section v-else-if="!detail" class="detail-panel state-block">Onboarding detail unavailable.</section>
    <template v-else>
      <section v-if="conflictMessage" class="detail-panel alert-panel" role="status">
        {{ conflictMessage }}
        <button class="btn btn-secondary btn-sm" type="button" :disabled="refreshing" @click="refreshCase">Refresh case</button>
      </section>

      <section class="detail-grid">
        <article class="detail-panel">
          <h2>Case header</h2>
          <dl class="info-list">
            <div>
              <dt>Application</dt>
              <dd>{{ detail.application.applicationId }}</dd>
            </div>
            <div>
              <dt>KYB case</dt>
              <dd>{{ detail.application.caseCode || "-" }}</dd>
            </div>
            <div>
              <dt>Provider-neutral state</dt>
              <dd><span class="status-tag" :class="stateTone(detail.workflowStatus.currentStage)">{{ detail.workflowStatus.currentStageLabel }}</span></dd>
            </div>
            <div>
              <dt>Responsibility</dt>
              <dd>{{ label(detail.application.responsibilityParty || "operations") }}</dd>
            </div>
            <div>
              <dt>SLA</dt>
              <dd>{{ label(detail.application.slaState || "normal") }} · {{ detail.application.ageMinutes ?? 0 }} min</dd>
            </div>
            <div>
              <dt>Blocking</dt>
              <dd>{{ detail.workflowStatus.blockingSignal ? label(detail.workflowStatus.blockingSignal) : "None" }}</dd>
            </div>
            <div>
              <dt>Handoff</dt>
              <dd>{{ label(detail.application.handoffState || "not_eligible") }}</dd>
            </div>
            <div>
              <dt>Submitted</dt>
              <dd>{{ detail.application.submittedAt }}</dd>
            </div>
          </dl>
          <p v-if="detail.workflowStatus.blockingReason" class="alert-text">{{ detail.workflowStatus.blockingReason }}</p>
          <p class="muted">{{ detail.workflowStatus.suggestedAction }}</p>
          <button class="btn btn-secondary btn-sm" type="button" :disabled="refreshing" @click="refreshCase">
            {{ refreshing ? "Refreshing..." : "Refresh provider-neutral status" }}
          </button>
        </article>

        <article class="detail-panel">
          <h2>TK-001 ticket references</h2>
          <dl v-if="detail.ticketContext" class="info-list">
            <div>
              <dt>Ticket</dt>
              <dd><span class="tk-id">{{ detail.ticketContext.ticketNumber }}</span></dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>{{ detail.ticketContext.displayStatus }}</dd>
            </div>
            <div>
              <dt>Queue</dt>
              <dd>{{ detail.ticketContext.queue }}</dd>
            </div>
            <div>
              <dt>Assignee</dt>
              <dd>{{ detail.ticketContext.assignee }}</dd>
            </div>
            <div>
              <dt>SLA</dt>
              <dd>{{ detail.ticketContext.sla }}</dd>
            </div>
          </dl>
          <button v-if="detail.ticketContext?.ticketId" class="btn btn-secondary btn-sm" type="button" @click="openTicketLink">
            Open ticket
          </button>
          <p class="muted">Ticket handling remains in TK-001. This surface only opens a safe route reference.</p>
        </article>
      </section>

      <section class="detail-grid">
        <article v-if="detail.vasDueDiligence" class="detail-panel">
          <h2>KYB context</h2>
          <p>{{ detail.vasDueDiligence.status }} · {{ detail.vasDueDiligence.currentState }}</p>
        </article>

        <article class="detail-panel">
          <h2>Supplement loop</h2>
          <p v-if="detail.workflowStatus.currentStage === 'supplement_requested'" class="alert-text">
            {{ detail.workflowStatus.blockingReason || "Supplement is active for this onboarding case." }}
          </p>
          <p v-else class="muted">No active supplement request is assigned to the merchant in the current provider-neutral state.</p>
          <p class="muted">{{ detail.workflowStatus.suggestedAction || "No supplement action is currently required." }}</p>
        </article>

        <article v-if="detail.reviewCoordination" class="detail-panel">
          <h2>Review coordination</h2>
          <dl class="info-list">
            <div>
              <dt>Owner</dt>
              <dd>{{ detail.reviewCoordination.currentOwnerLabel }}</dd>
            </div>
            <div>
              <dt>Task status</dt>
              <dd>{{ detail.reviewCoordination.manualReviewTask?.taskStatus || "OPEN" }}</dd>
            </div>
            <div>
              <dt>Next action</dt>
              <dd>{{ detail.reviewCoordination.nextInternalAction || "No internal action" }}</dd>
            </div>
          </dl>
          <p class="muted">{{ detail.reviewCoordination.manualReviewTask?.reviewSummary }}</p>
        </article>
      </section>

      <section v-if="detail.handoffSummary" class="detail-panel">
        <h2>Trace / handoff / terminal summary</h2>
        <p>{{ detail.handoffSummary.eligibilityNote }}</p>
        <button
          class="btn btn-secondary btn-sm"
          type="button"
          :disabled="!detail.handoffSummary.canOpenMerchantManagement"
          @click="openMerchantManagementLink"
        >
          Open Merchant Management
        </button>
        <p v-if="detail.handoffSummary.blockedReason" class="muted">{{ detail.handoffSummary.blockedReason }}</p>
        <p v-if="isTerminalState(detail.workflowStatus.currentStage)" class="alert-text">
          Terminal cases remain in Merchant Onboarding and do not create Merchant Management records.
        </p>
      </section>

      <section class="detail-panel">
        <h2>Follow-up actions</h2>
        <div class="action-row">
          <button
            v-for="action in detail.followUpActions"
            :key="action.actionId"
            class="btn btn-secondary"
            type="button"
            :disabled="!action.enabled || reminding || action.actionId !== 'send_supplement_reminder'"
            @click="sendSupplementReminder"
          >
            {{ action.label }}
          </button>
        </div>
        <p v-if="reminding" class="muted">Recording reminder and refreshing onboarding context...</p>
        <p v-for="action in disabledActions" :key="`${action.actionId}-reason`" class="muted">{{ action.disabledReason }}</p>
      </section>

      <section class="detail-grid">
        <article class="detail-panel">
          <h2>Communication timeline</h2>
          <form class="communication-form" @submit.prevent="submitCommunication">
            <select v-model="communicationType" aria-label="Communication type">
              <option value="note">Note</option>
              <option value="call">Call</option>
              <option value="email">Email</option>
            </select>
            <input v-model="communicationContent" placeholder="Record communication" aria-label="Communication content">
            <button class="btn btn-primary btn-sm" type="submit" :disabled="recording || !communicationContent.trim()">Add</button>
          </form>
          <div v-if="!detail.communicationRecords.length" class="state-block">No communication has been recorded.</div>
          <div v-for="record in detail.communicationRecords" :key="`${record.timestamp}-${record.content}`" class="timeline-row">
            <strong>{{ label(record.type) }}</strong>
            <span>{{ record.timestamp }} · {{ record.author }}</span>
            <p>{{ record.content }}</p>
          </div>
        </article>

        <article class="detail-panel">
          <h2>Handoff trace</h2>
          <div v-for="event in detail.handoffTrace" :key="`${event.timestamp}-${event.eventType}`" class="timeline-row">
            <strong>{{ label(event.eventType) }}</strong>
            <span>{{ event.timestamp }}</span>
            <p>{{ event.summary }}</p>
          </div>
        </article>
      </section>
    </template>
    </div>
  </AdminShellLayout>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { RouterLink } from "vue-router";
import AdminShellLayout from "@/layouts/AdminShellLayout.vue";
import { useOnboardingDetail } from "@/features/ops/useOnboarding";

const {
  loading,
  reminding,
  recording,
  refreshing,
  errorMessage,
  detail,
  load,
  sendSupplementReminder,
  createCommunication,
  refreshCase,
  openTicketLink,
  openMerchantManagementLink
} = useOnboardingDetail();
const communicationType = ref<"note" | "call" | "email">("note");
const communicationContent = ref("");

const disabledActions = computed(() => (detail.value?.followUpActions || []).filter((action) => !action.enabled && action.disabledReason));
const conflictMessage = computed(() => {
  const signal = detail.value?.workflowStatus.blockingSignal || "";
  return signal === "state_conflict" ? detail.value?.workflowStatus.blockingReason || "Case state changed. Refresh before taking action." : "";
});

async function submitCommunication(): Promise<void> {
  const content = communicationContent.value.trim();
  if (!content) {
    return;
  }
  await createCommunication(communicationType.value, content);
  communicationContent.value = "";
}

function label(value: string): string {
  return value.replaceAll("_", " ");
}

function stateTone(value: string): string {
  if (["handoff_ready", "handed_off", "approved"].includes(value)) {
    return "status-tag--success";
  }
  if (isTerminalState(value)) {
    return "status-tag--danger";
  }
  if (value === "supplement_requested") {
    return "status-tag--warning";
  }
  return "status-tag--neutral";
}

function isTerminalState(value: string): boolean {
  return ["rejected", "blocked", "withdrawn"].includes(value);
}
</script>

<style scoped>
.alert-panel {
  align-items: center;
  background: var(--warning-50);
  border-color: var(--warning-100);
  color: var(--warning-700);
  display: flex;
  justify-content: space-between;
  gap: 12px;
}

.state-block--error {
  color: var(--danger-700);
}

.communication-form {
  display: grid;
  grid-template-columns: minmax(96px, 120px) minmax(0, 1fr) auto;
  gap: 8px;
  margin-bottom: 12px;
}

.communication-form input,
.communication-form select {
  min-height: 36px;
}

@media (max-width: 720px) {
  .communication-form {
    grid-template-columns: 1fr;
  }
}
</style>
