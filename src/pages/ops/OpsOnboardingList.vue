<template>
  <AdminShellLayout>
    <div class="workbench-page" data-testid="ops-onboarding-list-page">
      <header class="page-header">
        <div class="page-header__main">
          <p class="page-eyebrow">Merchant Onboarding</p>
          <h1 class="page-title">Merchant Onboarding Queue</h1>
          <p class="page-subtitle">{{ defaultVisibilityRule }}</p>
        </div>
        <button class="btn btn-primary" type="button" @click="load">Refresh</button>
      </header>

    <section class="queue-count-strip" aria-label="Merchant onboarding counts">
      <span>Total {{ summary.total }}</span>
      <span>Blocked {{ summary.blocked }}</span>
      <span>Supplements {{ summary.supplements }}</span>
      <span>Handoff ready {{ summary.handoffPending }}</span>
    </section>

    <section class="filter-bar filter-bar--queue onboarding-filter-grid" aria-label="Onboarding filters">
      <label>
        <span>Search</span>
        <input :value="filters.search" placeholder="Application, merchant, KYB case" @change="updateFilters({ search: ($event.target as HTMLInputElement).value })">
      </label>
      <label>
        <span>Provider-neutral state</span>
        <select :value="filters.providerNeutralState" @change="updateFilters({ providerNeutralState: ($event.target as HTMLSelectElement).value })">
          <option v-for="option in providerNeutralStateOptions" :key="option.code" :value="option.code">{{ option.label }}</option>
        </select>
      </label>
      <label>
        <span>Responsibility</span>
        <select :value="filters.responsibilityParty" @change="updateFilters({ responsibilityParty: ($event.target as HTMLSelectElement).value })">
          <option value="all">All owners</option>
          <option v-for="option in filterOptions.responsibilityPartyOptions" :key="option.code" :value="option.code">{{ label(option.label) }}</option>
        </select>
      </label>
      <label>
        <span>SLA</span>
        <select :value="filters.slaState" @change="updateFilters({ slaState: ($event.target as HTMLSelectElement).value })">
          <option value="all">All SLA states</option>
          <option v-for="option in filterOptions.slaStateOptions" :key="option.code" :value="option.code">{{ label(option.label) }}</option>
        </select>
      </label>
      <label>
        <span>Assignee</span>
        <select :value="filters.assignee" @change="updateFilters({ assignee: ($event.target as HTMLSelectElement).value })">
          <option value="all">All assignees</option>
          <option v-for="option in filterOptions.assigneeOptions" :key="option.code" :value="option.code">{{ option.label }}</option>
        </select>
      </label>
      <label>
        <span>Reviewer</span>
        <select :value="filters.reviewer" @change="updateFilters({ reviewer: ($event.target as HTMLSelectElement).value })">
          <option value="all">All reviewers</option>
          <option v-for="option in filterOptions.reviewerOptions" :key="option.code" :value="option.code">{{ option.label }}</option>
        </select>
      </label>
      <label class="checkbox-label">
        <input type="checkbox" :checked="filters.blockingOnly" @change="updateFilters({ blockingOnly: ($event.target as HTMLInputElement).checked })">
        Blocking only
      </label>
      <label class="checkbox-label">
        <input type="checkbox" :checked="filters.includeTerminal" @change="updateFilters({ includeTerminal: ($event.target as HTMLInputElement).checked })">
        Include terminal
      </label>
      <label class="checkbox-label">
        <input type="checkbox" :checked="filters.includeHandedOff" @change="updateFilters({ includeHandedOff: ($event.target as HTMLInputElement).checked })">
        Include handed-off
      </label>
    </section>

    <section class="table-wrap">
      <div v-if="loading" class="state-block">Loading onboarding applications...</div>
      <div v-else-if="errorMessage" class="state-block state-block--error">
        {{ errorMessage }}
        <button class="btn btn-secondary btn-sm" type="button" @click="load">Retry</button>
      </div>
      <div v-else-if="!records.length" class="state-block">No onboarding applications match the current filters.</div>
      <div v-else class="table-scroll">
        <table class="data-table data-table--interactive">
          <thead>
            <tr>
              <th>Merchant</th>
              <th>Type</th>
              <th>Case</th>
              <th>Provider-neutral state</th>
              <th>Owner</th>
              <th>SLA</th>
              <th>Handoff</th>
              <th>Blocking signal</th>
              <th>Updated</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in records" :key="item.applicationId" tabindex="0" @click="openDetail(item.applicationId)" @keydown.enter.prevent="openDetail(item.applicationId)">
              <td>
                <strong class="cell-title">{{ item.merchantName }}</strong>
                <span class="cell-muted">{{ item.applicationId }}</span>
              </td>
              <td><span class="type-tag">{{ item.merchantType }}</span></td>
              <td>
                <strong class="cell-title">{{ item.caseCode || item.applicationId }}</strong>
                <span class="cell-muted">{{ item.submittedAt }}</span>
              </td>
              <td><span class="status-tag" :class="stateTone(item.currentStage)">{{ item.currentStageLabel }}</span></td>
              <td>
                <strong class="cell-title">{{ label(item.responsibilityParty || "operations") }}</strong>
                <span class="cell-muted">{{ item.assigneeName || item.reviewerName || "Unassigned" }}</span>
              </td>
              <td>
                <strong class="cell-title">{{ label(item.slaState || "normal") }}</strong>
                <span class="cell-muted">{{ item.ageMinutes ?? 0 }} min</span>
              </td>
              <td>
                <strong class="cell-title">{{ label(item.handoffState || "not_eligible") }}</strong>
                <span class="cell-muted">{{ item.merchantManagementLinkEnabled ? "Merchant Management ref available" : "No handoff link" }}</span>
              </td>
              <td>
                <strong v-if="item.blockingSignal" class="cell-title blocking">{{ label(item.blockingSignal) }}</strong>
                <span class="cell-muted">{{ item.blockingReason || item.suggestedAction || "No active blocker" }}</span>
              </td>
              <td>{{ item.updatedAt || item.submittedAt }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <footer class="pagination">Page {{ pagination.page }} / {{ pagination.totalPages || 1 }} · {{ pagination.totalCount }} applications</footer>
    </section>
    </div>
  </AdminShellLayout>
</template>

<script setup lang="ts">
import AdminShellLayout from "@/layouts/AdminShellLayout.vue";
import { useOnboardingList } from "@/features/ops/useOnboarding";

const {
  loading,
  errorMessage,
  filters,
  records,
  summary,
  pagination,
  providerNeutralStateOptions,
  filterOptions,
  defaultVisibilityRule,
  load,
  updateFilters,
  openDetail
} = useOnboardingList();

function label(value: string): string {
  return value.replaceAll("_", " ");
}

function stateTone(value: string): string {
  if (["handoff_ready", "handed_off", "approved"].includes(value)) {
    return "status-tag--success";
  }
  if (["rejected", "blocked", "withdrawn"].includes(value)) {
    return "status-tag--danger";
  }
  if (value === "supplement_requested") {
    return "status-tag--warning";
  }
  return "status-tag--neutral";
}
</script>

<style scoped>
.queue-count-strip {
  align-items: center;
  background: var(--surface-0);
  border: 1px solid var(--ink-200);
  border-radius: 8px;
  color: var(--ink-600);
  display: flex;
  flex-wrap: wrap;
  font-size: 13px;
  font-weight: 700;
  gap: 8px;
  padding: 10px 12px;
}

.queue-count-strip span {
  border-right: 1px solid var(--ink-200);
  padding-right: 8px;
}

.queue-count-strip span:last-child {
  border-right: 0;
}

.onboarding-filter-grid {
  grid-template-columns: minmax(220px, 1.5fr) repeat(5, minmax(128px, 1fr));
}

.checkbox-label {
  align-items: center;
  flex-direction: row;
  gap: 8px;
}

.checkbox-label input {
  min-height: auto;
  width: auto;
}

.blocking {
  color: var(--danger-700);
}

.state-block--error {
  color: var(--danger-700);
}
</style>
