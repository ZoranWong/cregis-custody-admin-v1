<template>
  <AdminShellLayout>
    <div class="workbench-page workbench-page--queue">
      <header class="page-header">
        <div class="page-header__main">
          <h1 class="page-title">Risk Queue</h1>
          <p class="page-subtitle">Work through ticket-backed risk cases; risk facts remain in the Risk Case extension.</p>
        </div>
        <button class="btn btn-primary" type="button" @click="load">Refresh</button>
      </header>

      <nav class="page-tabs" aria-label="Risk queue type">
        <button
          class="page-tab"
          :class="{ active: filters.tab === 'disposition' }"
          type="button"
          @click="updateFilter({ tab: 'disposition' })"
        >
          Disposition Queue
          <span class="tab-count">{{ filters.tab === "disposition" ? pagination.totalCount : "" }}</span>
        </button>
        <button
          class="page-tab"
          :class="{ active: filters.tab === 'approval' }"
          type="button"
          @click="updateFilter({ tab: 'approval' })"
        >
          Approval Queue
          <span class="tab-count">{{ filters.tab === "approval" ? pagination.totalCount : "" }}</span>
        </button>
      </nav>

      <section class="filter-bar filter-bar--queue" aria-label="Risk case filters">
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
          <select :value="filters.status || ''" @change="updateFilter({ status: (($event.target as HTMLSelectElement).value || undefined) as any })">
            <option value="">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="reviewing">Reviewing</option>
            <option value="pending_approval">Pending approval</option>
            <option value="escalated">Escalated</option>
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
          <span>Merchant</span>
          <input
            :value="filters.merchantName || ''"
            placeholder="Search merchant name..."
            @change="updateFilter({ merchantName: ($event.target as HTMLInputElement).value })"
          />
        </label>
        <label v-if="filters.tab === 'approval'" class="checkbox-label queue-final-only">
          <input type="checkbox" disabled />
          Pending Final Decision only
        </label>
      </section>

      <section class="table-wrap">
        <div v-if="loading" class="state-block">Loading risk cases...</div>
        <div v-else-if="errorMessage" class="state-block risk-state--error">
          <strong>Unable to load risk cases.</strong>
          <span>{{ errorMessage }}</span>
          <button class="btn btn-primary" type="button" @click="load">Retry</button>
        </div>
        <div v-else-if="!cases.length" class="state-block">No risk cases match the current filters.</div>
        <div v-else class="table-scroll">
          <table class="data-table data-table--interactive">
            <thead>
              <tr>
                <th>Ticket ID</th>
                <th>Type</th>
                <th>Priority</th>
                <th>Merchant</th>
                <th>Risk Extension</th>
                <th>Submitted</th>
                <th>SLA</th>
                <th>Status</th>
                <th>Assignee</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="riskCase in cases" :key="riskCase.ticketId" @click="openCase(riskCase.ticketId)">
                <td>
                  <RouterLink class="mono-link" :to="`/risk/cases/${riskCase.ticketId}`" @click.stop>
                    {{ riskCase.caseId }}
                  </RouterLink>
                  <span class="cell-muted">{{ riskCase.ticketNumber }}</span>
                </td>
                <td>Risk Case</td>
                <td><span class="urgency-tag" :class="`urgency-tag--${riskCase.priority}`">{{ label(riskCase.priority) }}</span></td>
                <td>{{ riskCase.merchantName }}</td>
                <td>{{ label(riskCase.riskType) }}</td>
                <td>{{ riskCase.submittedAt }}</td>
                <td>
                  <span class="sla-tag" :class="`sla-tag--${riskCase.sla?.severity || 'none'}`">
                    {{ riskCase.sla?.remainingText || "No SLA" }}
                  </span>
                </td>
                <td><span class="status-tag" :class="statusTone(riskCase.status)">{{ label(riskCase.status) }}</span></td>
                <td>
                  <span class="assignee-cell">
                    <span class="assignee-avatar">{{ riskCase.assigneeInitials || initials(riskCase.assigneeName) || "-" }}</span>
                    {{ riskCase.assigneeName || "Unassigned" }}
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
import { RouterLink, useRouter } from "vue-router";
import AdminShellLayout from "@/layouts/AdminShellLayout.vue";
import { useRiskQueue } from "@/features/risk/useRiskQueue";

const { filters, loading, errorMessage, cases, pagination, load, updateFilter } = useRiskQueue();
const router = useRouter();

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

function openCase(ticketId: string): void {
  void router.push(`/risk/cases/${ticketId}`);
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
.risk-state--error {
  align-items: start;
}

.risk-state--error strong {
  color: var(--danger-700);
}

.queue-final-only {
  justify-content: start;
}

.filter-bar input:disabled {
  background: var(--ink-50);
  color: var(--ink-400);
  cursor: not-allowed;
}

.filter-help {
  color: var(--ink-400);
  font-size: 11px;
  font-weight: 500;
}

.assignee-cell {
  align-items: center;
  display: inline-flex;
  gap: 7px;
}

.assignee-avatar {
  background: var(--accent-50);
  border: 1px solid var(--accent-100);
  border-radius: 999px;
  color: var(--accent-700);
  display: inline-grid;
  font-size: 10px;
  font-weight: 700;
  height: 24px;
  place-items: center;
  width: 24px;
}
</style>
