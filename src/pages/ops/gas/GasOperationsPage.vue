<template>
    <AdminShellLayout>
        <main class="workbench-page gas-page" data-testid="gas-operations-page">
            <header class="page-header">
                <div class="page-header__main">
                    <h1 class="page-title">Gas Operations</h1>
                </div>
                <div class="page-header__actions">
                    <span class="sync-pill" :class="sourceStatusToneClass">
                        <span class="sync-dot"></span>
                        Last synced {{ syncTime }}
                    </span>
                    <button class="btn btn-secondary" type="button" :disabled="loading" @click="refresh">Refresh</button>
                </div>
            </header>

            <div v-if="loading" class="state-block">
                <strong>Loading Gas Operations</strong>
                <span>Fetching operational data...</span>
            </div>

            <template v-else>
                <!-- Tab Bar -->
                <nav class="tab-bar">
                    <button class="simple-tab" :class="{ active: activeTab === 'overview' }" type="button"
                        @click="switchTab('overview')">Overview</button>
                    <button class="simple-tab" :class="{ active: activeTab === 'lookup' }" type="button"
                        @click="switchTab('lookup')">Account Lookup</button>
                </nav>

                <!-- ====== Overview Tab ====== -->
                <div v-if="activeTab === 'overview'" class="tab-content">
                    <!-- Needs Attention -->
                    <section class="section-card">
                        <div class="section-title-row">
                            <h2>Needs Attention</h2>
                            <div class="filter-bar">
                                <span class="filter-label">Merchant</span>
                                <MerchantSearchInput
                                    v-model:search="attentionMerchantFilter"
                                    input-class="filter-input"
                                    placeholder="Search merchant"
                                    @select="(m: MerchantListItemView) => selectMerchant(m, 'attention')"
                                />
                                <span class="filter-label">Event</span>
                                <select v-model="attentionEventFilter" class="filter-select"
                                    @change="onAttentionFilterChange">
                                    <option value="">All</option>
                                    <option value="top_up_failed">Top-up failed</option>
                                    <option value="low_balance">Low balance</option>
                                    <option value="source_unavailable">Source unavailable</option>
                                    <option value="missing_account">Missing account</option>
                                    <option value="stale_top_up">Stale top-up</option>
                                </select>
                                <span class="filter-label">Network</span>
                                <select v-model="attentionNetworkFilter" class="filter-select"
                                    @change="onAttentionFilterChange">
                                    <option value="">All</option>
                                    <option v-for="n in networkOptions" :key="'network-'+n" :value="n">{{ n }}</option>
                                </select>
                            </div>
                        </div>
                        <div v-if="filteredNeedsAttention.length === 0" class="state-block">
                            <strong>No active tasks</strong>
                            <span>Use Account Lookup to inspect any merchant or project.</span>
                        </div>
                        <table v-else class="list-table">
                            <thead>
                                <tr>
                                    <th>Level</th>
                                    <th>Merchant / Project</th>
                                    <th>Issue</th>
                                    <th>Network</th>
                                    <th>Last Signal</th>
                                    <th class="cell-right"></th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr v-for="task in filteredNeedsAttention" :key="task.taskRef">
                                    <td><span class="badge" :class="severityBadgeClass(task.severity)">{{
                                            severityLabel(task.severity) }}</span></td>
                                    <td>
                                        <strong>{{ task.merchantName || 'Merchant unavailable' }}</strong>
                                        <br><span class="cell-meta">Project {{ task.projectId || 'unavailable' }}</span>
                                    </td>
                                    <td>{{ task.reason }}</td>
                                    <td>{{ task.network || 'unavailable' }}</td>
                                    <td class="cell-meta">{{ formatRelativeTime(task.lastSignalAt) }}</td>
                                    <td class="cell-right">
                                        <RouterLink v-if="task.cusAccountId" class="btn-detail"
                                            :to="accountDetailRoute({ cusAccountId: task.cusAccountId })">View Detail
                                        </RouterLink>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                        <AppPagination :page="needsAttentionPagination.page" :page-size="needsAttentionPageSize"
                            :total="needsAttentionPagination.totalCount"
                            :total-pages="needsAttentionPagination.totalPages" item-label="items"
                            @page-change="goNeedsAttentionPage" @page-size-change="setNeedsAttentionPageSize" />
                    </section>

                    <!-- Recent Gas Activities -->
                    <section class="section-card">
                        <div class="section-title-row">
                            <h2>Recent Gas Activities</h2>
                            <div class="filter-bar">
                                <span class="filter-label">Merchant</span>
                                <MerchantSearchInput
                                    v-model:search="activityMerchantFilter"
                                    input-class="filter-input"
                                    placeholder="Search merchant"
                                    @select="(m: MerchantListItemView) => selectMerchant(m, 'activity')"
                                />
                                <span class="filter-label">Event</span>
                                <select v-model="activityEventFilter" class="filter-select">
                                    <option value="">All</option>
                                    <option value="submitted">Auto supplement</option>
                                    <option value="processing">Processing</option>
                                    <option value="succeeded">Succeeded</option>
                                    <option value="failed">Failed</option>
                                </select>
                                <span class="filter-label">Network</span>
                                <select v-model="activityNetworkFilter" class="filter-select"
                                    @change="onActivityFilterChange">
                                    <option value="">All</option>
                                    <option v-for="n in networkOptions" :key="'network-'+n" :value="n">{{ n }}</option>
                                </select>
                            </div>
                        </div>
                        <div v-if="filteredActivities.length === 0" class="state-block">
                            <strong>No recent activity</strong>
                            <span>Activity appears here when consumption, top-up, or source signals are
                                available.</span>
                        </div>
                        <table v-else class="list-table">
                            <thead>
                                <tr>
                                    <th>Time</th>
                                    <th>Merchant / Project</th>
                                    <th>Activity</th>
                                    <th>Network</th>
                                    <th>Amount</th>
                                    <th>Result</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr v-for="act in filteredActivities" :key="act.activityRef">
                                    <td class="cell-meta">{{ formatRelativeTime(act.occurredAt) }}</td>
                                    <td>
                                        <strong>{{ act.merchantName || 'Merchant unavailable' }}</strong>
                                        <br><span class="cell-meta">Project {{ act.projectId || 'unavailable' }}</span>
                                    </td>
                                    <td>{{ activityTypeLabel(act) }}</td>
                                    <td>{{ act.network || 'unavailable' }}</td>
                                    <td>
                                        <strong v-if="act.gasAmount">{{ activityAmountDisplay(act) }}</strong>
                                        <span v-else class="cell-meta">No change</span>
                                    </td>
                                    <td><span class="badge" :class="activityStatusBadgeClass(act)">{{
                                            activityStatusLabel(act) }}</span></td>
                                </tr>
                            </tbody>
                        </table>
                        <AppPagination :page="recentActivityPagination.page" :page-size="recentActivityPageSize"
                            :total="recentActivityPagination.totalCount"
                            :total-pages="recentActivityPagination.totalPages" item-label="activities"
                            @page-change="goRecentActivityPage" @page-size-change="setRecentActivityPageSize" />
                    </section>
                </div>

                <!-- ====== Account Lookup Tab ====== -->
                <div v-if="activeTab === 'lookup'" class="tab-content">
                    <section class="section-card">
                        <div class="section-title-row">
                            <h2>Gas Account Lookup</h2>
                            <div class="filter-bar">
                                <span class="filter-label">Merchant</span>
                                <MerchantSearchInput
                                    v-model:search="accountSearch"
                                    input-class="filter-input filter-input--wide"
                                    placeholder="Search merchant"
                                    @select="(m: MerchantListItemView) => selectMerchant(m, 'account')"
                                />
                            </div>
                        </div>
                        <div v-if="overviewRows.length === 0" class="state-block">
                            <strong>No gas accounts found</strong>
                            <span>Adjust your search to find accounts.</span>
                        </div>
                        <table v-else class="list-table">
                            <thead>
                                <tr>
                                    <th>Merchant / Project</th>
                                    <th>Network</th>
                                    <th>Current Balance</th>
                                    <th>Threshold</th>
                                    <th>Balance Status</th>
                                    <th>Stats</th>
                                    <th class="cell-right"></th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr v-for="row in overviewRows" :key="row.cusAccountId">
                                    <td>
                                        <strong>{{ row.merchantName || row.ecode }}</strong>
                                        <br><span class="cell-meta">
                                            <template v-if="row.address">{{ compactAddress(row.address) }}</template>
                                        </span>
                                    </td>
                                    <td>{{ row.network }}</td>
                                    <td>
                                        <strong v-if="row.balance">{{ balanceDisplay(row.balance, row.coinId,
                                            row.network) }}</strong>
                                        <span v-else class="cell-meta">Unavailable</span>
                                    </td>
                                    <td>
                                        <span v-if="row.threshold">{{ thresholdDisplay(row.threshold, row.coinId,
                                            row.network) }}</span>
                                        <span v-else class="cell-meta">—</span>
                                    </td>
                                    <td>
                                        <div class="balance-status-cell" v-if="hasValidThreshold(row)">
                                            <div class="donut-ring" :class="balanceStatusClass(row)">
                                                <svg viewBox="0 0 36 36" width="36" height="36">
                                                    <circle class="donut-ring-bg" cx="18" cy="18" r="15.9" fill="none"
                                                        stroke-width="3.6"></circle>
                                                    <circle class="donut-ring-fill" cx="18" cy="18" r="15.9" fill="none"
                                                        stroke-width="3.6" stroke-linecap="round"
                                                        :stroke-dasharray="balanceStatusDashArray(row)"
                                                        stroke-dashoffset="25">
                                                    </circle>
                                                </svg>
                                                <span class="donut-text">{{ balanceStatusRatio(row) }}x</span>
                                            </div>
                                        </div>
                                        <div v-else-if="isZeroBalance(row)" class="zero-balance-warning">
                                            <svg viewBox="0 0 1024 1024" width="20" height="20">
                                                <path
                                                    d="M0 512c0-137.6 54.4-265.6 150.4-361.6S374.4 0 512 0s265.6 54.4 361.6 150.4S1024 374.4 1024 512c0 70.4-12.8 137.6-41.6 201.6-9.6 22.4-32 32-54.4 22.4s-32-32-22.4-54.4c22.4-54.4 35.2-108.8 35.2-166.4 0-236.8-192-428.8-428.8-428.8S83.2 275.2 83.2 512s192 428.8 428.8 428.8c70.4 0 137.6-16 198.4-48 19.2-9.6 44.8-3.2 57.6 19.2 9.6 19.2 3.2 44.8-19.2 57.6-73.6 35.2-153.6 54.4-236.8 54.4-137.6 0-265.6-54.4-361.6-150.4S0 649.6 0 512z"
                                                    fill="#ff3e50"></path>
                                                <path
                                                    d="M844.8 780.8c-22.4 0-41.6 19.2-41.6 41.6 0 22.4 19.2 41.6 41.6 41.6 22.4 0 41.6-19.2 41.6-41.6 0-25.6-19.2-41.6-41.6-41.6z"
                                                    fill="#ff3e50"></path>
                                                <path
                                                    d="M512 678.4c-22.4 0-41.6 19.2-41.6 41.6 0 22.4 19.2 41.6 41.6 41.6 22.4 0 41.6-19.2 41.6-41.6 0-25.6-19.2-41.6-41.6-41.6zM470.4 598.4V304c0-22.4 19.2-41.6 41.6-41.6 22.4 0 41.6 19.2 41.6 41.6v291.2c0 22.4-19.2 41.6-41.6 41.6-22.4 3.2-41.6-16-41.6-38.4z"
                                                    fill="#ff3e50"></path>
                                            </svg>
                                            <span class="zero-balance-text">Insufficient balance</span>
                                        </div>
                                        <span v-else class="cell-meta">—</span>
                                    </td>
                                    <td class="cell-meta">
                                        {{ row.totalTransfers ?? 0 }} transfers
                                        <br> {{ row.totalRefills ?? 0 }} refills
                                        <br>
                                        {{ row.transfersPerRefillAvg ?? 0 }}/day avg transfers
                                        <br>
                                        {{ (row.refillsPerDayAvg ?? 0) }}/day avg refills
                                    </td>
                                    <td class="cell-right">
                                        <RouterLink class="btn-detail" :to="accountDetailRoute(row)">View Detail
                                        </RouterLink>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                        <AppPagination :page="overviewPagination.page" :page-size="accountPageSize"
                            :total="overviewPagination.totalCount" :total-pages="overviewPagination.totalPages"
                            item-label="accounts" @page-change="goOverviewPage"
                            @page-size-change="setOverviewPageSize" />
                    </section>
                </div>
            </template>
        </main>
    </AdminShellLayout>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import AdminShellLayout from "@/layouts/AdminShellLayout.vue";
import AppPagination from "@/components/common/AppPagination.vue";
import MerchantSearchInput from "@/components/common/MerchantSearchInput.vue";
import { useGasOperations } from "@/features/ops/gas/useGasOperations";
import { useCoinStore } from "@/stores/coins";
import { formatCoinBalance, compactHex } from "@/utils/format";
import type { MerchantListItemView } from "@/api/merchantSearch";
import type { GasHomeActivityView, GasHomeSeverity } from "@/features/ops/gas/types";

const {
    loading,
    overviewRows,
    needsAttentionRows,
    recentActivityRows,
    overviewPagination,
    needsAttentionPagination,
    recentActivityPagination,
    filterOptions,
    load,
    updateNeedsAttentionFilters,
    updateAccountsFilters,
    updateRecentActivitiesFilters} = useGasOperations();

const { ensureLoaded, getDecimals, getUnit } = useCoinStore();

const route = useRoute();
const router = useRouter();

function switchTab(tab: "overview" | "lookup"): void {
    activeTab.value = tab;
    if (tab === "lookup") {
        router.replace({ query: { tab } });
    } else {
        router.replace({ query: {} });
    }
}

async function setNeedsAttentionPageSize(pageSize: number): Promise<void> {
    needsAttentionPageSize.value = pageSize;
    await updateNeedsAttentionFilters({ page: 1, pageSize });
}

async function goNeedsAttentionPage(page: number): Promise<void> {
    await updateNeedsAttentionFilters({ page });
}

async function goRecentActivityPage(page: number): Promise<void> {
    await updateRecentActivitiesFilters({ page });
}

async function setOverviewPageSize(pageSize: number): Promise<void> {
    accountPageSize.value = pageSize;
    await updateAccountsFilters({ page: 1, pageSize });
}

async function setRecentActivityPageSize(pageSize: number): Promise<void> {
    recentActivityPageSize.value = pageSize;
    await updateRecentActivitiesFilters({ page: 1, pageSize });
}


const activeTab = ref<"overview" | "lookup">("overview");
if (route.query.tab === "lookup") activeTab.value = "lookup";
const needsAttentionPageSize = ref(10);
const accountPageSize = ref(10);
const recentActivityPageSize = ref(10);
const lastRefreshedAt = ref<Date | null>(null);

// Filter state
const attentionMerchantFilter = ref("");
const attentionMerchantEcode = ref("");
const attentionEventFilter = ref("");
const attentionNetworkFilter = ref("");
const activityMerchantFilter = ref("");
const activityMerchantEcode = ref("");
const activityEventFilter = ref("");
const activityNetworkFilter = ref("");
const accountSearch = ref("");
const accountEcode = ref("");

const networkOptions = computed(() => filterOptions.value.networkOptions ?? []);

// Clear ecode automatically when user clears the merchant filter input
watch(attentionMerchantFilter, (newValue) => {
    if (!newValue) attentionMerchantEcode.value = "";
});
watch(activityMerchantFilter, (newValue) => {
    if (!newValue) activityMerchantEcode.value = "";
});
watch(accountSearch, (newValue) => {
    if (!newValue) {
        accountEcode.value = "";
        updateAccountsFilters({ ecode: "", page: 1 });
    }
});

function onAttentionFilterChange(): void {
    updateNeedsAttentionFilters({
        taskType: attentionEventFilter.value || undefined,
        network: attentionNetworkFilter.value || undefined,
        page: 1,
        pageSize: needsAttentionPageSize.value
    });
}

function onActivityFilterChange(): void {
    updateRecentActivitiesFilters({
        network: activityNetworkFilter.value || undefined,
        page: 1
    });
}

function selectMerchant(merchant: MerchantListItemView, target: "attention" | "activity" | "account"): void {
    if (target === "attention") {
        attentionMerchantFilter.value = merchant.merchantName;
        attentionMerchantEcode.value = merchant.code;
        updateNeedsAttentionFilters({ ecode: merchant.code, page: 1, pageSize: needsAttentionPageSize.value });
    } else if (target === "activity") {
        activityMerchantFilter.value = merchant.merchantName;
        activityMerchantEcode.value = merchant.code;
        updateRecentActivitiesFilters({ ecode: merchant.code, page: 1 });
    } else {
        accountSearch.value = merchant.merchantName;
        accountEcode.value = merchant.code;
        updateAccountsFilters({ ecode: merchant.code, page: 1 });
    }
}

const syncTime = computed(() => {
    if (!lastRefreshedAt.value) return "—";
    return lastRefreshedAt.value.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
});

const sourceStatusToneClass = computed(() => "source-ok");

const filteredNeedsAttention = computed(() => needsAttentionRows.value);

const filteredActivities = computed(() => {
    return (recentActivityRows.value as GasHomeActivityView[]).filter((act) => {
        if (activityEventFilter.value && act.activityType !== activityEventFilter.value) return false;
        if (activityNetworkFilter.value && act.network !== activityNetworkFilter.value) return false;
        return true;
    });
});


function accountDetailRoute(row: { cusAccountId: number }) {
    return { name: "gas-account-detail", query: { cusAccountId: row.cusAccountId, from: activeTab.value } };
}

async function goOverviewPage(page: number): Promise<void> {
    await updateAccountsFilters({ page });
}

// --- Helpers ---

function formatRelativeTime(iso: string | null): string {
    if (!iso) return "-";
    try {
        const d = new Date(iso);
        const now = Date.now();
        const diffMs = now - d.getTime();
        const diffMin = Math.floor(diffMs / 60000);
        if (diffMin < 1) return "just now";
        if (diffMin < 60) return `${diffMin} min ago`;
        const diffHr = Math.floor(diffMin / 60);
        if (diffHr < 24) return `${diffHr}h ago`;
        const diffDay = Math.floor(diffHr / 24);
        if (diffDay === 1) return "1 day ago";
        return `${diffDay} days ago`;
    } catch {
        return iso;
    }
}


function thresholdDisplay(threshold: string | null, coinId: string, network: string): string {
    if (!threshold) return "—";
    const decimals = getDecimals(coinId, network);
    if (!decimals) return threshold;
    const formatted = formatCoinBalance(threshold, decimals);
    const unit = getUnit(coinId, network);
    return `${formatted} ${unit.toUpperCase()}`;
}

function hasValidThreshold(row: { balance?: string | null; threshold?: string | null }): boolean {
    return !!(row.balance && row.threshold && parseFloat(row.balance) > 0 && parseFloat(row.threshold) > 0);
}

function isZeroBalance(row: { balance?: string | null }): boolean {
    return !!row.balance && parseFloat(row.balance) === 0;
}

function balanceStatusRatio(row: { balance: string; threshold: string }): number {
    const balance = parseFloat(row.balance);
    const threshold = parseFloat(row.threshold);
    if (threshold === 0) return 999;
    return Math.round((balance / threshold) * 10) / 10;
}

function balanceStatusClass(row: { balance: string; threshold: string }): string {
    const ratio = balanceStatusRatio(row);
    if (ratio < 1) return "status-critical";
    if (ratio < 2) return "status-warning";
    return "status-healthy";
}

function balanceStatusDashArray(row: { balance: string; threshold: string }): string {
    const ratio = balanceStatusRatio(row);
    const maxRatio = 2;
    const percent = Math.min((ratio / maxRatio) * 100, 100);
    const circumference = 100;
    const dashLength = (percent / 100) * circumference;
    const gap = circumference - dashLength;
    return `${dashLength} ${gap}`;
}

function balanceDisplay(balance: string | null, coinId: string, network: string): string {
    if (!balance) return "Unavailable";
    const decimals = getDecimals(coinId, network);
    if (!decimals) return balance;
    const formatted = formatCoinBalance(balance, decimals);
    const unit = getUnit(coinId, network);
    return `${formatted} ${unit.toUpperCase()}`;
}

function activityAmountDisplay(act: GasHomeActivityView): string {
    if (!act.gasAmount) return "No change";
    const decimals = getDecimals(act.coinId || "", act.network || "");
    if (!decimals) return act.gasAmount;
    const formatted = formatCoinBalance(act.gasAmount, decimals);
    const unit = getUnit(act.coinId || "", act.network || "");
    const sign = act.activityType === "succeeded" && act.businessType === "gas_consumption" ? "-" : "+";
    return `${sign}${formatted} ${unit.toUpperCase()}`;
}

async function refresh(): Promise<void> {
    await load();
    lastRefreshedAt.value = new Date();
}

onMounted(() => {
    void ensureLoaded();
    void refresh();
});

function compactAddress(address: string): string {
    return compactHex(address, 6, 4);
}

function severityLabel(severity: GasHomeSeverity): string {
    switch (severity) {
        case "action_needed": return "Critical";
        case "degraded": return "Warning";
        case "unknown": return "Warning";
        default: return "Warning";
    }
}

function severityBadgeClass(severity: GasHomeSeverity): string {
    if (severity === "action_needed") return "badge-critical";
    if (severity === "degraded" || severity === "unknown") return "badge-warning";
    return "badge-neutral";
}

function activityTypeLabel(act: GasHomeActivityView): string {
    switch (act.activityType) {
        case "submitted": return "Auto supplement submitted";
        case "processing": return "Processing";
        case "succeeded": return "Completed";
        case "failed": return "Failed";
        default: return act.businessType || act.activityType.replaceAll("_", " ");
    }
}

function activityStatusLabel(act: GasHomeActivityView): string {
    if (act.status === "succeeded" || act.status === "fulfilled_recorded") return "Success";
    if (act.status === "failed") return "Failed";
    if (act.status === "submitted" || act.status === "processing") return "Processing";
    if (act.status === "ok") return "Normal";
    return act.status?.replaceAll("_", " ") || "Signal only";
}

function activityStatusBadgeClass(act: GasHomeActivityView): string {
    if (act.status === "succeeded" || act.status === "fulfilled_recorded" || act.status === "ok") return "badge-success";
    if (act.status === "failed") return "badge-critical";
    if (act.status === "submitted" || act.status === "processing") return "badge-processing";
    return "badge-neutral";
}
</script>

<style scoped>
.gas-page {
    padding-bottom: 40px;
}

.page-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
    margin-bottom: 20px;
}

.page-header__main h1 {
    font-size: 22px;
    font-weight: 600;
    color: var(--ink-950);
    margin: 0;
}

.page-header__actions {
    display: flex;
    align-items: center;
    gap: 10px;
}

.sync-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 10px;
    border: 1px solid var(--ink-200);
    border-radius: 18px;
    background: #fff;
    color: var(--ink-600);
    font-size: 12px;
    white-space: nowrap;
}

.sync-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
}

.source-ok .sync-dot {
    background: var(--success-500);
}

.source-degraded .sync-dot {
    background: var(--warning-500);
}

.source-unavailable .sync-dot {
    background: var(--danger-500);
}

.source-not-revived .sync-dot {
    background: var(--ink-400);
}

/* Tab Bar */
.tab-bar {
    display: flex;
    gap: 4px;
    margin-bottom: 16px;
}

.simple-tab {
    padding: 7px 20px;
    border-radius: 8px;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    font-family: inherit;
    border: 1px solid var(--ink-200);
    background: #fff;
    color: var(--ink-600);
    transition: background 0.15s, color 0.15s;
}

.simple-tab:hover:not(.active) {
    background: var(--ink-50);
}

.simple-tab.active {
    background: var(--accent-600);
    color: #fff;
    border-color: var(--accent-600);
}

/* Section Cards */
.section-card {
    background: #fff;
    border: 1px solid var(--ink-200);
    border-radius: 10px;
    overflow: hidden;
    margin-bottom: 20px;
}

.section-title-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 12px 16px;
    border-bottom: 1px solid var(--ink-100);
}

.section-title-row h2 {
    font-size: 13px;
    font-weight: 700;
    color: var(--ink-950);
    margin: 0;
    flex-shrink: 0;
}

.filter-bar {
    display: flex;
    gap: 8px;
    align-items: center;
    flex-wrap: wrap;
    margin: 0;
    padding: 0;
    background: transparent;
    border: none;
    border-radius: 0;
}

.filter-input {
    height: 28px;
    padding: 0 8px;
    border: 1px solid var(--ink-200);
    border-radius: 6px;
    font-size: 12px;
    font-family: inherit;
    color: var(--ink-800);
    background: #fff;
    width: 150px;
}

.filter-label {
    font-size: 12px;
    font-weight: 500;
    color: var(--ink-500);
}

.merchant-combo {
    position: relative;
    display: inline-flex;
}

.merchant-dropdown {
    position: absolute;
    top: calc(100% + 4px);
    left: 0;
    width: 200px;
    max-height: 200px;
    overflow-y: auto;
    background: #fff;
    border: 1px solid var(--ink-200);
    border-radius: 8px;
    box-shadow: 0 10px 24px rgba(15, 23, 42, 0.12);
    z-index: 20;
}

.dd-row {
    padding: 8px 10px;
    font-size: 12px;
    color: var(--ink-700);
    cursor: pointer;
}

.dd-row:hover {
    background: var(--accent-50);
    color: var(--accent-700);
}

.dd-name {
    font-size: 13px;
    font-weight: 500;
}

.dd-empty {
    padding: 10px;
    color: var(--ink-400);
    text-align: center;
    cursor: default;
}

.dd-empty:hover {
    background: transparent;
    color: var(--ink-400);
}

.dd-more {
    padding: 8px 10px;
    color: var(--accent-600);
    text-align: center;
    font-weight: 600;
    border-top: 1px solid var(--ink-100);
    cursor: pointer;
}

.dd-more:hover {
    background: var(--accent-50);
}

.filter-input--wide {
    width: 240px;
}

.filter-input:focus,
.filter-select:focus {
    border-color: var(--accent-500);
    outline: none;
    box-shadow: 0 0 0 3px var(--accent-100);
}

.filter-select {
    height: 28px;
    padding: 0 8px;
    border: 1px solid var(--ink-200);
    border-radius: 6px;
    font-size: 12px;
    font-family: inherit;
    color: var(--ink-800);
    background: #fff;
    min-width: 112px;
}

/* Buttons */
.btn {
    cursor: pointer;
    font-family: inherit;
}

.btn-primary {
    padding: 8px 18px;
    border-radius: 6px;
    border: 1px solid var(--accent-600);
    background: var(--accent-600);
    color: #fff;
    font-size: 13px;
    font-weight: 600;
}

.btn-primary:hover {
    background: var(--accent-700);
}

.btn-secondary {
    height: 34px;
    padding: 0 14px;
    border-radius: 7px;
    border: 1px solid var(--ink-200);
    background: #fff;
    color: var(--ink-600);
    font-size: 12px;
    font-weight: 600;
}

.btn-secondary:hover {
    background: var(--ink-50);
}

.btn-secondary:disabled {
    opacity: .5;
    cursor: not-allowed;
}

.btn-detail {
    display: inline-block;
    padding: 5px 12px;
    border-radius: 6px;
    border: 1px solid var(--accent-500);
    color: var(--accent-700);
    font-size: 12px;
    font-weight: 600;
    background: #fff;
    text-decoration: none;
}

.btn-detail:hover {
    background: var(--accent-50);
}

/* Table */
.list-table {
    width: 100%;
    border-collapse: collapse;
    background: #fff;
}

.list-table th {
    text-align: left;
    padding: 10px 16px;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--ink-500);
    background: var(--ink-50);
    border-bottom: 1px solid var(--ink-200);
}

.list-table td {
    padding: 12px 16px;
    font-size: 13px;
    border-bottom: 1px solid var(--ink-100);
    color: var(--ink-800);
    vertical-align: middle;
}

.list-table tr:last-child td {
    border-bottom: none;
}

.list-table tbody tr:hover td {
    background: var(--ink-50);
}

.cell-right {
    text-align: right;
}

.cell-meta {
    font-size: 12px;
    color: var(--ink-500);
}

/* Badges */
.badge {
    display: inline-flex;
    align-items: center;
    padding: 3px 10px;
    border-radius: 20px;
    font-size: 11px;
    font-weight: 600;
    line-height: 1.4;
    white-space: nowrap;
}

.badge-critical {
    background: var(--danger-100);
    color: var(--danger-700);
}

.badge-warning {
    background: var(--warning-100);
    color: var(--warning-700);
}

.badge-neutral {
    background: var(--ink-100);
    color: var(--ink-700);
}

.badge-success {
    background: var(--success-100);
    color: var(--success-700);
}

.badge-processing {
    background: var(--accent-100);
    color: var(--accent-700);
}

/* Pagination */
.pagination-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 16px;
    border-top: 1px solid var(--ink-100);
    font-size: 12px;
    color: var(--ink-500);
    background: #fff;
}

.pagination-left {
    display: flex;
    align-items: center;
    gap: 14px;
}

.items-per-page {
    display: flex;
    align-items: center;
    gap: 6px;
    color: var(--ink-500);
    font-size: 12px;
}

.items-per-page select {
    height: 28px;
    padding: 0 6px;
    border: 1px solid var(--ink-200);
    border-radius: 6px;
    background: #fff;
    color: var(--ink-600);
    font-size: 12px;
    font-family: inherit;
}

.page-ellipsis {
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    color: var(--ink-400);
}

.pagination-pages {
    display: flex;
    gap: 4px;
}

.pagination-pages button {
    width: 30px;
    height: 30px;
    border: 1px solid var(--ink-200);
    border-radius: 6px;
    background: #fff;
    font-size: 12px;
    font-weight: 500;
    color: var(--ink-600);
    cursor: pointer;
    display: grid;
    place-items: center;
    font-family: inherit;
}

.pagination-pages button:hover {
    background: var(--ink-50);
}

.pagination-pages button.active {
    background: var(--accent-600);
    color: #fff;
    border-color: var(--accent-600);
}

.pagination-pages button:disabled {
    color: var(--ink-300);
    cursor: not-allowed;
}

/* States */
.state-block {
    text-align: center;
    padding: 48px 24px;
    background: #fff;
    border-top: 1px solid var(--ink-100);
}

.state-block strong {
    display: block;
    font-size: 14px;
    color: var(--ink-800);
    margin-bottom: 6px;
}

.state-block span {
    font-size: 13px;
    color: var(--ink-500);
}

.state-block--error {
    border-top-color: var(--danger-200);
}

/* Balance Status Ring */
.balance-status-cell {
    display: flex;
    align-items: center;
}

.donut-ring {
    position: relative;
    width: 36px;
    height: 36px;
}

.donut-ring svg {
    transform: rotate(-90deg);
    width: 100%;
    height: 100%;
}

.donut-ring-bg {
    stroke: var(--ink-100);
}

.donut-ring-fill {
    transition: stroke 0.2s ease, stroke-dasharray 0.2s ease;
}

.donut-ring.status-critical .donut-ring-fill {
    stroke: var(--danger-500);
}

.donut-ring.status-warning .donut-ring-fill {
    stroke: var(--warning-500);
}

.donut-ring.status-healthy .donut-ring-fill {
    stroke: var(--success-500);
}

.donut-text {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    font-size: 9px;
    font-weight: 600;
    color: var(--ink-700);
}

.donut-ring.status-critical .donut-text {
    color: var(--danger-700);
}

.donut-ring.status-warning .donut-text {
    color: var(--warning-700);
}

.donut-ring.status-healthy .donut-text {
    color: var(--success-700);
}

.zero-balance-warning {
    display: flex;
    align-items: center;
    justify-content: flex-start;
    gap: 6px;
}

.zero-balance-text {
    font-size: 13px;
    font-weight: 500;
    color: var(--danger-700);
}

/* Responsive */
@media (max-width: 900px) {
    .page-header {
        flex-direction: column;
    }

    .section-title-row {
        flex-direction: column;
        align-items: flex-start;
    }

    .filter-bar {
        width: 100%;
    }

    .filter-input,
    .filter-input--wide {
        width: 100%;
    }
}
</style>
