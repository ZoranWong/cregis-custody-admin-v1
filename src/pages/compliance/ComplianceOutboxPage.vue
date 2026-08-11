<template>
  <AdminShellLayout>
    <div class="workbench-page">
      <header class="page-header">
        <div class="page-header__main">
          <h1 class="page-title">Compliance Outbox</h1>
          <p class="page-subtitle">View all compliance review decisions and execution notices sent from the Compliance Center.</p>
        </div>
        <button class="btn btn-primary" type="button" @click="load">Refresh</button>
      </header>

      <section class="filter-bar filter-bar--queue" aria-label="Compliance outbox filters">
        <label>
          <span>Delivery</span>
          <select :value="filters.deliveryStatus || ''" @change="updateFilter({ deliveryStatus: (($event.target as HTMLSelectElement).value || undefined) as any })">
            <option value="">All Delivery</option>
            <option value="delivered">Delivered</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
          </select>
        </label>
        <label>
          <span>Type</span>
          <select :value="filters.type || ''" @change="updateFilter({ type: (($event.target as HTMLSelectElement).value || undefined) as any })">
            <option value="">All Types</option>
            <option value="Rule Review Result">Rule Review Result</option>
            <option value="Escalation Final Decision">Escalation Final Decision</option>
            <option value="Execution Notice">Execution Notice</option>
          </select>
        </label>
        <label>
          <span>Recipient</span>
          <select disabled title="Recipient filtering requires outbox API support">
            <option>All Recipients</option>
          </select>
        </label>
        <label>
          <span>Time</span>
          <select disabled title="Time filtering requires outbox API support">
            <option>All Time</option>
          </select>
        </label>
        <label class="queue-search">
          <span>Search</span>
          <input disabled placeholder="Search notice, case, subject, recipient..." title="Search requires outbox API support" />
        </label>
        <button class="btn btn-secondary outbox-reset" type="button" @click="resetFilters">Reset</button>
      </section>

      <section class="table-wrap">
        <div v-if="loading" class="state-block">Loading compliance outbox...</div>
        <div v-else-if="errorMessage" class="state-block compliance-state--error">
          <strong>Unable to load compliance outbox.</strong>
          <span>{{ errorMessage }}</span>
        </div>
        <div v-else-if="!notifications.length" class="state-block">No compliance notifications.</div>
        <div v-else class="table-scroll">
          <table class="data-table data-table--interactive">
            <thead>
              <tr>
                <th>Type</th>
                <th>Related Case</th>
                <th>Recipient</th>
                <th><button class="table-sort" type="button" @click="toggleSort">Sent</button></th>
                <th>Delivery</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in notifications" :key="item.notificationId" :class="{ selected: selected?.notificationId === item.notificationId }" @click="openNotification(item.notificationId)">
                <td>
                  <strong class="cell-title">{{ item.type }}</strong>
                  <span class="cell-muted">{{ item.notificationId }}</span>
                </td>
                <td>
                  <span class="mono-link">{{ item.caseId }}</span>
                  <span class="cell-muted">{{ item.caseSubject }}</span>
                </td>
                <td>{{ item.recipient }}</td>
                <td>{{ item.sentAt }}</td>
                <td><span class="status-tag" :class="deliveryTone(item.deliveryStatus)">{{ label(item.deliveryStatus) }}</span></td>
              </tr>
            </tbody>
          </table>
        </div>
        <footer class="pagination">Page {{ pagination.page }} / {{ pagination.totalPages || 1 }} · {{ pagination.totalCount }} notifications</footer>
      </section>

      <div v-if="selected || detailLoading" class="drawer-backdrop" @click.self="closeNotification">
        <aside class="outbox-drawer" aria-label="Compliance notice detail">
          <header class="drawer-header">
            <div>
              <h2>{{ selected?.notificationId || "Notice Detail" }}</h2>
              <p>{{ selected?.type || "Loading notification" }}</p>
            </div>
            <button class="drawer-close" type="button" aria-label="Close notice detail" @click="closeNotification">x</button>
          </header>

          <div v-if="detailLoading" class="state-block">Loading notification...</div>
          <div v-else-if="selected" class="drawer-body">
            <section class="drawer-section">
              <h3>Notice Summary</h3>
              <dl class="definition-grid">
                <div><dt>Type</dt><dd>{{ selected.type }}</dd></div>
                <div><dt>Decision</dt><dd>{{ selected.decision }} by {{ selected.decisionBy }} on {{ selected.decidedAt }}</dd></div>
                <div><dt>Related Case</dt><dd>{{ selected.caseId }} · {{ selected.caseSubject }}</dd></div>
                <div><dt>Delivery</dt><dd>{{ label(selected.deliveryStatus) }}</dd></div>
              </dl>
            </section>

            <section class="drawer-section">
              <h3>Recipient</h3>
              <p>{{ selected.recipient }}</p>
            </section>

            <section class="drawer-section">
              <h3>Notice Body</h3>
              <p class="outbox-body">{{ selected.body }}</p>
            </section>
          </div>
        </aside>
      </div>
    </div>
  </AdminShellLayout>
</template>

<script setup lang="ts">
import AdminShellLayout from "@/layouts/AdminShellLayout.vue";
import { useComplianceOutbox } from "@/features/compliance/useComplianceOutbox";

const { filters, loading, detailLoading, errorMessage, notifications, selected, pagination, load, openNotification, closeNotification, updateFilter, toggleSort } = useComplianceOutbox();

function label(value: string | undefined): string {
  return (value || "").replaceAll("_", " ");
}

function deliveryTone(status: string | undefined): string {
  if (status === "delivered") return "status-tag--success";
  if (status === "failed") return "status-tag--danger";
  return "status-tag--warning";
}

function resetFilters(): void {
  updateFilter({ type: undefined, deliveryStatus: undefined });
}
</script>

<style scoped>
.compliance-state--error {
  align-items: start;
}

.compliance-state--error strong {
  color: var(--danger-700);
}

.filter-bar input:disabled,
.filter-bar select:disabled {
  background: var(--ink-50);
  color: var(--ink-400);
  cursor: not-allowed;
}

.outbox-body {
  white-space: pre-line;
}

.outbox-reset {
  min-width: 68px;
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
</style>
