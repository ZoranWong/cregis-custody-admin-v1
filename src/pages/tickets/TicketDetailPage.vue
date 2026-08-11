<template>
  <AdminShellLayout>
    <div class="workbench-page detail-layout">
      <header class="page-header">
        <div class="page-header__main">
          <p class="page-eyebrow">Shared Ticket</p>
          <h1 class="page-title">{{ detail?.ticket.title || "Ticket detail" }}</h1>
          <p v-if="detail" class="page-subtitle">{{ detail.ticket.ticketNumber }} · {{ detail.businessContext.currentQueue }}</p>
        </div>
        <span v-if="detail" class="status-tag" :class="statusTone(detail.ticket.displayStatus)">{{ label(detail.ticket.displayStatus) }}</span>
      </header>

    <section v-if="loading" class="detail-panel state-block">Loading ticket...</section>
    <section v-else-if="!detail" class="detail-panel state-block">Ticket detail unavailable.</section>
    <template v-else>
      <section v-if="conflictMessage" class="detail-panel alert-panel" role="status">
        {{ conflictMessage }}
      </section>
      <section class="detail-grid">
        <article class="detail-panel">
          <h2>{{ detail.ticket.ticketNumber }}</h2>
          <dl class="info-list">
            <div>
              <dt>Type</dt>
              <dd><span class="type-tag">{{ label(detail.ticket.ticketType) }}</span></dd>
            </div>
            <div>
              <dt>Queue</dt>
              <dd>{{ detail.businessContext.currentQueue }}</dd>
            </div>
            <div>
              <dt>SLA</dt>
              <dd><span class="sla-tag" :class="`sla-tag--${detail.businessContext.sla.severity}`">{{ detail.businessContext.sla.remainingText }}</span></dd>
            </div>
            <div>
              <dt>Assignee</dt>
              <dd>{{ detail.ticket.assignee.displayName || "Unassigned" }}</dd>
            </div>
          </dl>
        </article>

        <article class="detail-panel">
          <h2>Context</h2>
          <p>{{ detail.detail.description }}</p>
          <p class="muted">{{ detail.detail.typeExtensionSummary }}</p>
        </article>
      </section>

      <section class="detail-panel">
        <h2>Actions</h2>
        <div class="action-row">
          <button class="btn btn-secondary" type="button" :disabled="actionPending || !can('start_progress')" :title="disabledReason('start_progress')" @click="start">Start progress</button>
          <button class="btn btn-primary" type="button" :disabled="actionPending || !can('submit_completion')" :title="disabledReason('submit_completion')" @click="submitCompletion">Submit completion</button>
          <button class="btn btn-secondary" type="button" :disabled="actionPending || !can('close')" :title="disabledReason('close')" @click="closeAsResolved">Close resolved</button>
          <button class="btn btn-secondary" type="button" :disabled="actionPending || !can('add_comment')" :title="disabledReason('add_comment')" @click="addComment('Checked from shared detail page')">Add comment</button>
          <button class="btn btn-secondary" type="button" :disabled="actionPending || !can('add_evidence')" :title="disabledReason('add_evidence')" @click="attachEvidence">Attach evidence</button>
          <button class="btn btn-secondary" type="button" :disabled="actionPending || !can('add_evidence')" :title="disabledReason('add_evidence')" @click="attachKybContext">Attach KYB refs</button>
        </div>
        <p v-if="actionPending" class="muted">Updating ticket...</p>
      </section>

      <section class="detail-grid">
        <article class="detail-panel">
          <h2>Evidence refs</h2>
          <p v-if="!detail.evidenceRefs.length" class="muted">No evidence references yet.</p>
          <div v-for="evidence in detail.evidenceRefs" :key="evidence.evidenceId" class="stacked-row">
            <strong>{{ evidence.label }}</strong>
            <span>{{ evidence.refType }} · {{ evidence.createdAt }}</span>
            <p>{{ evidence.refValue }}</p>
          </div>
        </article>

        <article class="detail-panel">
          <h2>Comments</h2>
          <p v-if="!detail.comments.length" class="muted">No comments yet.</p>
          <div v-for="comment in detail.comments" :key="comment.commentId" class="stacked-row">
            <strong>{{ comment.author }}</strong>
            <span>{{ comment.createdAt }}</span>
            <p>{{ comment.body }}</p>
          </div>
        </article>

        <article class="detail-panel">
          <h2>Audit trail</h2>
          <div v-for="event in detail.auditEvents" :key="event.eventId" class="stacked-row">
            <strong>{{ event.eventType }}</strong>
            <span>{{ event.occurredAt }}</span>
            <p>{{ event.summary }}</p>
          </div>
        </article>
      </section>
    </template>
    </div>
  </AdminShellLayout>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useRoute } from "vue-router";
import AdminShellLayout from "@/layouts/AdminShellLayout.vue";
import { useTicketDetail } from "@/features/tickets/useTicketDetail";

const route = useRoute();
const ticketId = computed(() => String(route.params.ticketId || "TK-1"));
const {
  loading,
  actionPending,
  conflictMessage,
  detail,
  can,
  disabledReason,
  start,
  submitCompletion,
  closeAsResolved,
  addComment,
  attachEvidence,
  attachKybContext
} = useTicketDetail(ticketId.value);

function label(value: string | undefined): string {
  return (value || "").replaceAll("_", " ");
}

function statusTone(status: string | undefined): string {
  if (status === "completed" || status === "closed" || status === "resolved") {
    return "status-tag--success";
  }
  if (status === "pending_review") {
    return "status-tag--warning";
  }
  if (status === "in_progress") {
    return "status-tag--success";
  }
  return "status-tag--neutral";
}
</script>

<style scoped>
.detail-panel > .muted {
  margin-top: 10px;
}
</style>
