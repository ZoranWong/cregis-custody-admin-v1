<template>
  <AdminShellLayout>
    <div class="workbench-page">
      <header class="page-header">
        <div class="page-header__main">
          <p class="page-eyebrow">Shared Tickets</p>
          <h1 class="page-title">Ticket Queue</h1>
        </div>
        <button class="btn btn-primary" type="button" @click="load">Refresh</button>
      </header>

    <section class="filter-bar" aria-label="Ticket filters">
      <label>
        Queue
        <select :value="filters.queue" @change="updateFilter({ queue: ($event.target as HTMLSelectElement).value as any })">
          <option value="all">All</option>
          <option value="triage">Triage</option>
          <option value="domain_processing">Domain processing</option>
          <option value="supervisor_escalation">Supervisor escalation</option>
        </select>
      </label>
      <label>
        Status
        <select :value="filters.displayStatus" @change="updateFilter({ displayStatus: ($event.target as HTMLSelectElement).value as any })">
          <option value="all_open">All open</option>
          <option value="new">New</option>
          <option value="in_progress">In progress</option>
          <option value="pending_review">Pending review</option>
          <option value="completed">Completed</option>
          <option value="closed">Closed</option>
        </select>
      </label>
      <label>
        Urgency
        <select :value="filters.urgency" @change="updateFilter({ urgency: ($event.target as HTMLSelectElement).value as any })">
          <option value="all">All</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
      </label>
      <label>
        Search
        <input
          :value="filters.search || ''"
          placeholder="TK-ID, title, merchant"
          @change="updateFilter({ search: ($event.target as HTMLInputElement).value })"
        />
      </label>
    </section>

    <section class="table-wrap">
      <div v-if="loading" class="state-block">Loading tickets...</div>
      <div v-else-if="errorMessage" class="state-block ticket-state--error">
        <strong>Unable to load tickets.</strong>
        <span>{{ errorMessage }}</span>
        <button class="btn btn-primary" type="button" @click="load">Retry</button>
      </div>
      <div v-else-if="!tickets.length" class="state-block">No tickets match the current filters.</div>
      <div v-else class="table-scroll">
        <table class="data-table data-table--interactive ticket-table">
          <thead>
            <tr>
              <th>TK-ID</th>
              <th>Title</th>
              <th>Type</th>
              <th>Source</th>
              <th>Urgency</th>
              <th>Status</th>
              <th>SLA</th>
              <th>Assignee</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="ticket in tickets" :key="ticket.ticketId" class="ticket-row" @click="openTicket(ticket.ticketId)">
              <td>
                <RouterLink class="mono-link" :to="`/tickets/${ticket.ticketId}`" @click.stop>
                  {{ ticket.ticketNumber }}
                </RouterLink>
              </td>
              <td>
                <strong class="cell-title">{{ ticket.title }}</strong>
                <span class="cell-muted">{{ ticket.merchant?.displayName || "No merchant" }}</span>
              </td>
              <td><span class="type-tag">{{ label(ticket.ticketType) }}</span></td>
              <td>{{ label(ticket.upstreamTriggerSource) }}</td>
              <td><span class="urgency-tag" :class="`urgency-tag--${ticket.urgency}`">{{ label(ticket.urgency) }}</span></td>
              <td><span class="status-tag" :class="statusTone(ticket.displayStatus)">{{ label(ticket.displayStatus) }}</span></td>
              <td>
                <span class="sla-tag" :class="`sla-tag--${ticket.sla.severity}`">{{ ticket.sla.remainingText }}</span>
              </td>
              <td>{{ ticket.assignee?.unassigned ? "Unassigned" : ticket.assignee?.displayName }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <footer class="pagination">
        Page {{ pagination.page }} / {{ pagination.totalPages || 1 }} · {{ pagination.totalCount }} tickets
      </footer>
    </section>
    </div>
  </AdminShellLayout>
</template>

<script setup lang="ts">
import { RouterLink, useRouter } from "vue-router";
import AdminShellLayout from "@/layouts/AdminShellLayout.vue";
import { useTicketQueue } from "@/features/tickets/useTicketQueue";

const { filters, loading, errorMessage, tickets, pagination, load, updateFilter } = useTicketQueue();
const router = useRouter();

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

function openTicket(ticketId: string): void {
  void router.push(`/tickets/${ticketId}`);
}
</script>

<style scoped>
.ticket-state--error {
  align-items: start;
}

.ticket-state--error strong {
  color: var(--danger-700);
}
</style>
