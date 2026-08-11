<template>
  <AdminShellLayout>
    <div class="workbench-page">
      <header class="page-header">
        <div class="page-header__main">
          <h1 class="page-title">Risk Outbox</h1>
          <p class="page-subtitle">View all adjudication notices sent from the Risk Center.</p>
        </div>
        <button class="btn btn-primary" type="button" @click="load">Refresh</button>
      </header>

      <section class="filter-bar filter-bar--queue" aria-label="Risk outbox filters">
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
            <option value="Adjudication Result">Adjudication Result</option>
            <option value="Escalation Notice">Escalation Notice</option>
            <option value="Supplement Request">Supplement Request</option>
          </select>
        </label>
        <label>
          <span>Recipient</span>
          <select :value="filters.recipient || ''" @change="updateFilter({ recipient: ($event.target as HTMLSelectElement).value || undefined })">
            <option value="">All Recipients</option>
            <option value="Risk Reviewer">Risk Reviewer</option>
            <option value="Compliance Team">Compliance Team</option>
            <option value="Unassigned">Unassigned</option>
          </select>
        </label>
        <label>
          <span>Time</span>
          <select :value="filters.timeRange || ''" @change="updateFilter({ timeRange: (($event.target as HTMLSelectElement).value || undefined) as any })">
            <option value="">All Time</option>
            <option value="today">Today</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
          </select>
        </label>
        <label class="outbox-search queue-search">
          <span>Search</span>
          <input
            :value="filters.keyword || ''"
            placeholder="Search notice, case, merchant, recipient..."
            @change="updateFilter({ keyword: ($event.target as HTMLInputElement).value || undefined })"
          />
        </label>
        <button class="btn btn-secondary outbox-reset" type="button" @click="resetFilters">Reset</button>
      </section>

      <section class="table-wrap">
        <div v-if="loading" class="state-block">Loading risk outbox...</div>
        <div v-else-if="errorMessage" class="state-block risk-state--error">
          <strong>Unable to load risk outbox.</strong>
          <span>{{ errorMessage }}</span>
        </div>
        <div v-else-if="!notifications.length" class="state-block">
          <strong>{{ hasActiveFilters ? "No matching notices" : "No notices yet" }}</strong>
          <span>{{ hasActiveFilters ? "Adjust filters or search terms to find outbox notices." : "Outbox notices will appear here when adjudication decisions are made." }}</span>
        </div>
        <div v-else class="table-scroll">
          <table class="data-table data-table--interactive">
            <thead>
              <tr>
                <th>Type</th>
                <th>Related Case</th>
                <th>Recipient</th>
                <th>Sent</th>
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
                  <span class="cell-muted">{{ item.caseMerchant }}</span>
                </td>
                <td>{{ item.recipient }}</td>
                <td>{{ item.sentAt }}</td>
                <td><span class="status-tag" :class="deliveryTone(item.deliveryStatus)">{{ label(item.deliveryStatus) }}</span></td>
              </tr>
            </tbody>
          </table>
        </div>
        <footer class="pagination">
          Page {{ pagination.page }} / {{ pagination.totalPages || 1 }} · {{ pagination.totalCount }} notifications
        </footer>
      </section>

      <div v-if="selected || detailLoading" class="drawer-backdrop" @click.self="closeDrawer">
        <aside class="outbox-drawer" aria-label="Notice detail">
          <header class="drawer-header">
            <div>
              <h2>{{ selected?.notificationId || "Notice Detail" }}</h2>
              <p>{{ selected?.type || "Loading notification" }}</p>
            </div>
            <button class="drawer-close" type="button" aria-label="Close notice detail" @click="closeDrawer">x</button>
          </header>

          <div v-if="detailLoading" class="state-block">Loading notification...</div>
          <div v-else-if="selected" class="drawer-body">
            <section class="drawer-section">
              <h3>Notice Summary</h3>
              <dl class="definition-grid">
                <div>
                  <dt>Type</dt>
                  <dd>{{ selected.type }}</dd>
                </div>
                <div>
                  <dt>Decision</dt>
                  <dd>{{ selected.decision }} by {{ selected.decisionBy }} on {{ selected.decidedAt }}</dd>
                </div>
                <div>
                  <dt>Related Case</dt>
                  <dd>{{ selected.caseId }} · {{ selected.caseMerchant }}</dd>
                </div>
                <div>
                  <dt>Delivery</dt>
                  <dd>{{ label(selected.deliveryStatus) }}</dd>
                </div>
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
import { computed } from "vue";
import AdminShellLayout from "@/layouts/AdminShellLayout.vue";
import { useRiskOutbox } from "@/features/risk/useRiskOutbox";

const {
  filters,
  loading,
  detailLoading,
  errorMessage,
  notifications,
  selected,
  pagination,
  load,
  openNotification,
  updateFilter
} = useRiskOutbox();
const hasActiveFilters = computed(() => Boolean(filters.type || filters.deliveryStatus || filters.recipient || filters.timeRange || filters.keyword));

function closeDrawer(): void {
  selected.value = null;
}

function resetFilters(): void {
  updateFilter({ type: undefined, deliveryStatus: undefined, recipient: undefined, timeRange: undefined, keyword: undefined });
}

function label(value: string | undefined): string {
  return (value || "").replaceAll("_", " ");
}

function deliveryTone(status: string | undefined): string {
  if (status === "delivered") {
    return "status-tag--success";
  }
  if (status === "failed") {
    return "status-tag--danger";
  }
  return "status-tag--warning";
}
</script>

<style scoped>
.risk-state--error {
  align-items: start;
}

.risk-state--error strong {
  color: var(--danger-700);
}

.outbox-search {
  min-width: min(360px, 100%);
}

.outbox-reset {
  min-width: 68px;
}

.outbox-body {
  white-space: pre-line;
}

</style>
