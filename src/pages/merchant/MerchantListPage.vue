<template>
  <AdminShellLayout>
    <div class="workspace-stack merchant-page" data-testid="merchant-list-page">
      <section v-if="summary" class="summary-strip">
        <article class="summary-card primary">
          <div class="summary-label">Active merchants</div>
          <div class="summary-main">
            <div class="summary-value">{{ summary.activeCount }}</div>
            <span class="summary-signal">{{ summary.inactiveCount }} watch</span>
          </div>
          <div class="summary-stats">
            <div class="summary-stat">
              <div class="summary-stat-label">Directory</div>
              <div class="summary-stat-value">{{ summary.totalCount }} merchants tracked</div>
            </div>
          </div>
        </article>
        <article class="summary-card warn">
          <div class="summary-label">Renewal follow-up</div>
          <div class="summary-main">
            <div class="summary-value">{{ summary.renewalFollowUpCount ?? summary.onboardingCount }}</div>
            <span class="summary-signal">{{ summary.renewalFollowUpCount ?? summary.onboardingCount }} due in 7d</span>
          </div>
          <div class="summary-stats">
            <div class="summary-stat">
              <div class="summary-stat-label">Follow-up</div>
              <div class="summary-stat-value">{{ summary.onboardingCount }} onboarding</div>
            </div>
          </div>
        </article>
        <article class="summary-card info">
          <div class="summary-label">Service watch</div>
          <div class="summary-main">
            <div class="summary-value">{{ summary.serviceWatchCount ?? summary.inactiveCount }}</div>
            <span class="summary-signal">{{ summary.serviceWatchCount ?? summary.inactiveCount }} complaints</span>
          </div>
          <div class="summary-stats">
            <div class="summary-stat">
              <div class="summary-stat-label">Service</div>
              <div class="summary-stat-value">{{ summary.inactiveCount }} paused</div>
            </div>
          </div>
        </article>
        <article class="summary-card danger">
          <div class="summary-label">VASP handoff</div>
          <div class="summary-main">
            <div class="summary-value">{{ summary.vaspHandoffCount ?? 0 }}</div>
            <span class="summary-signal">{{ summary.vaspHandoffCount ?? 0 }} handoff</span>
          </div>
          <div class="summary-stats">
            <div class="summary-stat">
              <div class="summary-stat-label">Overview</div>
              <div class="summary-stat-value">{{ summary.overviewSummary || "Regulated VASP watch" }}</div>
            </div>
          </div>
        </article>
      </section>

      <section class="panel filter-stage">
        <div class="view-strip">
          <button
            v-for="option in primaryViewChips"
            :key="option.key"
            class="view-chip"
            :class="{ active: option.active }"
            type="button"
            @click="applyPrimaryView(option)"
          >
            {{ option.label }}
          </button>
        </div>

        <form class="merchant-filter-form" @submit.prevent="submitFilters($event.target as HTMLFormElement)">
          <div class="filter-grid merchant-filter-grid">
            <label class="search-field">
              <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="m21 21-4.35-4.35m1.85-5.15a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z"></path></svg>
              <input data-testid="merchant-filter-keyword" class="form-input" name="keyword" :value="filters.keyword" placeholder="Search merchant, owner, segment">
            </label>
            <select data-testid="merchant-filter-status" class="form-select" name="status" :value="filters.status">
              <option value="">Status</option>
              <option v-for="option in filterOptions?.statuses || []" :key="option.code" :value="option.code">{{ option.label }}</option>
            </select>
            <select data-testid="merchant-filter-type" class="form-select" name="merchantType" :value="filters.merchantType">
              <option value="">Segment</option>
              <option v-for="option in filterOptions?.merchantTypes || []" :key="option.code" :value="option.code">{{ option.label }}</option>
            </select>
            <select data-testid="merchant-filter-watch" class="form-select" name="watchBucket" :value="filters.watchBucket">
              <option value="">Renewal</option>
              <option v-for="option in filterOptions?.watchBuckets || []" :key="option.code" :value="option.code">{{ option.label }}</option>
            </select>
            <div class="filter-placeholder" aria-hidden="true">Owner</div>
            <div class="filter-placeholder" aria-hidden="true">Region</div>
            <button class="btn btn-secondary" data-testid="merchant-filter-advanced" type="button" @click="toggleAdvanced">
              {{ advancedOpen ? "Hide advanced" : "Advanced" }}
            </button>
          </div>

          <div class="advanced-panel merchant-advanced-panel" :class="{ visible: advancedOpen }">
            <div class="advanced-grid merchant-advanced-grid">
              <input class="form-input" disabled placeholder="Owner filter pending canonical feed">
              <input class="form-input" disabled placeholder="Region filter pending canonical feed">
              <div class="advanced-note">
                <div class="advanced-note-label">Queue lens</div>
                <div class="advanced-note-value">{{ currentQueueHint }}</div>
              </div>
              <div class="advanced-note">
                <div class="advanced-note-label">Operations scope</div>
                <div class="advanced-note-value">{{ currentViewLabel }}</div>
              </div>
              <button data-testid="merchant-filter-reset" class="btn btn-secondary" type="button" @click="resetFilters">Reset filters</button>
              <button data-testid="merchant-filter-apply" class="btn btn-secondary" type="submit">Apply filters</button>
            </div>
          </div>
        </form>
      </section>

      <section class="panel queue-stage">
        <div class="panel-head">
          <strong>Merchant queue</strong>
          <div class="panel-meta">{{ page?.total || 0 }} items</div>
        </div>
        <div class="queue-headline">
          <div class="queue-inline">
            <span class="panel-chip info">Operations</span>
            <span class="panel-chip warn">{{ currentViewLabel }}</span>
          </div>
          <div class="queue-inline">
            <span class="panel-chip subtle">{{ currentQueueHint }}</span>
          </div>
        </div>

        <div v-if="loading && !page" class="panel-body">
          <div class="panel-loading-skeleton" aria-hidden="true">
            <div class="skeleton-row">
              <span class="skeleton-line short"></span>
              <span class="skeleton-line medium"></span>
            </div>
            <div class="skeleton-table">
              <div v-for="index in 5" :key="index" class="skeleton-table-row merchant-skeleton-row">
                <span class="skeleton-line short"></span>
                <span class="skeleton-line long"></span>
                <span class="skeleton-chip"></span>
                <span class="skeleton-line short"></span>
                <span class="skeleton-line short"></span>
                <span class="skeleton-line short"></span>
                <span class="skeleton-line short"></span>
                <span class="skeleton-line medium"></span>
                <span class="skeleton-line long"></span>
                <span class="skeleton-chip"></span>
              </div>
            </div>
          </div>
        </div>

        <template v-else>
          <div class="table-wrap">
            <div class="table-shell table-scroll">
              <table class="table merchant-table">
                <thead>
                  <tr>
                    <th>Updated</th>
                    <th>Merchant</th>
                    <th>Status</th>
                    <th>Segment</th>
                    <th>AUC</th>
                    <th>Renewal</th>
                    <th>Service</th>
                    <th>Owner</th>
                    <th>Context</th>
                    <th class="action-sticky">Open</th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="item in page?.records || []"
                    :key="item.id"
                    :class="merchantRowClass(item)"
                    :data-testid="`merchant-row-${item.code || item.id}`"
                  >
                    <td>
                      <div class="timestamp-stack">
                        <div class="timestamp-date">{{ formatDateLabel(item.updatedAt) }}</div>
                        <div class="timestamp-time">{{ formatTimeLabel(item.updatedAt) }}</div>
                      </div>
                    </td>
                    <td>
                      <div class="cell-stack">
                        <div class="cell-primary">{{ item.rowTitle || item.merchantName || "-" }}</div>
                        <div class="cell-muted">{{ item.rowSummary || "Merchant directory record" }}</div>
                        <div class="cell-meta-inline">
                          <span class="table-code">{{ item.code || "Code pending" }}</span>
                        </div>
                      </div>
                    </td>
                    <td><span class="stage-pill" :class="merchantStatusClass(item.statusLabel)">{{ item.statusLabel || "-" }}</span></td>
                    <td>{{ item.merchantTypeLabel || "-" }}</td>
                    <td>
                      <div class="cell-primary auc-pending">Feed pending</div>
                      <div class="cell-muted">Asset snapshot not wired</div>
                    </td>
                    <td>
                      <span class="stage-pill" :class="renewalStatusClass(item)">{{ renewalLabel(item) }}</span>
                    </td>
                    <td>
                      <span class="stage-pill" :class="serviceStatusClass(item)">{{ serviceLabel(item) }}</span>
                    </td>
                    <td>
                      <span class="owner-chip unassigned">
                        <span class="owner-dot"></span>
                        Unassigned
                      </span>
                    </td>
                    <td>
                      <div class="cell-primary">{{ item.onboardingStatusLabel || "No onboarding case" }}</div>
                      <div class="cell-muted">{{ item.onboardingSummary || item.rowSummary || "No linked onboarding case on record." }}</div>
                    </td>
                    <td class="action-sticky">
                      <RouterLink class="btn btn-secondary btn-sm" :data-testid="`merchant-open-${item.code || item.id}`" :to="toDetailRoute(item.id)">
                        Open
                      </RouterLink>
                    </td>
                  </tr>
                  <tr v-if="!(page?.records || []).length">
                    <td colspan="10">
                      <div class="state-card">
                        <strong>No merchants matched the current filters</strong>
                        <p>Reset the search or switch the view to return to the full merchant query queue.</p>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div class="pagination-bar">
            <div class="pagination-meta">{{ pageRangeLabel }}</div>
            <div class="pagination-controls">
              <label class="page-size">
                <span>Rows</span>
                <select class="form-select form-select-sm" :value="String(filters.pageSize)" @change="setPageSize(Number(($event.target as HTMLSelectElement).value))">
                  <option value="5">5</option>
                  <option value="10">10</option>
                  <option value="20">20</option>
                </select>
              </label>
              <div class="page-nav">
                <button class="page-btn" type="button" :disabled="(page?.pageNum || 1) <= 1" @click="goToPage((page?.pageNum || 1) - 1)">Prev</button>
                <button class="page-btn active" type="button">{{ page?.pageNum || 1 }}</button>
                <button class="page-btn" type="button" :disabled="(page?.pageNum || 1) >= (page?.pages || 1)" @click="goToPage((page?.pageNum || 1) + 1)">Next</button>
              </div>
            </div>
          </div>
        </template>
      </section>

      <section v-if="(page?.records || []).length" class="chart-grid merchant-chart-grid">
        <article class="chart-panel">
          <div class="panel-head">
            <div class="chart-title">Segment mix</div>
            <span class="chart-chip">Current</span>
          </div>
          <EChartStage :option="statusMixOption" />
        </article>

        <article class="chart-panel">
          <div class="panel-head">
            <div class="chart-title">Retention watch</div>
            <span class="chart-chip">30d</span>
          </div>
          <EChartStage :option="onboardingMixOption" />
        </article>
      </section>
    </div>
  </AdminShellLayout>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent } from "vue";
import type { EChartsOption } from "echarts";
import { RouterLink } from "vue-router";
import AdminShellLayout from "@/layouts/AdminShellLayout.vue";
import { useMerchantList } from "@/features/merchant/useMerchantList";
import { formatDateTime } from "@/utils/format";

const EChartStage = defineAsyncComponent(() => import("@/components/common/EChartStage.vue"));
const { loading, summary, filterOptions, page, filters, advancedOpen, setView, submitFilters, goToPage, setPageSize, resetFilters, toggleAdvanced, toDetailRoute, applyFilters } = useMerchantList();

interface PrimaryViewChip {
  key: string;
  label: string;
  active: boolean;
  patch: Record<string, string | number>;
}

const currentViewLabel = computed(() => {
  if (filters.value.watchBucket === "SERVICE_WATCH") {
    return "At risk";
  }
  if (filters.value.watchBucket === "RENEWAL_FOLLOW_UP") {
    return "Renewal";
  }
  if (filters.value.watchBucket === "VASP_HANDOFF") {
    return "VASP";
  }
  return "Active";
});

const primaryViewChips = computed<PrimaryViewChip[]>(() => {
  const watchBucket = filters.value.watchBucket || "";
  return [
    {
      key: "active",
      label: "Active",
      active: filters.value.view === "ACTIVE" && !watchBucket,
      patch: {
        pageNum: 1,
        view: "ACTIVE",
        watchBucket: "",
        status: "",
        merchantType: "",
        keyword: ""
      }
    },
    {
      key: "at-risk",
      label: "At risk",
      active: watchBucket === "SERVICE_WATCH",
      patch: {
        pageNum: 1,
        view: "ALL",
        watchBucket: "SERVICE_WATCH",
        status: "",
        merchantType: "",
        keyword: ""
      }
    },
    {
      key: "renewal",
      label: "Renewal",
      active: watchBucket === "RENEWAL_FOLLOW_UP",
      patch: {
        pageNum: 1,
        view: "ALL",
        watchBucket: "RENEWAL_FOLLOW_UP",
        status: "",
        merchantType: "",
        keyword: ""
      }
    },
    {
      key: "vasp",
      label: "VASP",
      active: watchBucket === "VASP_HANDOFF",
      patch: {
        pageNum: 1,
        view: "ALL",
        watchBucket: "VASP_HANDOFF",
        status: "",
        merchantType: "",
        keyword: ""
      }
    }
  ];
});

const currentQueueHint = computed(() => {
  if (filters.value.watchBucket) {
    if (filters.value.watchBucket === "SERVICE_WATCH") {
      return "Service watch";
    }
    if (filters.value.watchBucket === "RENEWAL_FOLLOW_UP") {
      return "Renewal watch";
    }
    if (filters.value.watchBucket === "VASP_HANDOFF") {
      return "VASP handoff";
    }
  }
  if (filters.value.status) {
    const matched = (filterOptions.value?.statuses || []).find((option) => option.code === filters.value.status);
    return matched?.label || "Merchant watch";
  }
  return "Current merchant operations";
});

const pageRangeLabel = computed(() => {
  const currentPage = page.value?.pageNum || 1;
  const pageSize = page.value?.pageSize || filters.value.pageSize || 10;
  const total = page.value?.total || 0;
  if (!total) {
    return "0 of 0";
  }
  const start = (currentPage - 1) * pageSize + 1;
  const end = Math.min(currentPage * pageSize, total);
  return `${start}-${end} of ${total}`;
});

const statusMixOption = computed<EChartsOption>(() => {
  const buckets = buildBuckets((page.value?.records || []).map((item) => item.merchantTypeLabel || "Unknown"));
  return {
    tooltip: { trigger: "axis" },
    grid: { left: 18, right: 18, top: 24, bottom: 20, containLabel: true },
    xAxis: {
      type: "category",
      data: buckets.map((item) => item.label),
      axisTick: { show: false },
      axisLine: { lineStyle: { color: "#d7e1ee" } },
      axisLabel: { color: "#64748b", fontSize: 11 }
    },
    yAxis: {
      type: "value",
      splitLine: { lineStyle: { color: "#edf2f7" } },
      axisLabel: { color: "#94a3b8", fontSize: 11 }
    },
    series: [
      {
        type: "bar",
        data: buckets.map((item) => item.value),
        barMaxWidth: 36,
        itemStyle: {
          color: "#0b5cad",
          borderRadius: [10, 10, 0, 0]
        }
      }
    ]
  };
});

const onboardingMixOption = computed<EChartsOption>(() => {
  const buckets = buildBuckets((page.value?.records || []).map((item) => item.onboardingStatusLabel || "No onboarding case"));
  return {
    tooltip: { trigger: "axis" },
    grid: { left: 18, right: 18, top: 24, bottom: 20, containLabel: true },
    xAxis: {
      type: "category",
      data: buckets.map((item) => item.label),
      axisTick: { show: false },
      axisLine: { lineStyle: { color: "#d7e1ee" } },
      axisLabel: { color: "#64748b", fontSize: 11 }
    },
    yAxis: {
      type: "value",
      splitLine: { lineStyle: { color: "#edf2f7" } },
      axisLabel: { color: "#94a3b8", fontSize: 11 }
    },
    series: [
      {
        type: "bar",
        data: buckets.map((item) => item.value),
        barMaxWidth: 36,
        itemStyle: {
          color: "#0f766e",
          borderRadius: [10, 10, 0, 0]
        }
      }
    ]
  };
});

function buildBuckets(labels: string[]): Array<{ label: string; value: number }> {
  const counts = new Map<string, number>();
  for (const label of labels) {
    counts.set(label, (counts.get(label) || 0) + 1);
  }
  return Array.from(counts.entries()).map(([label, value]) => ({ label, value }));
}

function formatDateLabel(value?: string): string {
  if (!value) {
    return "-";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return `${date.toLocaleString("en-US", { month: "short" })} ${String(date.getDate()).padStart(2, "0")}`;
}

function formatTimeLabel(value?: string): string {
  if (!value) {
    return "-";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return formatDateTime(value);
  }
  return date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  });
}

function merchantStatusClass(value?: string): string {
  const normalized = (value || "").toLowerCase();
  if (normalized.includes("active")) {
    return "success";
  }
  if (normalized.includes("frozen") || normalized.includes("cancelled")) {
    return "decision";
  }
  return "supplements";
}

function renewalLabel(item: {
  onboardingStatusLabel?: string;
}): string {
  const status = (item.onboardingStatusLabel || "").toLowerCase();
  if (status.includes("supplement")) {
    return "Follow up";
  }
  if (status.includes("review") || status.includes("collect")) {
    return "In review";
  }
  if (status.includes("approved") || status.includes("verified")) {
    return "Clear";
  }
  return "No case";
}

function renewalStatusClass(item: { onboardingStatusLabel?: string }): string {
  const label = renewalLabel(item).toLowerCase();
  if (label.includes("follow")) {
    return "warning";
  }
  if (label.includes("review")) {
    return "info";
  }
  if (label.includes("clear")) {
    return "success";
  }
  return "supplements";
}

function serviceLabel(item: {
  statusLabel?: string;
  onboardingStatusLabel?: string;
}): string {
  const merchantStatus = (item.statusLabel || "").toLowerCase();
  const onboardingStatus = (item.onboardingStatusLabel || "").toLowerCase();
  if (merchantStatus.includes("inactive") || merchantStatus.includes("frozen") || merchantStatus.includes("cancelled")) {
    return "Watch";
  }
  if (onboardingStatus.includes("review") || onboardingStatus.includes("supplement") || onboardingStatus.includes("collect")) {
    return "Onboarding";
  }
  return "Stable";
}

function serviceStatusClass(item: { statusLabel?: string; onboardingStatusLabel?: string }): string {
  const label = serviceLabel(item).toLowerCase();
  if (label.includes("watch")) {
    return "decision";
  }
  if (label.includes("onboarding")) {
    return "info";
  }
  return "success";
}

function merchantRowClass(item: {
  statusLabel?: string;
  onboardingStatusLabel?: string;
  onboardingSummary?: string;
}): string {
  const merchantStatus = (item.statusLabel || "").toLowerCase();
  const onboarding = `${item.onboardingStatusLabel || ""} ${item.onboardingSummary || ""}`.toLowerCase();
  if (
    onboarding.includes("blocked")
    || onboarding.includes("overdue")
    || merchantStatus.includes("suspend")
  ) {
    return "danger";
  }
  if (
    onboarding.includes("supplement")
    || onboarding.includes("review")
    || onboarding.includes("need")
    || merchantStatus.includes("frozen")
    || merchantStatus.includes("cancel")
  ) {
    return "warning";
  }
  if (merchantStatus.includes("active")) {
    return "row-focus";
  }
  return "";
}

async function applyPrimaryView(option: PrimaryViewChip): Promise<void> {
  await applyFilters(option.patch);
}
</script>
