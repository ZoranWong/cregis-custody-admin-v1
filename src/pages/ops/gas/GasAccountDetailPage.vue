<template>
    <AdminShellLayout>
        <main class="workbench-page gas-detail-page" data-testid="gas-account-detail-page">
            <!-- Back Link -->
            <RouterLink class="back-link" :to="{ name: 'gas-operations', query: route.query.from ? { tab: route.query.from } : undefined }"
                >← Back to Overview</RouterLink
            >

            <div v-if="detailLoading" class="state-block">
                <strong>Loading account detail...</strong>
            </div>

            <div v-else-if="loadError" class="state-block state-block--error">
                <strong>Failed to load account detail</strong>
                <span>{{ loadError }}</span>
                <button class="btn btn-primary" type="button" @click="loadDetail">Retry</button>
            </div>

            <template v-else-if="detail">
                <!-- Identity Header -->
                <div class="identity-header">
                    <div class="id-top">
                        <div>
                            <h1>{{ detail.account.merchantName || detail.account.ecode }}</h1>
                            <div class="id-meta">
                                <span
                                    >Network: <strong>{{ detail.account.network }}</strong></span
                                >
                                <span
                                    >Balance:
                                    <strong>{{
                                        detail.account.balance
                                            ? balanceDisplay(detail.account.balance, detail.account.coinId, detail.account.network)
                                            : 'Unavailable'
                                    }}</strong></span
                                >
                                <span v-if="detail.account.address"
                                    >Address:
                                    <span class="address">{{
                                        compactAddress(detail.account.address)
                                    }}</span></span
                                >
                            </div>
                        </div>
                        <span class="health-badge" :class="healthBadgeClass">{{
                            healthLabel
                        }}</span>
                    </div>
                    <div class="id-source-line">
                        Source:&nbsp;
                        <span
                            :class="
                                sourceStatusClass(
                                    detail.account.sourceAvailability[0]?.sourceStatus
                                )
                            "
                        >
                            {{
                                detail.account.sourceAvailability[0]?.sourceStatus?.replaceAll(
                                    '_',
                                    ' '
                                ) || 'unavailable'
                            }}
                        </span>
                        <template v-if="detail.account.health.healthReason">
                            · {{ detail.account.health.healthReason }}
                        </template>
                    </div>
                </div>

                <!-- Current Configuration -->
                <div class="info-section">
                    <h2>Current Configuration</h2>
                    <div class="body">
                        <div class="config-grid">
                            <div class="config-item">
                                <div class="ci-label">Auto Top-up</div>
                                <div class="ci-value" :class="autoTopUpClass">
                                    {{ autoTopUpLabel }}
                                </div>
                            </div>
                            <div class="config-item">
                                <div class="ci-label">Threshold</div>
                                <div class="ci-value">
                                    {{ detail.account.threshold ? balanceDisplay(detail.account.threshold, detail.account.coinId, detail.account.network) : 'unavailable' }}
                                </div>
                            </div>
                            <div class="config-item">
                                <div class="ci-label">Amount Per Top-up</div>
                                <div class="ci-value">
                                    {{ detail.account.amountPerTopUp ? balanceDisplay(detail.account.amountPerTopUp, detail.account.coinId, detail.account.network) : 'unavailable' }}
                                </div>
                            </div>
                            <div class="config-item">
                                <div class="ci-label">Network</div>
                                <div class="ci-value">{{ detail.account.network }}</div>
                            </div>
                            <div class="config-item">
                                <div class="ci-label">Account Role</div>
                                <div class="ci-value">Gas Fee Payer</div>
                            </div>
                            <div class="config-item">
                                <div class="ci-label">USDT Balance</div>
                                <div class="ci-value">
                                    {{
                                        detail.account.usdtBalance
                                            ? formatCoinBalance(detail.account.usdtBalance, getDecimals('USDT', detail.account.network) || 6) + ' USDT'
                                            : 'unavailable'
                                    }}
                                </div>
                            </div>
                        </div>
                        <div class="config-actions">
                            <RouterLink
                                class="btn btn-secondary"
                                :to="{ name: 'gas-configuration-guardrails' }"
                                >Open Guardrails</RouterLink
                            >
                        </div>
                    </div>
                </div>

                <!-- Tab Switcher -->
                <div class="tab-switcher">
                    <button
                        class="tab"
                        :class="{ active: detailTab === 'ledger' }"
                        type="button"
                        @click="detailTab = 'ledger'"
                    >
                        Consumption Ledger
                    </button>
                    <button
                        class="tab"
                        :class="{ active: detailTab === 'topup' }"
                        type="button"
                        @click="detailTab = 'topup'"
                    >
                        Auto Top-up Records
                    </button>
                </div>

                <!-- ====== Consumption Ledger Panel ====== -->
                <div v-if="detailTab === 'ledger'">
                    <div class="filter-row">
                        <span class="filter-label">Time Range</span>
                        <div class="time-chips">
                            <button
                                v-for="r in timeRanges"
                                :key="r.key"
                                class="time-chip"
                                :class="{ active: ledgerTimeRange === r.key }"
                                type="button"
                                @click="ledgerTimeRange = r.key"
                            >
                                {{ r.label }}
                            </button>
                        </div>
                        <label class="filter-label" for="ledgerTxSearch">Tx ID</label>
                        <input
                            id="ledgerTxSearch"
                            v-model="ledgerTxIdFilter"
                            type="text"
                            placeholder="Search Tx ID..."
                            class="filter-input"
                        />
                        <button
                            class="btn btn-secondary btn-sm"
                            type="button"
                            @click="resetLedgerFilters"
                        >
                            Reset
                        </button>
                        <button
                            class="btn btn-primary btn-sm"
                            type="button"
                            @click="applyLedgerFilters"
                        >
                            Search
                        </button>
                    </div>

                    <table class="list-table">
                        <thead>
                            <tr>
                                <th>Time</th>
                                <th>Tx ID</th>
                                <th>Fee Amount</th>
                                <th>Network</th>
                                <th>From</th>
                                <th>To</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="row in consumptionRows" :key="row.gasCostId">
                                <td class="cell-nowrap">{{ formatTime(row.createTime) }}</td>
                                <td>
                                    <span class="mono">{{ compactTx(row.txId) }}</span>
                                </td>
                                <td style="display: flex; flex-direction: column; gap: 4px">
                                    <span>{{ feeDisplay(row.amount, row.coinId, row.network) }}</span>
                                    <span style="font-size: 11px; color: var(--ink-500)">({{ feeReadable(row.amount, row.coinId, row.network) }} {{ row.coinId }})</span>
                                </td>
                                <td>{{ row.network }}</td>
                                <td>
                                    <span class="mono">{{ compactAddress(row.fromAddress) }}</span>
                                </td>
                                <td>
                                    <span class="mono">{{ compactAddress(row.toAddress) }}</span>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                    <div v-if="consumptionRows.length === 0" class="state-block">
                        No consumption records found.
                    </div>
                    <AppPagination
                        v-if="consumptionPagination.totalCount > 0"
                        :page="consumptionPagination.page"
                        :page-size="consumptionPageSize"
                        :total="consumptionPagination.totalCount"
                        :total-pages="consumptionPagination.totalPages"
                        item-label="records"
                        @page-change="goConsumptionPage"
                        @page-size-change="(size: number) => { consumptionPageSize = size; goConsumptionPage(1) }"
                    />
                </div>

                <!-- ====== Top-up Records Panel ====== -->
                <div v-if="detailTab === 'topup'" v-show="detailTab === 'topup'">
                    <div class="status-chips">
                        <button
                            class="status-chip all"
                            :class="{ active: topUpStatusFilter === '' }"
                            type="button"
                            @click="topUpStatusFilter = ''"
                        >
                            All
                        </button>
                        <button
                            class="status-chip chip-failed"
                            :class="{ active: topUpStatusFilter === 'failed' }"
                            type="button"
                            @click="topUpStatusFilter = 'failed'"
                        >
                            Failed
                        </button>
                        <button
                            class="status-chip chip-stale"
                            :class="{ active: topUpStatusFilter === 'stale' }"
                            type="button"
                            @click="topUpStatusFilter = 'stale'"
                        >
                            Stale
                        </button>
                        <button
                            class="status-chip chip-processing"
                            :class="{
                                active:
                                    topUpStatusFilter === 'processing' ||
                                    topUpStatusFilter === 'submitted'
                            }"
                            type="button"
                            @click="topUpStatusFilter = 'processing'"
                        >
                            Processing
                        </button>
                        <button
                            class="status-chip chip-succeeded"
                            :class="{
                                active:
                                    topUpStatusFilter === 'succeeded' ||
                                    topUpStatusFilter === 'fulfilled_recorded'
                            }"
                            type="button"
                            @click="topUpStatusFilter = 'succeeded'"
                        >
                            Succeeded
                        </button>
                    </div>

                    <div class="filter-row">
                        <span class="filter-label">Time Range</span>
                        <div class="time-chips">
                            <button
                                v-for="r in timeRanges"
                                :key="r.key"
                                class="time-chip"
                                :class="{ active: topUpTimeRange === r.key }"
                                type="button"
                                @click="topUpTimeRange = r.key"
                            >
                                {{ r.label }}
                            </button>
                        </div>
                        <label class="filter-label" for="topupTxSearch">Tx ID</label>
                        <input
                            id="topupTxSearch"
                            v-model="topUpTxIdFilter"
                            type="text"
                            placeholder="Search Tx ID..."
                            class="filter-input"
                        />
                        <button
                            class="btn btn-secondary btn-sm"
                            type="button"
                            @click="resetTopUpFilters"
                        >
                            Reset
                        </button>
                        <button
                            class="btn btn-primary btn-sm"
                            type="button"
                            @click="applyTopUpFilters"
                        >
                            Search
                        </button>
                    </div>

                    <table class="list-table">
                        <thead>
                            <tr>
                                <th>Time</th>
                                <th>Order ID</th>
                                <th>Status</th>
                                <th>Request Amount</th>
                                <th>Actual Amount</th>
                                <th>Tx ID</th>
                                <th>Stale</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="row in topUpRows" :key="row.topUpRef">
                                <td class="cell-nowrap">{{ formatTime(row.createdAt) }}</td>
                                <td>
                                    <span class="mono">{{ row.topUpRef }}</span>
                                </td>
                                <td>
                                    <span
                                        class="badge"
                                        :class="topUpStatusBadgeClass(row.status, row.isStale)"
                                        >{{ gasTopUpStatusLabel(row.status, row.isStale) }}</span
                                    >
                                </td>
                                <td>
                                    <span v-if="row.amount" style="display: flex; flex-direction: column; gap: 4px">
                                        <span>{{ feeDisplay(Number(row.amount), row.coinId, row.network) }}</span>
                                        <span style="font-size: 11px; color: var(--ink-500)">({{ feeReadable(Number(row.amount), row.coinId, row.network) }} {{ row.coinId }})</span>
                                    </span>
                                    <span v-else>—</span>
                                </td>
                                <td>
                                    <span v-if="row.cost" style="display: flex; flex-direction: column; gap: 4px">
                                        <span>{{ feeDisplay(Number(row.cost), row.coinId, row.network) }}</span>
                                        <span style="font-size: 11px; color: var(--ink-500)">({{ feeReadable(Number(row.cost), row.coinId, row.network) }} {{ row.coinId }})</span>
                                    </span>
                                    <span v-else>—</span>
                                </td>
                                <td>
                                    <span v-if="row.txId" class="mono">{{
                                        compactTx(row.txId)
                                    }}</span
                                    ><span v-else>—</span>
                                </td>
                                <td>
                                    <span v-if="row.isStale" class="stale-indicator"
                                        ><span class="stale-dot"></span> Timeout</span
                                    >
                                    <span v-else>—</span>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                    <div v-if="topUpRows.length === 0" class="state-block">
                        No top-up records found.
                    </div>
                    <div v-if="topUpPagination.totalCount > 0">
                        <div class="source-note">
                            Fulfillment records only confirm completed top-ups. Missing records do
                            not imply failure. Processing/Submitted older than 10 min is marked as
                            Timeout.
                        </div>
                        <AppPagination
                            :page="topUpPagination.page"
                            :page-size="topUpPageSize"
                            :total="topUpPagination.totalCount"
                            :total-pages="topUpPagination.totalPages"
                            item-label="records"
                            @page-change="goTopUpPage"
                            @page-size-change="(size: number) => { topUpPageSize = size; goTopUpPage(1) }"
                        />
                    </div>
                </div>
            </template>
        </main>
    </AdminShellLayout>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import AdminShellLayout from '@/layouts/AdminShellLayout.vue'
import AppPagination from '@/components/common/AppPagination.vue'
import {
    fetchGasAccountDetail,
    fetchGasConsumption,
    fetchGasTopUps,
    type GasConsumptionQuery,
    type GasTopUpQuery
} from '@/api/operationsGas'
import { useUiStore } from '@/stores/ui'
import { gasTopUpStatusLabel } from '@/features/ops/gas/status'
import { useCoinStore } from '@/stores/coins'
import { formatCoinBalance, formatGasFee, formatTime, compactHex } from '@/utils/format'
import { getBaseUnitName } from '@/config/coinUnits'
import type {
    GasAccountDetailView,
    GasConsumptionItemView,
    GasConsumptionResponseView,
    GasOperationsPaginationView,
    GasTopUpItemView,
    GasTopUpResponseView
} from '@/features/ops/gas/types'

const route = useRoute()
const uiStore = useUiStore()
const { ensureLoaded, getDecimals, getPrec, getUnit } = useCoinStore()

function balanceDisplay(balance: string, coinId: string, network: string): string {
    const decimals = getDecimals(coinId, network)
    if (!decimals) return balance
    const formatted = formatCoinBalance(balance, decimals)
    return `${formatted} ${getUnit(coinId, network).toUpperCase()}`
}

function feeDisplay(amount: number, coinId: string, network: string): string {
    const unitName = getBaseUnitName(coinId)
    return formatGasFee(amount, unitName)
}

function feeReadable(amount: number, coinId: string, network: string): string {
    const decimals = getDecimals(coinId, network)
    if (!decimals) return String(amount)
    const num = Number(amount) / Math.pow(10, decimals)
    return num.toFixed(decimals).replace(/0+$/, "").replace(/\.$/, "")
}

const detail = ref<GasAccountDetailView | null>(null)
const detailLoading = ref(true)
const loadError = ref('')
const detailTab = ref<'ledger' | 'topup'>('ledger')

// Ledger state
const consumption = ref<GasConsumptionResponseView | null>(null)
const ledgerTimeRange = ref<'1h' | '24h' | '7d' | '30d' | ''>('')
const ledgerTxIdFilter = ref('')

// Top-up state
const topUps = ref<GasTopUpResponseView | null>(null)
const topUpTimeRange = ref<'1h' | '24h' | '7d' | '30d' | ''>('')
const topUpStatusFilter = ref('')
const topUpTxIdFilter = ref('')

const consumptionPageSize = ref(10)
const topUpPageSize = ref(10)

const timeRanges = [
    { key: '1h' as const, label: '1h' },
    { key: '24h' as const, label: '24h' },
    { key: '7d' as const, label: '7d' },
    { key: '30d' as const, label: '30d' }
]

const cusAccountId = computed(() => Number(route.query.cusAccountId) || 0)

const consumptionRows = computed<GasConsumptionItemView[]>(() => consumption.value?.items ?? [])
const consumptionPagination = computed<GasOperationsPaginationView>(
    () => consumption.value?.pagination ?? { page: 1, pageSize: 10, totalPages: 0, totalCount: 0 }
)

const topUpRows = computed<GasTopUpItemView[]>(() => {
    let items = topUps.value?.items ?? []
    if (topUpStatusFilter.value === 'stale') {
        items = items.filter((row) => row.isStale)
    }
    if (topUpTxIdFilter.value) {
        const q = topUpTxIdFilter.value.toLowerCase()
        items = items.filter((row) => row.txId?.toLowerCase().includes(q))
    }
    return items
})
const topUpPagination = computed<GasOperationsPaginationView>(
    () => topUps.value?.pagination ?? { page: 1, pageSize: 10, totalPages: 0, totalCount: 0 }
)

const healthLabel = computed(() => {
    if (!detail.value) return ''
    return detail.value.account.health.healthState.replaceAll('_', ' ')
})

const healthBadgeClass = computed(() => {
    const state = detail.value?.account.health.healthState
    if (state === 'healthy') return 'hb-success'
    if (state === 'low_balance' || state === 'top_up_pending_or_stale') return 'hb-warning'
    if (state === 'top_up_failed' || state === 'missing_account') return 'hb-danger'
    return 'hb-neutral'
})

const autoTopUpLabel = computed(() => {
    const v = detail.value?.account.autoTopUpEnabled
    if (v === true) return 'Enabled'
    if (v === false) return 'Disabled'
    return 'Unavailable'
})

const autoTopUpClass = computed(() => {
    const v = detail.value?.account.autoTopUpEnabled
    if (v === true) return 'text-success'
    if (v === false) return 'text-muted'
    return 'text-muted'
})

async function loadDetail(): Promise<void> {
    detailLoading.value = true
    loadError.value = ''
    try {
        detail.value = await fetchGasAccountDetail({ cusAccountId: cusAccountId.value })
    } catch (e) {
        loadError.value = e instanceof Error ? e.message : 'Account detail unavailable.'
    } finally {
        detailLoading.value = false
    }
}

async function loadConsumption(overrides: Partial<GasConsumptionQuery> = {}): Promise<void> {
    const cid = cusAccountId.value;
    const query: GasConsumptionQuery = {
        ...(cid ? { cusAccountId: cid } : {}),
        page: 1,
        pageSize: consumptionPageSize.value,
        sortDirection: 'desc',
        ...overrides
    }
    try {
        consumption.value = await fetchGasConsumption(query)
    } catch (e) {
        uiStore.showToast(
            'error',
            'Failed to load consumption',
            e instanceof Error ? e.message : 'Unavailable.'
        )
    }
}

async function loadTopUps(overrides: Partial<GasTopUpQuery> = {}): Promise<void> {
    const query: GasTopUpQuery = {
        ecode: detail.value?.account.ecode || undefined,
        network: detail.value?.account.network || undefined,
        coinId: detail.value?.account.coinId || undefined,
        address: detail.value?.account.address ?? undefined,
        page: 1,
        pageSize: topUpPageSize.value,
        sortDirection: 'desc',
        ...overrides
    }
    try {
        topUps.value = await fetchGasTopUps(query)
    } catch (e) {
        uiStore.showToast(
            'error',
            'Failed to load top-ups',
            e instanceof Error ? e.message : 'Unavailable.'
        )
    }
}

function timeRangeDates(range: '1h' | '24h' | '7d' | '30d'): {
    startTime: string
    endTime: string
} {
    const now = new Date()
    const hours = range === '1h' ? 1 : range === '24h' ? 24 : range === '7d' ? 168 : 720
    const start = new Date(now.getTime() - hours * 60 * 60 * 1000)
    return { startTime: toLocalIso(start), endTime: toLocalIso(now) }
}

function toLocalIso(d: Date): string {
    const pad = (n: number) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

async function applyLedgerTimeRange(range: '1h' | '24h' | '7d' | '30d'): Promise<void> {
    ledgerTimeRange.value = range
    const { startTime, endTime } = timeRangeDates(range)
    await loadConsumption({ startTime, endTime, page: 1 })
}

async function applyLedgerFilters(): Promise<void> {
    const overrides: Partial<GasConsumptionQuery> = { page: 1 }
    if (ledgerTimeRange.value) {
        const { startTime, endTime } = timeRangeDates(ledgerTimeRange.value)
        overrides.startTime = startTime
        overrides.endTime = endTime
    }
    if (ledgerTxIdFilter.value) overrides.txId = ledgerTxIdFilter.value
    await loadConsumption(overrides)
}

async function resetLedgerFilters(): Promise<void> {
    ledgerTimeRange.value = ''
    ledgerTxIdFilter.value = ''
    await loadConsumption()
}

async function goConsumptionPage(page: number): Promise<void> {
    const overrides: Partial<GasConsumptionQuery> = { page }
    if (ledgerTimeRange.value) {
        const { startTime, endTime } = timeRangeDates(ledgerTimeRange.value)
        overrides.startTime = startTime
        overrides.endTime = endTime
    }
    if (ledgerTxIdFilter.value) overrides.txId = ledgerTxIdFilter.value
    await loadConsumption(overrides)
}

async function applyTopUpTimeRange(range: '1h' | '24h' | '7d' | '30d'): Promise<void> {
    topUpTimeRange.value = range
    const { startTime, endTime } = timeRangeDates(range)
    await loadTopUps({ startTime, endTime, page: 1 })
}

async function applyTopUpFilters(): Promise<void> {
    const overrides: Partial<GasTopUpQuery> = { page: 1 }
    if (topUpTimeRange.value) {
        const { startTime, endTime } = timeRangeDates(topUpTimeRange.value)
        overrides.startTime = startTime
        overrides.endTime = endTime
    }
    // "stale" is a client-side filter on isStale field, not sent to API
    if (topUpStatusFilter.value && topUpStatusFilter.value !== 'stale') {
        overrides.status = topUpStatusFilter.value
    }
    await loadTopUps(overrides)
}

async function resetTopUpFilters(): Promise<void> {
    topUpTimeRange.value = ''
    topUpStatusFilter.value = ''
    topUpTxIdFilter.value = ''
    await loadTopUps()
}

async function goTopUpPage(page: number): Promise<void> {
    const overrides: Partial<GasTopUpQuery> = { page }
    if (topUpTimeRange.value) {
        const { startTime, endTime } = timeRangeDates(topUpTimeRange.value)
        overrides.startTime = startTime
        overrides.endTime = endTime
    }
    if (topUpStatusFilter.value) overrides.status = topUpStatusFilter.value
    await loadTopUps(overrides)
}

function compactAddress(address: string | null): string {
    if (!address) return 'unavailable'
    return compactHex(address, 6, 4)
}

function compactTx(txId: string): string {
    if (!txId) return 'unavailable'
    return compactHex(txId, 8, 6)
}

function sourceStatusClass(status?: string): string {
    if (status === 'ok') return 'source-ok'
    if (status === 'degraded') return 'source-degraded'
    if (status === 'unavailable') return 'source-unavailable'
    return 'source-not-revived'
}

function topUpStatusBadgeClass(status: string, isStale: boolean): string {
    if (isStale || status === 'failed') return 'badge-critical'
    if (status === 'submitted' || status === 'processing') return 'badge-processing'
    if (status === 'succeeded' || status === 'fulfilled_recorded') return 'badge-success'
    return 'badge-neutral'
}

onMounted(async () => {
    void ensureLoaded()
    await loadDetail()
    void loadConsumption()
    void loadTopUps()
})
</script>

<style scoped>
.gas-detail-page {
    padding-bottom: 40px;
}

/* Back link */
.back-link {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 13px;
    font-weight: 500;
    color: var(--accent-600);
    margin-bottom: 16px;
    text-decoration: none;
}
.back-link:hover {
    text-decoration: underline;
}

/* Identity Header */
.identity-header {
    background: #fff;
    border: 1px solid var(--ink-200);
    border-radius: 12px;
    padding: 20px 24px;
    margin-bottom: 16px;
}

.id-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
}

.identity-header h1 {
    font-size: 18px;
    font-weight: 600;
    color: var(--ink-950);
    margin: 0;
}

.id-meta {
    font-size: 13px;
    color: var(--ink-600);
    display: flex;
    flex-wrap: wrap;
    gap: 16px;
    margin-top: 6px;
}
.id-meta strong {
    color: var(--ink-800);
    font-weight: 500;
}

.address {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 12px;
    color: var(--ink-500);
    background: var(--ink-50);
    padding: 2px 8px;
    border-radius: 4px;
}

.id-source-line {
    font-size: 12px;
    color: var(--ink-500);
    margin-top: 10px;
    padding-top: 10px;
    border-top: 1px solid var(--ink-100);
}

.source-ok {
    color: var(--success-700);
    font-weight: 600;
}
.source-degraded {
    color: var(--warning-700);
    font-weight: 600;
}
.source-unavailable {
    color: var(--danger-700);
    font-weight: 600;
}
.source-not-revived {
    color: var(--ink-400);
    font-weight: 600;
}

/* Health Badge */
.health-badge {
    display: inline-flex;
    padding: 6px 16px;
    border-radius: 20px;
    font-size: 13px;
    font-weight: 600;
    text-transform: capitalize;
}
.hb-success {
    background: var(--success-100);
    color: var(--success-700);
}
.hb-warning {
    background: var(--warning-100);
    color: var(--warning-700);
}
.hb-danger {
    background: var(--danger-100);
    color: var(--danger-700);
}
.hb-neutral {
    background: var(--ink-100);
    color: var(--ink-700);
}

/* Info Section */
.info-section {
    background: #fff;
    border: 1px solid var(--ink-200);
    border-radius: 12px;
    margin-bottom: 16px;
    overflow: hidden;
}
.info-section h2 {
    font-size: 13px;
    font-weight: 600;
    color: var(--ink-950);
    padding: 14px 20px;
    border-bottom: 1px solid var(--ink-100);
    margin: 0;
}
.info-section .body {
    padding: 16px 20px;
}

/* Config Grid */
.config-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
    margin-bottom: 14px;
}
.config-item {
    padding: 12px 14px;
    background: var(--ink-50);
    border-radius: 8px;
}
.ci-label {
    font-size: 11px;
    color: var(--ink-500);
    margin-bottom: 4px;
    text-transform: uppercase;
}
.ci-value {
    font-size: 14px;
    font-weight: 500;
    color: var(--ink-950);
}
.text-success {
    color: var(--success-700);
}
.text-muted {
    color: var(--ink-400);
}

.config-actions {
    display: flex;
    gap: 10px;
}

/* Tab Switcher */
.tab-switcher {
    display: flex;
    gap: 0;
    margin-bottom: 16px;
    border-bottom: 1px solid var(--ink-200);
}
.tab-switcher .tab {
    padding: 10px 20px;
    font-size: 13px;
    font-weight: 500;
    color: var(--ink-500);
    cursor: pointer;
    border: none;
    border-bottom: 2px solid transparent;
    background: transparent;
    font-family: inherit;
    transition:
        color 0.15s,
        border-color 0.15s;
}
.tab-switcher .tab:hover {
    color: var(--ink-700);
}
.tab-switcher .tab.active {
    color: var(--accent-700);
    border-bottom-color: var(--accent-600);
    font-weight: 600;
}

/* Filter Row */
.filter-row {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
    margin-bottom: 12px;
}

.filter-label {
    font-size: 12px;
    font-weight: 500;
    color: var(--ink-500);
}

.filter-input {
    height: 32px;
    padding: 0 10px;
    border: 1px solid var(--ink-300);
    border-radius: 6px;
    font-size: 13px;
    font-family: inherit;
    color: var(--ink-800);
    background: #fff;
    width: 180px;
}
.filter-input:focus {
    border-color: var(--accent-500);
    outline: none;
    box-shadow: 0 0 0 3px var(--accent-100);
}

/* Time Chips */
.time-chips {
    display: flex;
    gap: 2px;
}
.time-chip {
    padding: 5px 12px;
    border: 1px solid var(--ink-200);
    border-radius: 6px;
    font-size: 12px;
    font-weight: 500;
    color: var(--ink-600);
    background: #fff;
    cursor: pointer;
    font-family: inherit;
}
.time-chip.active {
    background: var(--accent-600);
    color: #fff;
    border-color: var(--accent-600);
}
.time-chip:hover:not(.active) {
    background: var(--ink-50);
}

/* Status Chips */
.status-chips {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
    margin-bottom: 12px;
}
.status-chip {
    padding: 6px 16px;
    border-radius: 20px;
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    border: 1px solid var(--ink-200);
    background: #fff;
    color: var(--ink-600);
    font-family: inherit;
}
.status-chip.active {
    color: #fff;
    border-color: transparent;
}
.status-chip.active.all {
    background: var(--ink-700);
    border-color: var(--ink-700);
}
.chip-failed.active {
    background: var(--danger-700);
    border-color: var(--danger-700);
}
.chip-processing.active {
    background: var(--accent-600);
    border-color: var(--accent-600);
}
.chip-stale.active {
    background: var(--warning-700);
    border-color: var(--warning-700);
}
.chip-succeeded.active {
    background: var(--success-700);
    border-color: var(--success-700);
}

/* Table */
.list-table {
    width: 100%;
    border-collapse: collapse;
    background: #fff;
    border: 1px solid var(--ink-200);
    border-radius: 10px;
    overflow: hidden;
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
.list-table tr:hover td {
    background: var(--ink-50);
}

.cell-nowrap {
    white-space: nowrap;
}

.mono {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 12px;
}

/* Badges */
.badge {
    display: inline-flex;
    align-items: center;
    padding: 3px 10px;
    border-radius: 20px;
    font-size: 11px;
    font-weight: 600;
}
.badge-critical {
    background: var(--danger-100);
    color: var(--danger-700);
}
.badge-success {
    background: var(--success-100);
    color: var(--success-700);
}
.badge-processing {
    background: var(--accent-100);
    color: var(--accent-700);
}
.badge-neutral {
    background: var(--ink-100);
    color: var(--ink-700);
}

/* Stale Indicator */
.stale-indicator {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 8px;
    border-radius: 4px;
    font-size: 11px;
    font-weight: 600;
    background: var(--warning-100);
    color: var(--warning-700);
}
.stale-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--warning-500);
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
    padding: 6px 14px;
    border-radius: 6px;
    border: 1px solid var(--ink-300);
    background: #fff;
    color: var(--ink-600);
    font-size: 12px;
    font-weight: 500;
}
.btn-secondary:hover {
    background: var(--ink-50);
}
.btn-sm {
    padding: 5px 12px;
    font-size: 11px;
}

/* Pagination */
.pagination-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 12px 16px;
    font-size: 12px;
    color: var(--ink-500);
    background: #fff;
    border: 1px solid var(--ink-200);
    border-top: none;
    border-radius: 0 0 10px 10px;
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

.source-note {
    font-size: 11px;
    color: var(--ink-400);
    padding: 8px 16px 0;
}

/* States */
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

@media (max-width: 720px) {
    .config-grid {
        grid-template-columns: 1fr 1fr;
    }
    .id-top {
        flex-direction: column;
    }
    .filter-row {
        flex-direction: column;
        align-items: flex-start;
    }
}
</style>
