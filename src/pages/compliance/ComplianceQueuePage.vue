<template>
  <AdminShellLayout>
    <div class="workbench-page workbench-page--queue">
      <header class="page-header">
        <div class="page-header__main">
          <h1 class="page-title">Compliance Queue</h1>
          <p class="page-subtitle">Work through ticket-backed compliance reviews; compliance judgement stays in the domain extension.</p>
        </div>
        <button class="btn btn-primary" type="button" @click="load">Refresh</button>
      </header>

      <nav class="page-tabs" aria-label="Compliance queues">
        <button
          class="page-tab"
          :class="{ active: activeTab === 'rule_review' || activeTab === 'all' }"
          type="button"
          @click="updateTab('rule_review')"
        >
          Rule Review
          <span class="tab-count">{{ activeTab === "rule_review" || activeTab === "all" ? pagination.totalCount : "" }}</span>
        </button>
        <button
          class="page-tab"
          :class="{ active: activeTab === 'escalation' }"
          type="button"
          @click="updateTab('escalation')"
        >
          Escalation Cases
          <span class="tab-count">{{ activeTab === "escalation" ? pagination.totalCount : "" }}</span>
        </button>
        <button class="page-tab" type="button" disabled>
          Travel Rule
          <span class="tab-count">–</span>
        </button>
      </nav>

      <section class="filter-bar filter-bar--queue" aria-label="Compliance case filters">
        <label>
          <span>Priority</span>
          <select :value="filters.priority || ''" @change="updateFilter({ priority: (($event.target as HTMLSelectElement).value || undefined) as any })">
            <option value="">All Priorities</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </label>
        <label>
          <span>Status</span>
          <select :value="filters.status || ''" @change="updateFilter({ status: (($event.target as HTMLSelectElement).value || undefined) })">
            <option value="">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="reviewing">Reviewing</option>
            <option value="pending_final">Pending final</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="withdrawn">Withdrawn</option>
            <option value="returned">Returned</option>
          </select>
        </label>
        <label class="queue-date">
          <span>Submitted From</span>
          <input type="date" disabled title="Submitted date filtering requires queue API support" />
        </label>
        <span class="filter-separator" aria-hidden="true">–</span>
        <label class="queue-date">
          <span>Submitted To</span>
          <input type="date" disabled title="Submitted date filtering requires queue API support" />
        </label>
        <label class="queue-search">
          <span>Subject</span>
          <input :value="filters.subjectName || ''" placeholder="Search merchant or rule name..." @change="updateFilter({ subjectName: ($event.target as HTMLInputElement).value })" />
        </label>
      </section>

      <section v-if="activeTab === 'travel_rule'" class="detail-panel travel-rule-placeholder">
        <h2>Travel Rule Review</h2>
        <p>Travel Rule exception tickets will appear here after the Travel Rule review slice is activated.</p>
      </section>

      <section class="table-wrap">
        <div v-if="loading" class="state-block">Loading compliance cases...</div>
        <div v-else-if="errorMessage" class="state-block compliance-state--error">
          <strong>Unable to load compliance cases.</strong>
          <span>{{ errorMessage }}</span>
        </div>
        <div v-else-if="!cases.length" class="state-block">No compliance cases match the current filters.</div>
        <div v-else class="table-scroll">
          <table class="data-table data-table--interactive">
            <thead>
              <tr>
                <th>Ticket ID</th>
                <th>Type</th>
                <th><button class="table-sort" type="button" @click="toggleSort('priority')">Priority</button></th>
                <th><button class="table-sort" type="button" @click="toggleSort('subject_name')">Subject</button></th>
                <th><button class="table-sort" type="button" @click="toggleSort('submitted_at')">Submitted</button></th>
                <th>SLA</th>
                <th>Status</th>
                <th>Assignee</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in cases" :key="item.ticketId" @click="openCase(item.ticketId)">
                <td>
                  <RouterLink class="mono-link" :to="`/compliance/cases/${item.ticketId}`" @click.stop>{{ item.caseId }}</RouterLink>
                  <span class="cell-muted">{{ item.ticketNumber }}</span>
                </td>
                <td><span class="type-tag">{{ label(item.caseType) }}</span></td>
                <td><span class="urgency-tag" :class="`urgency-tag--${item.priority}`">{{ label(item.priority) }}</span></td>
                <td>{{ item.subjectName }}</td>
                <td>{{ item.submittedAt }}</td>
                <td>
                  <span class="sla-tag" :class="`sla-tag--${item.sla?.severity || 'none'}`">
                    {{ item.sla?.remainingText || "No SLA" }}
                  </span>
                </td>
                <td><span class="status-tag" :class="statusTone(item.status)">{{ label(item.status) }}</span></td>
                <td>
                  <span class="assignee-cell">
                    <span class="assignee-avatar">{{ item.assigneeInitials || initials(item.assigneeName) || "-" }}</span>
                    {{ item.assigneeName || "Unassigned" }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <footer class="pagination">
          Page {{ pagination.page }} / {{ pagination.totalPages || 1 }} · {{ pagination.totalCount }} cases
        </footer>
      </section>
    </div>
  </AdminShellLayout>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { RouterLink, useRouter } from "vue-router";
import AdminShellLayout from "@/layouts/AdminShellLayout.vue";
import { useComplianceQueue } from "@/features/compliance/useComplianceQueue";
import type { ComplianceCaseType } from "@/features/compliance/types";

const { filters, loading, errorMessage, cases, pagination, load, updateFilter, toggleSort } = useComplianceQueue();
const router = useRouter();
const activeTab = computed(() => filters.tab || "all");

function label(value: string | undefined): string {
  return (value || "").replaceAll("_", " ");
}

function statusTone(status: string | undefined): string {
  if (status === "approved") {
    return "status-tag--success";
  }
  if (status === "rejected" || status === "returned") {
    return "status-tag--danger";
  }
  return "status-tag--warning";
}

function openCase(ticketId: string): void {
  void router.push(`/compliance/cases/${ticketId}`);
}

function updateTab(tab: ComplianceCaseType): void {
  updateFilter({ tab, caseType: tab });
}

function initials(value: string | null | undefined): string {
  return (value || "")
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}
</script>

<style scoped>
.travel-rule-placeholder {
  color: var(--ink-600);
}

.travel-rule-placeholder p {
  color: var(--ink-500);
  font-size: 13px;
}

.compliance-state--error {
  align-items: start;
}

.compliance-state--error strong {
  color: var(--danger-700);
}

.table-sort {
  appearance: none;
  background: transparent;
  border: 0;
  color: inherit;
  cursor: pointer;
  font: inherit;
  padding: 0;
}

.assignee-cell {
  align-items: center;
  display: inline-flex;
  gap: 7px;
}

.assignee-avatar {
  background: var(--success-50);
  border: 1px solid rgba(34, 197, 94, 0.16);
  border-radius: 999px;
  color: var(--success-700);
  display: inline-grid;
  font-size: 10px;
  font-weight: 700;
  height: 24px;
  place-items: center;
  width: 24px;
}
</style>
