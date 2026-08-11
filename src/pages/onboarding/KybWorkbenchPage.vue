<template>
  <AdminShellLayout>
    <div class="workspace-stack kyb-workbench-page" data-testid="kyb-workbench-page">
      <section class="summary-strip">
        <article v-for="card in summaryCards" :key="card.label" class="summary-card" :class="card.tone">
          <div class="summary-label">{{ card.label }}</div>
          <div class="summary-main">
            <div class="summary-value">{{ card.value }}</div>
            <span class="summary-signal">{{ card.signal }}</span>
          </div>
          <div class="summary-stats">
            <div v-for="stat in card.stats" :key="stat.label" class="summary-stat">
              <div class="summary-stat-label">{{ stat.label }}</div>
              <div class="summary-stat-value">{{ stat.value }}</div>
            </div>
          </div>
        </article>
      </section>

      <section class="panel filter-stage">
        <div class="view-strip">
          <button
            v-for="option in caseViews"
            :key="option.code"
            class="view-chip"
            :class="{ active: caseFilters.view === option.code }"
            type="button"
            @click="setCaseView(option.code)"
          >
            {{ option.label }}
          </button>
        </div>

        <form class="filter-stage-form" @submit.prevent="submitCaseFilters($event.target as HTMLFormElement)">
          <input type="hidden" name="view" :value="caseFilters.view">
          <div class="filter-grid filter-grid-workbench">
            <label class="search-field">
              <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="m21 21-4.35-4.35m1.85-5.15a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z"></path></svg>
              <input class="form-input" name="merchantName" :value="caseFilters.merchantName" placeholder="Search review, merchant, owner">
            </label>
            <select class="form-select" name="currentStage" :value="caseFilters.currentStage">
              <option value="">Stage</option>
              <option v-for="option in caseFilterOptions?.currentStages || []" :key="option.code" :value="option.code">{{ option.label }}</option>
            </select>
            <select class="form-select" name="priorityLevel" :value="caseFilters.priorityLevel">
              <option value="">Priority</option>
              <option v-for="option in caseFilterOptions?.priorityLevels || []" :key="option.code" :value="option.code">{{ option.label }}</option>
            </select>
            <select class="form-select" name="slaState" :value="caseFilters.slaState">
              <option value="">SLA</option>
              <option v-for="option in caseFilterOptions?.slaStates || []" :key="option.code" :value="option.code">{{ option.label }}</option>
            </select>
            <select class="form-select" name="assignedRole" :value="caseFilters.assignedRole">
              <option value="">Role</option>
              <option v-for="option in caseFilterOptions?.assignedRoles || []" :key="option.code" :value="option.code">{{ option.label }}</option>
            </select>
            <select class="form-select" name="decisionStatus" :value="caseFilters.decisionStatus">
              <option value="">Decision</option>
              <option v-for="option in caseFilterOptions?.decisionStatuses || []" :key="option.code" :value="option.code">{{ option.label }}</option>
            </select>
            <button class="btn btn-secondary" data-testid="kyb-case-filter-advanced" type="button" @click="caseAdvancedOpen = !caseAdvancedOpen">
              {{ caseAdvancedOpen ? "Hide advanced" : "Advanced" }}
            </button>
          </div>

          <div class="advanced-panel" :class="{ visible: caseAdvancedOpen }">
            <div class="advanced-grid workbench-advanced-grid">
              <select class="form-select" name="processingStatus" :value="caseFilters.processingStatus">
                <option value="">Processing</option>
                <option v-for="option in caseFilterOptions?.processingStatuses || []" :key="option.code" :value="option.code">{{ option.label }}</option>
              </select>
              <input class="form-input" name="ownerKeyword" :value="caseFilters.ownerKeyword" placeholder="Owner">
              <input class="form-input" data-testid="kyb-case-filter-case-no" name="caseNo" :value="caseFilters.caseNo" placeholder="Review / case no">
              <input class="form-input" name="providerCode" :value="caseFilters.providerCode" placeholder="Provider code">
              <div class="advanced-note">
                <div class="advanced-note-label">Current queue</div>
                <div class="advanced-note-value">{{ queueHint }}</div>
              </div>
              <button class="btn btn-secondary" data-testid="kyb-case-filter-reset" type="button" @click="resetCaseFilters">Reset</button>
              <button class="btn btn-secondary" data-testid="kyb-case-filter-apply" type="submit">Apply filters</button>
            </div>
          </div>
        </form>
      </section>

      <section class="panel queue-stage">
        <div class="panel-head">
          <strong>Onboarding queue</strong>
          <div class="panel-meta">{{ queuePanelMeta }}</div>
        </div>

        <div class="queue-headline">
          <div class="queue-inline">
            <span class="panel-chip info">Operations</span>
            <span class="panel-chip warn">{{ queueModeLabel }}</span>
          </div>
          <div class="queue-inline">
            <span class="panel-chip subtle">{{ queueHint }}</span>
          </div>
        </div>

        <div v-if="loading" class="panel-body">
          <div class="panel-loading-skeleton" aria-hidden="true">
            <div class="skeleton-row">
              <span class="skeleton-line short"></span>
              <span class="skeleton-line medium"></span>
            </div>
            <div class="skeleton-table">
              <div v-for="index in 5" :key="index" class="skeleton-table-row">
                <span class="skeleton-line short"></span>
                <span class="skeleton-line medium"></span>
                <span class="skeleton-line long"></span>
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
              <table class="table kyb-table">
                <thead>
                  <tr>
                    <th>Submitted</th>
                    <th>Review</th>
                    <th>Merchant</th>
                    <th>Stage</th>
                    <th>Priority</th>
                    <th>SLA</th>
                    <th>Owner</th>
                    <th>Context</th>
                    <th class="action-sticky">Open</th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="item in casePage?.records || []"
                    :key="item.id"
                    :class="caseRowClass(item)"
                    :data-testid="`kyb-case-row-${item.caseNo || item.id}`"
                  >
                    <td>{{ formatDateTime(item.submittedAt) }}</td>
                    <td>
                      <div class="cell-primary">{{ item.rowTitle || item.reviewId || item.caseNo || item.id }}</div>
                      <div v-if="item.caseNo" class="cell-meta-inline">
                        <span class="table-code">{{ item.caseNo }}</span>
                      </div>
                    </td>
                    <td>{{ item.merchantName || "-" }}</td>
                    <td><span class="stage-pill" :class="stagePillClass(item.currentStageLabel || item.processingStatusLabel)">{{ item.currentStageLabel || item.processingStatusLabel || "-" }}</span></td>
                    <td><span class="priority-pill" :class="priorityPillClass(item.priorityLevelLabel)">{{ item.priorityLevelLabel || "-" }}</span></td>
                    <td><span class="sla-pill" :class="slaPillClass(item.slaStateLabel)">{{ item.slaStateLabel || "-" }}</span></td>
                    <td>
                      <span class="owner-chip" :class="{ unassigned: !item.owner || item.owner === '-' }">
                        <span class="owner-dot"></span>
                        {{ item.owner || "Unassigned" }}
                      </span>
                    </td>
                    <td>
                      <div class="cell-primary">{{ item.decisionStatusLabel || item.processingStatusLabel || "-" }}</div>
                      <div class="cell-muted">{{ item.rowSummary || "Current onboarding context" }}</div>
                    </td>
                    <td class="action-sticky">
                      <button class="btn btn-secondary btn-sm" :data-testid="`kyb-case-open-${item.caseNo || item.id}`" type="button" @click="goCaseDetail(item.id)">Open</button>
                    </td>
                  </tr>
                  <tr v-if="!(casePage?.records || []).length">
                    <td colspan="9">
                      <div class="state-card">
                        <strong>No KYB cases matched the current filters</strong>
                        <p>Adjust the queue view or filters to surface the cases that need operator attention.</p>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
          <div class="pagination-bar">
            <div class="pagination-meta">Page {{ casePage?.pageNum || 1 }} of {{ casePage?.pages || 1 }}</div>
            <div class="pagination-controls">
              <div class="page-nav">
                <button class="page-btn" type="button" :disabled="(casePage?.pageNum || 1) <= 1" @click="goToCasePage((casePage?.pageNum || 1) - 1)">Prev</button>
                <button class="page-btn active" type="button">{{ casePage?.pageNum || 1 }}</button>
                <button class="page-btn" type="button" :disabled="(casePage?.pageNum || 1) >= (casePage?.pages || 1)" @click="goToCasePage((casePage?.pageNum || 1) + 1)">Next</button>
              </div>
            </div>
          </div>
        </template>
      </section>

      <section v-if="workbenchCharts.length" class="chart-grid">
        <article v-for="chart in workbenchCharts" :key="chart.title" class="chart-panel">
          <div class="panel-head">
            <div class="chart-title">{{ chart.title }}</div>
            <span class="chart-chip">{{ chart.chip }}</span>
          </div>
          <EChartStage :option="chart.option" />
        </article>
      </section>
    </div>
  </AdminShellLayout>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, ref } from "vue";
import type { EChartsOption } from "echarts";
import { useRouter } from "vue-router";
import AdminShellLayout from "@/layouts/AdminShellLayout.vue";
import { useKybWorkbench } from "@/features/kyb-workbench/useKybWorkbench";
import { formatDateTime } from "@/utils/format";

const EChartStage = defineAsyncComponent(() => import("@/components/common/EChartStage.vue"));
const router = useRouter();
const caseAdvancedOpen = ref(false);
const {
  loading,
  caseFilters,
  caseSummary,
  caseFilterOptions,
  casePage,
  submitCaseFilters,
  goToCasePage,
  resetCaseFilters
} = useKybWorkbench();

const caseViews = computed(() => caseFilterOptions.value?.views || []);
const queueModeLabel = computed(() => caseViews.value.find((option) => option.code === caseFilters.value.view)?.label || "Pending");
const queueHint = computed(() => "Current onboarding operations");

const queuePanelMeta = computed(() => `${casePage.value?.total || 0} active cases`);

const workbenchCharts = computed(() => {
  return [
    {
      title: "Stage mix",
      chip: "Current",
      option: buildBucketChart(caseSummary.value?.stageBuckets || [], "#2563eb")
    },
    {
      title: "SLA watch",
      chip: "7d",
      option: buildBucketChart(caseSummary.value?.slaBuckets || [], "#b45309")
    }
  ].filter((item) => hasBucketValues(item.option));
});

const summaryCards = computed(() => {
  return [
    {
      label: "Pending review",
      value: caseSummary.value?.pendingReview || 0,
      signal: `${Math.max((caseSummary.value?.pendingReview || 0) - (caseSummary.value?.supplements || 0), 0)} new`,
      tone: "primary",
      stats: [
        { label: "Supplements", value: caseSummary.value?.supplements || 0 },
        { label: "Decision due", value: caseSummary.value?.decisionDue || 0 }
      ]
    },
    {
      label: "Near SLA",
      value: caseSummary.value?.nearSla || 0,
      signal: `${caseSummary.value?.nearSla || 0} overdue`,
      tone: "warn",
      stats: [
        { label: "Pending", value: caseSummary.value?.pendingReview || 0 },
        { label: "Decision", value: caseSummary.value?.decisionDue || 0 }
      ]
    },
    {
      label: "Supplements",
      value: caseSummary.value?.supplements || 0,
      signal: `${caseSummary.value?.supplements || 0} waiting`,
      tone: "info",
      stats: [
        { label: "Queue", value: "Current reviews" },
        { label: "Pending", value: caseSummary.value?.pendingReview || 0 }
      ]
    },
    {
      label: "Decision due",
      value: caseSummary.value?.decisionDue || 0,
      signal: `${caseSummary.value?.decisionDue || 0} priority`,
      tone: "danger",
      stats: [
        { label: "Supplements", value: caseSummary.value?.supplements || 0 },
        { label: "Near SLA", value: caseSummary.value?.nearSla || 0 }
      ]
    }
  ];
});

async function setCaseView(view: string): Promise<void> {
  const form = document.createElement("form");
  const appendInput = (name: string, value: string) => {
    const input = document.createElement("input");
    input.name = name;
    input.value = value;
    form.appendChild(input);
  };
  appendInput("view", view);
  appendInput("currentStage", caseFilters.value.currentStage);
  appendInput("priorityLevel", caseFilters.value.priorityLevel);
  appendInput("slaState", caseFilters.value.slaState);
  appendInput("assignedRole", caseFilters.value.assignedRole);
  appendInput("ownerKeyword", caseFilters.value.ownerKeyword);
  appendInput("caseNo", caseFilters.value.caseNo);
  appendInput("merchantName", caseFilters.value.merchantName);
  appendInput("processingStatus", caseFilters.value.processingStatus);
  appendInput("decisionStatus", caseFilters.value.decisionStatus);
  await submitCaseFilters(form);
}

function goCaseDetail(caseId: string | number): void {
  void router.push({ name: "kyb-case-detail", params: { caseId } });
}

function stagePillClass(value?: string): string {
  const text = (value || "").toLowerCase();
  if (text.includes("supplement")) {
    return "supplements";
  }
  if (text.includes("review") || text.includes("view")) {
    return "review";
  }
  if (text.includes("decision") || text.includes("reject") || text.includes("approve") || text.includes("overdue")) {
    return "decision";
  }
  return "pending";
}

function priorityPillClass(value?: string): string {
  const text = (value || "").toLowerCase();
  if (text.includes("high")) {
    return "high";
  }
  if (text.includes("medium")) {
    return "medium";
  }
  return "low";
}

function slaPillClass(value?: string): string {
  const text = (value || "").toLowerCase();
  if (text.includes("over")) {
    return "danger";
  }
  if (text.includes("near") || text.includes("warn")) {
    return "warning";
  }
  return "normal";
}

function caseRowClass(item: {
  currentStageLabel?: string;
  processingStatusLabel?: string;
  decisionStatusLabel?: string;
  priorityLevelLabel?: string;
  slaStateLabel?: string;
}): string {
  const stage = `${item.currentStageLabel || ""} ${item.processingStatusLabel || ""} ${item.decisionStatusLabel || ""}`.toLowerCase();
  const priority = (item.priorityLevelLabel || "").toLowerCase();
  const sla = (item.slaStateLabel || "").toLowerCase();
  if (
    sla.includes("over")
    || stage.includes("reject")
    || stage.includes("blocked")
  ) {
    return "danger";
  }
  if (
    priority.includes("high")
    || sla.includes("near")
    || sla.includes("warn")
    || stage.includes("supplement")
    || stage.includes("decision")
  ) {
    return "warning";
  }
  return "";
}

function buildBucketChart(
  buckets: Array<{ label?: string; count?: number }> = [],
  color: string
): EChartsOption {
  const labels = buckets.map((bucket) => bucket.label || "-");
  const counts = buckets.map((bucket) => bucket.count || 0);
  return {
    color: [color],
    tooltip: { trigger: "axis" },
    grid: {
      left: 36,
      right: 16,
      top: 18,
      bottom: 26,
      containLabel: true
    },
    xAxis: {
      type: "category",
      data: labels,
      axisTick: { show: false },
      axisLine: { lineStyle: { color: "#dbe3ee" } },
      axisLabel: {
        color: "#64748b",
        fontSize: 11,
        interval: 0
      }
    },
    yAxis: {
      type: "value",
      minInterval: 1,
      splitLine: { lineStyle: { color: "#eef2f7" } },
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: {
        color: "#94a3b8",
        fontSize: 11
      }
    },
    series: [
      {
        type: "bar",
        barWidth: 28,
        data: counts,
        itemStyle: {
          borderRadius: [10, 10, 0, 0]
        }
      }
    ]
  };
}

function hasBucketValues(option: EChartsOption): boolean {
  const series = Array.isArray(option.series) ? option.series[0] : option.series;
  if (!series || !("data" in series)) {
    return false;
  }
  const data = Array.isArray(series.data) ? series.data : [];
  return data.some((value) => typeof value === "number" ? value > 0 : Number(value) > 0);
}
</script>
