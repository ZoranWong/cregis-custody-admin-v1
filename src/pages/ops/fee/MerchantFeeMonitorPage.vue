<template>
    <AdminShellLayout>
        <main class="workbench-page merchant-fee-page" data-testid="merchant-fee-monitor-page">
            <header class="page-header">
                <div class="page-header-row">
                    <button class="back-btn" type="button" @click="back">
                        <svg viewBox="0 0 24 24" width="14" height="14">
                            <polyline
                                points="15 18 9 12 15 6"
                                fill="none"
                                stroke="currentColor"
                                stroke-width="2"
                            />
                        </svg>
                        Back
                    </button>
                    <h1>{{ merchantName }}</h1>
                </div>
            </header>

            <div v-if="loading" class="state-block">
                <strong>Loading merchant data...</strong>
            </div>

            <div v-else-if="loadError" class="state-block state-block--error">
                <strong>Failed to load merchant data</strong>
                <span>{{ loadError }}</span>
                <button class="btn btn-primary" type="button" @click="loadData">Retry</button>
            </div>

            <template v-else>
                <!-- Mode Toggle + Date Range -->
                <div class="view-control-row">
                    <div class="view-toggle">
                        <button
                            class="mv-toggle-btn"
                            :class="{ active: viewMode === 'fees' }"
                            type="button"
                            @click="viewMode = 'fees'"
                        >
                            Fees
                        </button>
                        <button
                            class="mv-toggle-btn"
                            :class="{ active: viewMode === 'topups' }"
                            type="button"
                            @click="switchToTopups"
                        >
                            Top-ups
                        </button>
                    </div>
                    <div class="date-range-bar">
                        <select v-if="viewMode === 'fees'" v-model="selectedNetwork" class="network-select" @change="onNetworkChange">
                          <option v-for="net in networks" :key="net" :value="net">{{ net }}</option>
                        </select>
                        <el-date-picker
                            v-model="dateRangeValue"
                            type="daterange"
                            range-separator="—"
                            start-placeholder="From"
                            end-placeholder="To"
                            format="YYYY-MM-DD"
                            size="default"
                            style="width: 260px"
                        />
                        <button
                            class="btn btn-primary btn-sm"
                            type="button"
                            @click="applyDateRange"
                        >
                            Apply
                        </button>
                        <button
                            class="btn btn-secondary btn-sm"
                            type="button"
                            @click="resetDateRange"
                        >
                            Reset
                        </button>
                    </div>
                </div>

                <!-- ===== Fees Mode ===== -->
                <div v-if="viewMode === 'fees'">
                    <div class="metric-strip">
                        <div class="metric-card">
                            <div class="mc-value">
                                ${{ formatNumber(overview?.feeCollectedUsdt ?? 0) }}
                            </div>
                            <div class="mc-label">Fee Collected (USDT)</div>
                        </div>
                        <div class="metric-card">
                            <div class="mc-value">{{ formatNumber(overview?.txCount ?? 0) }}</div>
                            <div class="mc-label">Total Tx Count</div>
                        </div>
                        <div class="metric-card">
                            <div class="mc-value">
                                ${{ formatDecimal(overview?.avgFeePerTxUsdt ?? 0) }}
                            </div>
                            <div class="mc-label">Avg Fee per Tx</div>
                        </div>
                    </div>

                    <!-- Fees & Tx Count Table -->
                    <div class="section-card">
                        <div class="section-header">
                            <h2>Fees & Tx Count</h2>
                        </div>
                        <div class="body">
                            <div v-if="dailyItems.length === 0" class="state-block">
                                No daily fee data for this period.
                            </div>
                            <table v-else>
                                <thead>
                                    <tr>
                                        <th>Date</th>
                                        <th>Fee Collected (USDT)</th>
                                        <th>Tx Count</th>
                                        <th>Avg Fee per Tx</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr v-for="row in dailyItems" :key="row.statDate">
                                        <td>{{ row.statDate }}</td>
                                        <td>
                                            <strong
                                                >${{ formatNumber(row.feeCollectedUsdt) }}</strong
                                            >
                                        </td>
                                        <td>{{ formatNumber(row.txCount) }}</td>
                                        <td>${{ formatDecimal(row.avgFeePerTxUsdt) }}</td>
                                    </tr>
                                </tbody>
                            </table>
                            <AppPagination
                                v-if="dailyPagination.totalCount > 0"
                                :page="dailyPagination.page"
                                :page-size="dailyPageSize"
                                :total="dailyPagination.totalCount"
                                :total-pages="dailyPagination.totalPages"
                                item-label="records"
                                @page-change="goDailyPage"
                                @page-size-change="
                                    (size: number) => {
                                        dailyPageSize = size
                                        goDailyPage(1)
                                    }
                                "
                            />
                        </div>
                    </div>

                    <!-- Native Coin Consumption -->
                    <div class="section-card">
                        <div class="section-header">
                            <h2>Native Coin Consumption</h2>
                        </div>
                        <div class="body">
                            <div v-if="nativeCoins.length === 0" class="state-block">
                                No consumption data for this period.
                            </div>
                            <table v-else>
                                <thead>
                                    <tr>
                                        <th>Network</th>
                                        <th>Native Coin</th>
                                        <th>Total Consumed</th>
                                        <th>Tx Count</th>
                                        <th>Avg Per Tx</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr
                                        v-for="row in nativeCoins"
                                        :key="row.network + row.nativeCoin"
                                    >
                                        <td>
                                            <span class="network-badge">{{ row.network }}</span>
                                        </td>
                                        <td>{{ row.nativeCoin }}</td>
                                        <td style="display: flex; flex-direction: column; gap: 4px">
                                            <span>
                                                {{
                                                    formatNativeAmount(
                                                        row.totalConsumed,
                                                        row.network,
                                                        row.nativeCoin
                                                    )
                                                }}
                                            </span>
                                            <span style="font-size: 11px; color: var(--ink-500)">
                                                ({{
                                                    formatCoinBalance(
                                                        row.totalConsumed,
                                                        getMainCoinDecimals(row.network)
                                                    )
                                                }}
                                                {{ row.nativeCoin }})
                                            </span>
                                        </td>
                                        <td>{{ formatNumber(row.txCount) }}</td>
                                        <td style="display: flex; flex-direction: column; gap: 4px">
                                            <span>
                                                {{
                                                    formatNativeAmount(
                                                        row.avgPerTx,
                                                        row.network,
                                                        row.nativeCoin
                                                    )
                                                }}
                                            </span>
                                            <span style="font-size: 11px; color: var(--ink-500)">
                                                ({{
                                                    formatCoinBalance(
                                                        row.avgPerTx,
                                                        getMainCoinDecimals(row.network)
                                                    )
                                                }}
                                                {{ row.nativeCoin }})
                                            </span>
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>

                <!-- ===== Top-ups Mode ===== -->
                <div v-if="viewMode === 'topups'">
                    <div class="metric-strip">
                        <div class="metric-card">
                            <div class="mc-value">{{ formatUsdtAmount(topupOverview?.balance ?? null) }}</div>
                            <div class="mc-label">Credit Balance (USDT)</div>
                        </div>
                        <div class="metric-card">
                            <div class="mc-value">{{ formatUsdtAmount(topupOverview?.topUpBalance ?? null) }}</div>
                            <div class="mc-label">Top-up Amount (USDT)</div>
                        </div>
                        <div class="metric-card">
                            <div class="mc-value">{{ formatNumber(topupOverview?.topUpRecords ?? 0) }}</div>
                            <div class="mc-label">Top-up Records</div>
                        </div>
                    </div>

                    <div class="section-card">
                        <div class="section-header">
                            <h2>Top-up Records</h2>
                        </div>
                        <div class="body">
                            <div v-if="topupLoading" class="state-block">Loading...</div>
                            <div v-else-if="topupItems.length === 0" class="state-block">No top-up records for this merchant yet.</div>
                            <table v-else>
                                <thead>
                                    <tr>
                                        <th>Time</th>
                                        <th>Chain Network</th>
                                        <th>Tx Hash</th>
                                        <th>Top-up Amount (USDT)</th>
                                        <th>Credit Balance After</th>
                                        <th>Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr v-for="row in topupItems" :key="row.id">
                                        <td class="cell-nowrap">{{ formatTime(row.createTime) }}</td>
                                        <td><strong>{{ row.network }}</strong></td>
                                        <td>
                                            <div class="tx-cell">
                                                <code>{{ compactTx(row.txId) }}</code>
                                            </div>
                                        </td>
                                        <td><strong>{{ formatUsdtAmount(String(row.amount)) }}</strong></td>
                                        <td>—</td>
                                        <td>—</td>
                                    </tr>
                                </tbody>
                            </table>
                            <AppPagination
                                v-if="topupPagination.totalCount > 0"
                                :page="topupPagination.page"
                                :page-size="topupPageSize"
                                :total="topupPagination.totalCount"
                                :total-pages="topupPagination.totalPages"
                                item-label="records"
                                @page-change="goTopupPage"
                                @page-size-change="(size: number) => { topupPageSize = size; goTopupPage(1) }"
                            />
                        </div>
                    </div>
                </div>
            </template>
        </main>
    </AdminShellLayout>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import AdminShellLayout from '@/layouts/AdminShellLayout.vue'
import AppPagination from '@/components/common/AppPagination.vue'
import {
    fetchFeeOverview,
    fetchMerchantFeeDaily,
    fetchNativeCoinConsumption,
    fetchGasTopupRecords,
    fetchTopUpOverview,
    fetchUSDTRecord,
    type FeeMerchantDailyQuery,
    type FeeNativeCoinQuery,
    type GasTopupRecordQuery
} from '@/api/operationsFee'
import { useCoinStore } from '@/stores/coins'
import { getBaseUnitName } from '@/config/coinUnits'
import { formatCoinBalance, formatGasFee, formatTime, compactHex, formatDateRangeValue } from '@/utils/format'
import { ElDatePicker } from 'element-plus'
import 'element-plus/es/components/date-picker/style/css'
import type {
    FeeOverviewView,
    FeeMerchantDailyItemView,
    FeeMerchantDailyResponseView,
    GasTopupRecordResponseView,
    GasTopupRecordView,
    NativeCoinConsumptionView,
    TopUpOverviewView,
    MerchantBillingRecordView,
    MerchantBillingRecordResponseView
} from '@/features/ops/fee/types'

const route = useRoute()
const router = useRouter()
const { ensureLoaded, getMainCoinDecimals } = useCoinStore()
const { list: coinList } = storeToRefs(useCoinStore())

// 从币种列表提取唯一网络
const networks = computed(() => {
  const seen = new Set<string>();
  (coinList.value ?? []).forEach((c) => {
    if (c.network) seen.add(c.network);
  });
  return Array.from(seen).sort();
});

const selectedNetwork = ref('')

function formatNativeAmount(raw: string, network: string, nativeCoin: string): string {
    const unitName = getBaseUnitName(nativeCoin)
    return formatGasFee(raw, unitName)
}

const merchantEcode = computed(() => (route.params.merchantEcode as string) || '')
const merchantName = computed(() => (route.query.merchantName as string) || 'Merchant Detail')

const loading = ref(false)
const loadError = ref('')
const viewMode = ref<'fees' | 'topups'>('fees')

const dateRange = reactive({ from: '', to: '' })
const dateRangeValue = ref<[Date, Date] | null>(null)
const appliedDateRange = reactive({ from: '', to: '' })

const overview = ref<FeeOverviewView | null>(null)
const daily = ref<FeeMerchantDailyResponseView | null>(null)
const nativeCoins = ref<NativeCoinConsumptionView[]>([])

const dailyFilters = reactive<FeeMerchantDailyQuery>({ ecode: '', pageNum: 1, pageSize: 10 })
const dailyPageSize = ref(10)

const dailyItems = computed<FeeMerchantDailyItemView[]>(() => daily.value?.records ?? [])
const dailyPagination = computed(() => ({
    page: daily.value?.current ?? 1,
    pageSize: daily.value?.size ?? 10,
    totalPages: daily.value?.pages ?? 0,
    totalCount: daily.value?.total ?? 0
}))

/** 同步筛选条件到 route query（保留 merchantName） */
function syncQuery(): void {
  const query: Record<string, any> = { ...route.query };
  if (selectedNetwork.value) query.network = selectedNetwork.value;
  else delete query.network;
  if (appliedDateRange.from) query.from = appliedDateRange.from;
  else delete query.from;
  if (appliedDateRange.to) query.to = appliedDateRange.to;
  else delete query.to;
  router.replace({ query }).catch(() => { /* ignore navigation duplicate */ });
}

async function loadData(): Promise<void> {
    const ecode = merchantEcode.value
    if (!ecode) return
    loading.value = true
    loadError.value = ''
    dailyFilters.ecode = ecode
    try {
        const overviewQuery: any = { ecode }
        if (appliedDateRange.from) overviewQuery.startDate = appliedDateRange.from
        if (appliedDateRange.to) overviewQuery.endDate = appliedDateRange.to
        if (selectedNetwork.value) overviewQuery.network = selectedNetwork.value

        const dailyQuery: FeeMerchantDailyQuery = {
            ecode,
            pageNum: dailyFilters.pageNum,
            pageSize: dailyPageSize.value
        }
        if (appliedDateRange.from) dailyQuery.startDate = appliedDateRange.from
        if (appliedDateRange.to) dailyQuery.endDate = appliedDateRange.to
        if (selectedNetwork.value) dailyQuery.network = selectedNetwork.value

        const coinQuery: FeeNativeCoinQuery = { ecode }
        if (appliedDateRange.from) coinQuery.startDate = appliedDateRange.from
        if (appliedDateRange.to) coinQuery.endDate = appliedDateRange.to
        if (selectedNetwork.value) coinQuery.network = selectedNetwork.value

        const [overviewResult, dailyResult, coinsResult] = await Promise.all([
            fetchFeeOverview(overviewQuery),
            fetchMerchantFeeDaily(dailyQuery),
            fetchNativeCoinConsumption(coinQuery)
        ])
        overview.value = overviewResult
        daily.value = dailyResult
        nativeCoins.value = coinsResult
    } catch (e) {
        loadError.value = e instanceof Error ? e.message : 'Failed to load merchant data.'
    } finally {
        loading.value = false
    }
}

/** 从 route query 解析日期范围 */
function parseDateRangeFromQuery(): [Date, Date] | null {
  const from = route.query.from as string | undefined;
  const to = route.query.to as string | undefined;
  if (from && to && /^\d{4}-\d{2}-\d{2}$/.test(from) && /^\d{4}-\d{2}-\d{2}$/.test(to)) {
    const f = new Date(from + 'T00:00:00');
    const t = new Date(to + 'T00:00:00');
    if (!isNaN(f.getTime()) && !isNaN(t.getTime())) return [f, t];
  }
  return null;
}

function applyDateRange(): void {
    if (dateRangeValue.value) {
        const { from, to } = formatDateRangeValue(dateRangeValue.value)
        dateRange.from = from
        dateRange.to = to
    }
    appliedDateRange.from = dateRange.from
    appliedDateRange.to = dateRange.to
    syncQuery()
    void loadData()
}

function onNetworkChange(): void {
  syncQuery()
  void loadData()
}

function resetDateRange(): void {
    dateRangeValue.value = null
    dateRange.from = ''
    dateRange.to = ''
    appliedDateRange.from = ''
    appliedDateRange.to = ''
    syncQuery()
    void loadData()
}

async function goDailyPage(page: number): Promise<void> {
    dailyFilters.pageNum = page
    await loadData()
}

function back(): void {
    const query: Record<string, string> = {};
    if (selectedNetwork.value) query.network = selectedNetwork.value;
    if (appliedDateRange.from) query.from = appliedDateRange.from;
    if (appliedDateRange.to) query.to = appliedDateRange.to;
    router.push({ name: 'fee-monitor', query })
}

function formatNumber(n: number): string {
    return Number(n).toLocaleString('en-US')
}

function formatUsdtAmount(raw: string | null): string {
    if (!raw) return '$0'
    const num = Number(raw)
    if (!num) return '$0'
    const value = num / 1_000_000
    return `$${value.toFixed(2).replace(/\.00$/, '')}`
}

function formatDecimal(n: number): string {
    return Number(n).toFixed(2)
}

function compactTx(txId: string): string {
    return compactHex(txId, 6, 4)
}

// Top-up state
const topupLoading = ref(false)
const topupOverview = ref<TopUpOverviewView | null>(null)
const topupData = ref<MerchantBillingRecordResponseView | null>(null)
const topupPageSize = ref(10)

const topupItems = computed<MerchantBillingRecordView[]>(() => topupData.value?.records ?? [])
const topupPagination = computed(() => ({
    page: topupData.value?.current ?? 1,
    totalPages: topupData.value?.pages ?? 0,
    totalCount: topupData.value?.total ?? 0,
    size: topupData.value?.size ?? 10
}))

async function loadTopups(page?: number): Promise<void> {
    topupLoading.value = true
    try {
        const baseQuery = {
            ecode: merchantEcode.value,
            startDate: appliedDateRange.from || dateRange.from,
            endDate: appliedDateRange.to || dateRange.to
        }

        const [overviewResult, recordsResult] = await Promise.all([
            fetchTopUpOverview(baseQuery),
            fetchUSDTRecord({
                ...baseQuery,
                pageNum: page ?? topupPagination.value.page,
                pageSize: topupPageSize.value
            })
        ])
        topupOverview.value = overviewResult
        topupData.value = recordsResult
    } finally {
        topupLoading.value = false
    }
}

async function goTopupPage(page: number): Promise<void> {
    await loadTopups(page)
}

function switchToTopups(): void {
    viewMode.value = 'topups'
    void loadTopups()
}

function getStatusClass(status: string | null | undefined): string {
    if (!status) return 'status-pending'
    const s = status.toLowerCase()
    if (s.includes('success') || s.includes('completed')) return 'status-success'
    if (s.includes('fail') || s.includes('error')) return 'status-error'
    if (s.includes('pending')) return 'status-pending'
    return 'status-default'
}

const RECORD_TYPE_LABELS: Record<string, string> = {
    PAYOUT_GAS_COST: 'Payout Gas',
    SYSTEM_GIFT: 'System Gift',
    DEPLOY_CONTRACT: 'Deploy',
    RECHARGE_ACCOUNT: 'Recharge',
    DEPLOY_ADDRESS: 'Address',
    POOLING_GAS_COST: 'Pooling',
    ALLOCATE_GAS_COST: 'Allocate',
    WITHDRAW_GAS_COST: 'Withdraw'
}

function formatRecordType(type: string): string {
    return RECORD_TYPE_LABELS[type] || type || '—'
}

onMounted(async () => {
    await ensureLoaded();

    // 从 route query 恢复网络筛选
    const qNetwork = route.query.network as string | undefined;
    if (qNetwork && (networks.value ?? []).includes(qNetwork)) {
      selectedNetwork.value = qNetwork;
    } else if ((networks.value ?? []).length > 0) {
      selectedNetwork.value = networks.value[0];
    }

    // 从 route query 恢复日期范围
    const parsed = parseDateRangeFromQuery();
    if (parsed) {
      dateRangeValue.value = parsed;
      dateRange.from = formatDateRangeValue(parsed).from;
      dateRange.to = formatDateRangeValue(parsed).to;
      appliedDateRange.from = dateRange.from;
      appliedDateRange.to = dateRange.to;
      syncQuery();
    }

    void loadData();
})

watch(viewMode, (mode) => {
    if (mode === 'topups') void loadTopups()
})
</script>

<style scoped>
.merchant-fee-page {
    padding-bottom: 40px;
}

.page-header {
    margin-bottom: 20px;
}
.page-header-row {
    display: flex;
    align-items: center;
    gap: 12px;
}
.page-header-row h1 {
    margin: 0;
    font-size: 22px;
    font-weight: 600;
    color: var(--ink-950);
}

.back-btn {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 4px 10px;
    border: 1px solid var(--ink-200);
    border-radius: 6px;
    background: #fff;
    font-size: 12px;
    font-weight: 500;
    color: var(--ink-600);
    cursor: pointer;
    font-family: inherit;
}
.back-btn:hover {
    background: var(--ink-50);
}

.view-control-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    margin-bottom: 16px;
    flex-wrap: wrap;
}

.view-toggle {
    display: flex;
    gap: 3px;
}
.mv-toggle-btn {
    padding: 5px 14px;
    border: 1px solid var(--ink-200);
    border-radius: 6px;
    font-size: 12px;
    font-weight: 600;
    background: #fff;
    color: var(--ink-500);
    cursor: pointer;
    font-family: inherit;
}
.mv-toggle-btn.active {
    background: var(--accent-600);
    color: #fff;
    border-color: var(--accent-600);
}

.date-range-bar {
    display: flex;
    align-items: center;
    gap: 6px;
}
.network-select {
    padding: 5px 10px; border: 1px solid var(--ink-200); border-radius: 6px;
    font-size: 12px; font-family: inherit; color: var(--ink-700);
    background: #fff; cursor: pointer;
}
.network-select:focus { border-color: var(--accent-500); outline: none; }
.date-range-bar label {
    font-size: 12px;
    font-weight: 500;
    color: var(--ink-500);
}
.date-range-bar input[type='date'] {
    padding: 4px 8px;
    border: 1px solid var(--ink-200);
    border-radius: 6px;
    font-size: 12px;
    font-family: inherit;
    color: var(--ink-800);
    background: #fff;
}
.date-sep {
    color: var(--ink-300);
    font-size: 12px;
}

.metric-strip {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 14px;
    margin-bottom: 20px;
}
@media (max-width: 700px) {
    .metric-strip {
        grid-template-columns: 1fr;
    }
}

.metric-card {
    background: #fff;
    border: 1px solid var(--ink-200);
    border-radius: 10px;
    padding: 18px 20px;
    position: relative;
}
.metric-card::before {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 3px;
    border-radius: 3px 3px 0 0;
    background: var(--accent-600);
}
.metric-card:nth-child(2)::before {
    background: var(--success-500);
}
.metric-card:nth-child(3)::before {
    background: var(--warning-500);
}
.mc-value {
    font-size: 24px;
    font-weight: 700;
    color: var(--ink-950);
    line-height: 1.1;
}
.mc-label {
    font-size: 12px;
    color: var(--ink-500);
    margin-top: 4px;
}

.section-card {
    background: #fff;
    border: 1px solid var(--ink-200);
    border-radius: 12px;
    overflow: hidden;
    margin-bottom: 20px;
}
.section-header h2 {
    font-size: 13px;
    font-weight: 600;
    color: var(--ink-950);
    padding: 14px 20px;
    border-bottom: 1px solid var(--ink-100);
    margin: 0;
}
.section-card .body {
    padding: 0;
}

table {
    width: 100%;
    border-collapse: collapse;
}
thead th {
    text-align: left;
    padding: 10px 14px;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--ink-500);
    background: var(--ink-50);
    border-bottom: 1px solid var(--ink-200);
    white-space: nowrap;
}
tbody td {
    padding: 12px 14px;
    font-size: 13px;
    border-bottom: 1px solid var(--ink-50);
    vertical-align: middle;
}
tbody tr:last-child td {
    border-bottom: none;
}
.cell-nowrap {
    white-space: nowrap;
}
.mono {
    font-family: monospace;
    font-size: 12px;
}

.network-badge {
    display: inline-block;
    font-size: 13px;
    font-weight: 600;
    padding: 6px;
    border-radius: 3px;
    background: var(--ink-50);
    color: var(--ink-600);
}

/* Status Badge */
.status-badge {
    display: inline-block;
    padding: 4px 10px;
    border-radius: 12px;
    font-size: 11px;
    font-weight: 600;
}
.status-success {
    background: var(--success-50);
    color: var(--success-700);
}
.status-error {
    background: var(--danger-50);
    color: var(--danger-700);
}
.status-pending {
    background: var(--warning-50);
    color: var(--warning-700);
}
.status-default {
    background: var(--ink-100);
    color: var(--ink-600);
}

/* Direction Badge */
.direction-badge {
    display: inline-block;
    padding: 2px 8px;
    border-radius: 4px;
    font-size: 11px;
    font-weight: 600;
}
.direction-in {
    background: var(--success-50);
    color: var(--success-700);
}
.direction-out {
    background: var(--danger-50);
    color: var(--danger-700);
}

/* Type Tag */
.type-tag {
    display: inline-block;
    padding: 2px 6px;
    border-radius: 4px;
    font-size: 11px;
    font-weight: 500;
    background: var(--ink-50);
    color: var(--ink-600);
    white-space: nowrap;
}

/* Remark cell */
.cell-remark {
    max-width: 140px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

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
.pagination-pages button.active {
    background: var(--accent-600);
    color: #fff;
    border-color: var(--accent-600);
}
.pagination-pages button:disabled {
    color: var(--ink-300);
    cursor: not-allowed;
}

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
    padding: 6px 14px;
    border-radius: 6px;
    border: 1px solid var(--ink-300);
    background: #fff;
    color: var(--ink-600);
    font-size: 12px;
    font-weight: 500;
}
.btn-sm {
    padding: 4px 12px;
    font-size: 11px;
}

.state-block {
    text-align: center;
    padding: 48px 24px;
    background: #fff;
    border: 1px solid var(--ink-200);
    border-radius: 10px;
    margin-bottom: 16px;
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
    border-color: var(--danger-200);
}
</style>
