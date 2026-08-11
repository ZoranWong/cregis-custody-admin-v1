<template>
  <AdminShellLayout>
    <main class="workbench-page fee-page" data-testid="fee-monitor-page">
      <!-- Page Header -->
      <header class="page-header">
        <div class="page-header-row">
          <h1>Fee Monitor</h1>
        </div>
      </header>

      <div v-if="loading" class="state-block">
        <strong>Loading Fee Monitor</strong>
        <span>Fetching fee data...</span>
      </div>

      <div v-else-if="loadError" class="state-block state-block--error">
        <strong>Failed to load Fee Monitor</strong>
        <span>{{ loadError }}</span>
        <button class="btn btn-primary" type="button" @click="loadMainData">Retry</button>
      </div>

      <!-- ========== Main View ========== -->
      <template v-else>
        <!-- Tab Bar + Date Range -->
        <div class="tab-date-row">
          <div class="tab-bar">
            <button class="tab-btn" :class="{ active: activeTab === 'overview' }" type="button" @click="activeTab = 'overview'">Overview</button>
            <button class="tab-btn" :class="{ active: activeTab === 'config' }" type="button" @click="activeTab = 'config'">Configuration</button>
          </div>
          <div v-if="activeTab === 'overview'" class="date-range-bar">
            <select v-model="selectedNetwork" class="network-select" @change="onNetworkChange">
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
            <button class="btn btn-primary btn-sm" :disabled="!dateRangeValue" type="button" @click="applyDateRange">Apply</button>
            <button class="btn btn-secondary btn-sm" type="button" @click="resetDateRange(); loadMainData()">Reset</button>
          </div>
        </div>

        <!-- ===== Overview Tab ===== -->
        <div v-if="activeTab === 'overview'">
          <!-- Summary Metrics -->
          <div class="metric-strip">
            <div class="metric-card">
              <div class="mc-value">${{ formatNumber(overview?.feeCollectedUsdt ?? 0) }}</div>
              <div class="mc-label">Fee Collected (USDT)</div>
            </div>
            <div class="metric-card">
              <div class="mc-value">{{ formatNumber(overview?.txCount ?? 0) }}</div>
              <div class="mc-label">Total Tx Count</div>
            </div>
            <div class="metric-card">
              <div class="mc-value">${{ formatDecimal(overview?.avgFeePerTxUsdt ?? 0) }}</div>
              <div class="mc-label">Avg Fee per Tx</div>
            </div>
          </div>

          <!-- Fee Collection Ranking -->
          <div class="section-card">
            <h2>
              Fee Collection Ranking
              <input type="text" class="ranking-search" v-model="rankingSearch" placeholder="Search merchant...">
            </h2>
            <div class="body">
              <div v-if="filteredRanking.length === 0" class="state-block">
                <strong>No ranking data</strong>
                <span>Adjust the date range or search criteria.</span>
              </div>
              <table v-else>
                <thead>
                  <tr>
                    <th>Rank</th>
                    <th>Merchant</th>
                    <th>Fee Collected (USDT)</th>
                    <th>Tx Count</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="row in filteredRanking" :key="row.ecode" @click="goMerchantDetail(row)">
                    <td><span class="rank-badge" :class="{ 'rank-top': row.rank === 1 }">{{ row.rank }}</span></td>
                    <td>
                      {{ row.merchantName }}
                      <svg class="row-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg>
                    </td>
                    <td><strong>${{ formatNumber(row.feeUsdt) }}</strong></td>
                    <td>{{ formatNumber(row.txCount) }}</td>
                    <td class="actions-cell">
                      <button class="btn-action btn-configure" type="button" @click.stop="goMerchantConfig(row)">
                        Configure
                      </button>
                      <button class="btn-action btn-detail" type="button" @click.stop="goMerchantDetail(row)">
                        Detail
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
              <AppPagination
                :page="rankingPagination.page"
                :page-size="rankingPagination.pageSize"
                :total="rankingPagination.totalCount"
                :total-pages="rankingPagination.totalPages"
                item-label="merchants"
                @page-change="(p: number) => loadRanking({ pageNum: p })"
                @page-size-change="(size: number) => loadRanking({ pageNum: 1, pageSize: size })"
              />
            </div>
          </div>
        </div>

        <!-- ===== Configuration Tab ===== -->
        <div v-if="activeTab === 'config'">
          <!-- Sub-tabs -->
          <div class="sub-tab-bar">
            <button class="sub-tab-btn" :class="{ active: configSubTab === 'platform' }" type="button" @click="configSubTab = 'platform'">Platform Config</button>
            <button class="sub-tab-btn" :class="{ active: configSubTab === 'merchant' }" type="button" @click="configSubTab = 'merchant'">Merchant Config</button>
          </div>

          <!-- Platform Config -->
          <div v-if="configSubTab === 'platform'" class="sub-tab-panel active">
            <div class="config-header">Platform-Level Fee Factors</div>
            <div class="section-card">
              <div class="body">
                <div v-if="platformConfig.length === 0" class="state-block">No platform configuration found.</div>
                <table v-else>
                  <thead>
                    <tr>
                      <th>Network</th>
                      <th>Gas per Tx</th>
                      <th>Exchange Rate</th>
                      <th>Discount</th>
                      <th>Final Fee (USDT)</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="row in platformConfig" :key="row.network" :class="{ 'edit-highlight': isEditing(row.network) }">
                      <td><strong>{{ row.network }}</strong></td>
                      <td v-if="!isEditing(row.network)">{{ formatGasDisplay(row.gasPerTx, row.network) }} <span class="gas-ref">(ref: {{ formatGasDisplay(row.referenceGas, row.network) }})</span></td>
                      <td v-else><input type="number" v-model.number="editForm.gasPerTx" step="1000" class="edit-input"></td>
                      <td v-if="!isEditing(row.network)">{{ row.exchangeRate }}</td>
                      <td v-else><input type="number" v-model.number="editForm.exchangeRate" step="0.00000001" class="edit-input"></td>
                      <td v-if="!isEditing(row.network)">{{ row.platformDiscount }}</td>
                      <td v-else><input type="number" v-model.number="editForm.platformDiscount" step="0.01" min="0" max="1" class="edit-input edit-input--sm"></td>
                      <td><strong>${{ formatFeeFromRaw(row.finalFeePerTx) }}</strong></td>
                      <td>
                        <template v-if="!isEditing(row.network)">
                          <button class="btn-edit" type="button" @click="startEditChain(row.network)">Set</button>
                        </template>
                        <template v-else>
                          <div class="edit-actions">
                            <button class="btn-save" type="button" :disabled="configSaving" @click="saveChainConfig">Save</button>
                            <button class="btn-cancel" type="button" @click="cancelEditChain">Cancel</button>
                          </div>
                        </template>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <!-- Merchant Config -->
          <div v-if="configSubTab === 'merchant'" class="sub-tab-panel active">
            <!-- Merchant Selector Dropdown -->
            <div class="merchant-selector-wrap">
              <div class="merchant-selector-bar">
                <MerchantSearchInput
                  v-model:search="cfgMerchantSearch"
                  input-class="merchant-config-search"
                  placeholder="Search merchant name..."
                  show-chevron
                  @select="selectMerchantForConfig"
                />
              </div>
            </div>

            <!-- Empty State -->
            <div v-if="!selectedMerchantForConfig" class="empty-state">
              <div class="es-icon">&#x2699;&#xFE0F;</div>
              <h3>No merchant selected</h3>
              <p>Select a merchant to configure their discount rate.</p>
            </div>

            <!-- Merchant Config Detail -->
            <div v-if="selectedMerchantForConfig" class="merchant-config-detail">
              <!-- Merchant Info Card -->
              <div class="merchant-info-card">
                <div class="mi-row">
                  <h2>{{ selectedMerchantForConfig.merchantName }}</h2>
                  <span class="status-dot active">Active</span>
                </div>
              </div>

              <!-- Merchant-Level Fee Factors -->
              <div class="config-panel">
                <h3>Merchant-Level Fee Factors</h3>
                <div class="body">
                  <div class="config-note">
                    Toggle &quot;Custom&quot; for any network to override the platform discount with a merchant-specific rate.
                    The custom rate supersedes the platform default for that network only.
                  </div>

                  <div v-if="platformConfig.length === 0" class="state-block">
                    <strong>No platform configuration</strong>
                    <span>Platform gas configuration is required to set merchant discounts.</span>
                  </div>
                  <table v-else>
                    <thead>
                      <tr>
                        <th>Network</th>
                        <th>Gas per Tx</th>
                        <th>Exchange Rate (native/USDT)</th>
                        <th>Platform Discount</th>
                        <th>Custom Discount</th>
                        <th>Final Fee per Tx (USDT)</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      <template v-for="(chain, index) in merchantChainConfig" :key="chain.network">
                        <tr :class="{ 'cfg-highlight-row': editingMerchantChain === chain.network }">
                          <td><strong>{{ chain.network }}</strong></td>
                          <td>{{ formatGasDisplay(chain.gasPerTx, chain.network) }}</td>
                          <td>{{ formatDecimalTrimmed(chain.exchangeRate, 8) }}</td>
                          <td>
                            <span :class="{ 'superseded-discount': merchantChainCustomState[chain.network]?.useCustom }">
                              {{ chain.platformDiscount.toFixed(2) }}
                            </span>
                          </td>
                          <td>
                            <span v-if="merchantChainCustomState[chain.network]?.useCustom" class="active-discount">
                              {{ (merchantChainCustomState[chain.network]?.rate ?? chain.platformDiscount).toFixed(2) }}
                            </span>
                            <span v-else style="color: var(--ink-300)">&mdash;</span>
                          </td>
                          <td>
                            <strong>${{ formatUsdtFee(calcMerchantFinalFeeRaw(chain)) }}</strong>
                            <span class="fee-source-label">
                              {{ merchantChainCustomState[chain.network]?.useCustom ? 'Custom' : 'Platform' }}
                            </span>
                          </td>
                          <td>
                            <button class="btn-edit" type="button" @click="startEditMerchantChain(chain, index)">
                              Set
                            </button>
                          </td>
                        </tr>
                        <!-- Inline Edit Row -->
                        <tr v-if="editingMerchantChain === chain.network" class="inline-edit-row">
                          <td colspan="7">
                            <div class="inline-edit-detail">
                              <div class="ied-header">
                                <strong>{{ chain.network }}</strong> &mdash;
                                <span style="font-size: 12px; color: var(--ink-500)">
                                  Gas: {{ formatGasDisplay(chain.gasPerTx, chain.network) }} &middot;
                                  Rate: {{ formatDecimalTrimmed(chain.exchangeRate, 8) }} &middot;
                                  Platform Discount: {{ chain.platformDiscount.toFixed(2) }}
                                </span>
                              </div>
                              <div class="ied-fields">
                                <label class="ied-field">
                                  <span>Custom Discount (0&ndash;1):</span>
                                  <input
                                    type="number"
                                    v-model.number="merchantChainEditState.rate"
                                    step="0.05"
                                    min="0"
                                    max="1"
                                  />
                                </label>
                                <div class="ied-field">
                                  <span>Apply custom discount:</span>
                                  <div
                                    class="mini-toggle"
                                    :class="{ on: merchantChainEditState.useCustom }"
                                    @click="toggleCustomDiscount"
                                  ></div>
                                </div>
                              </div>
                              <div class="ied-fee-preview">
                                <div class="ied-fee-item">
                                  <span class="ied-fee-label">Platform Fee/Tx</span>
                                  <span class="ied-fee-value muted">
                                    ${{ formatFeeFromRaw(calcPlatformFeeRaw(chain)) }}
                                  </span>
                                </div>
                                <div class="ied-fee-item">
                                  <span class="ied-fee-label">Expected Custom Fee/Tx</span>
                                  <span class="ied-fee-value" :class="{ muted: !merchantChainEditState.useCustom }">
                                    ${{ formatFeeFromRaw(customPreviewFee(chain)) }}
                                  </span>
                                </div>
                              </div>
                              <div class="ied-actions">
                                <button class="btn-save" type="button" :disabled="merchantConfigSaving" @click="saveMerchantChain(chain)">
                                  Save
                                </button>
                                <button class="btn-cancel" type="button" @click="cancelEditMerchantChain">
                                  Cancel
                                </button>
                              </div>
                            </div>
                          </td>
                        </tr>
                      </template>
                    </tbody>
                  </table>
                  <div class="pagination" data-table="merchant-config">
                    <div class="pagination-left">
                      <span>{{ platformConfig.length }} total, page 1 / 1</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </template>
    </main>
  </AdminShellLayout>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import AdminShellLayout from "@/layouts/AdminShellLayout.vue";
import AppPagination from "@/components/common/AppPagination.vue";
import MerchantSearchInput from "@/components/common/MerchantSearchInput.vue";
import { useFeeMonitor } from "@/features/ops/fee/useFeeMonitor";
import { storeToRefs } from "pinia";
import { useCoinStore } from "@/stores/coins";
import { getBaseUnitName } from "@/config/coinUnits";
import { formatCoinBalance, formatDateRangeValue } from "@/utils/format";
import { ElDatePicker } from "element-plus";
import "element-plus/es/components/date-picker/style/css";
import type { FeeRankingItemView, PlatformGasConfigView } from "@/features/ops/fee/types";
import type { MerchantListItemView } from "@/api/merchantSearch";
import {
  updateMerchantGasConfig,
  addMerchantGasConfig
} from "@/api/operationsFee";
import type { MerchantGasConfigView } from "@/features/ops/fee/types";

const route = useRoute();
const router = useRouter();

const {
  loading,
  loadError,
  activeTab,
  configSubTab,
  dateRange,
  selectedNetwork,
  overview,
  platformConfig,
  rankingItems,
  rankingPagination,
  editForm,
  configSaving,
  loadMainData,
  applyDateRange: composableApplyDateRange,
  resetDateRange: composableResetDateRange,
  loadRanking,
  startEditChain,
  cancelEditChain,
  saveChainConfig,
  isEditing,
  loadMerchantConfig,
  merchantConfigSaving,
  merchantConfig
} = useFeeMonitor();

const rankingSearch = ref("");

const filteredRanking = computed(() => {
  if (!rankingSearch.value) return rankingItems.value;
  const q = rankingSearch.value.toLowerCase();
  return rankingItems.value.filter((r: FeeRankingItemView) => r.merchantName.toLowerCase().includes(q));
});

// Merchant Config state
const cfgMerchantSearch = ref("");
const editingMerchantChain = ref<string | null>(null);
const selectedMerchantForConfig = ref<MerchantListItemView | null>(null);
const merchantChainCustomState = ref<Record<string, { useCustom: boolean; rate: number }>>({});
const merchantChainEditState = ref({
  network: "",
  useCustom: false,
  rate: 0.85,
  editIndex: -1
});
const merchantChainConfig = computed(() =>
  platformConfig.value.map((p: PlatformGasConfigView) => {
    const mc = (merchantConfig.value as MerchantGasConfigView[]).find(
      (m: MerchantGasConfigView) => m.network === p.network
    );
    return mc ? { ...p, ...mc } : { ...p };
  })
);

function formatNumber(n: number): string {
  return Number(n).toLocaleString("en-US");
}

function formatDecimal(n: number): string {
  return Number(n).toFixed(2);
}

function formatFee(gasPerTx: number, exchangeRate: number, discount: number): string {
  const raw = gasPerTx * exchangeRate * discount;
  return raw.toFixed(6).replace(/(\.\d*[1-9])0+$|\.0+$/, "$1");
}

/** finalFeePerTx is USDT base unit (6 decimals) */
function formatFeeFromRaw(raw: number): string {
  const usdt = raw / 1_000_000;
  return usdt.toFixed(6).replace(/(\.\d*[1-9])0+$|\.0+$/, "$1");
}

const { ensureLoaded, getMainCoin } = useCoinStore();
const { list: coinList } = storeToRefs(useCoinStore());

const dateRangeValue = ref<[Date, Date] | null>(null);

// 从币种列表提取唯一网络（已防御空数组）
const networks = computed(() => {
  const seen = new Set<string>();
  (coinList.value ?? []).forEach((c) => {
    if (c.network) seen.add(c.network);
  });
  return Array.from(seen).sort();
});

// 默认日期范围：最近 30 天
function defaultDateRange(): [Date, Date] {
  const end = new Date();
  const start = new Date();
  start.setDate(start.getDate() - 30);
  return [start, end];
}

/** 从 route query 读取日期范围（若存在则解析为 [Date, Date]），否则返回默认值 */
function parseDateRangeFromQuery(): [Date, Date] {
  const from = route.query.from as string | undefined;
  const to = route.query.to as string | undefined;
  if (from && to && /^\d{4}-\d{2}-\d{2}$/.test(from) && /^\d{4}-\d{2}-\d{2}$/.test(to)) {
    const f = new Date(from + "T00:00:00");
    const t = new Date(to + "T00:00:00");
    if (!isNaN(f.getTime()) && !isNaN(t.getTime())) return [f, t];
  }
  return defaultDateRange();
}

/** 同步筛选条件到 route query */
function syncQuery(): void {
  const query: Record<string, string> = {};
  if (selectedNetwork.value) query.network = selectedNetwork.value;
  if (dateRange.from) query.from = dateRange.from;
  if (dateRange.to) query.to = dateRange.to;
  router.replace({ query }).catch(() => { /* ignore navigation duplicate */ });
}

function applyDateRange(): void {
  if (dateRangeValue.value) {
    const { from, to } = formatDateRangeValue(dateRangeValue.value);
    dateRange.from = from;
    dateRange.to = to;
  }
  syncQuery();
  void composableApplyDateRange();
}

function resetDateRange(): void {
  dateRangeValue.value = null;
  composableResetDateRange();
  syncQuery();
}

function onNetworkChange(): void {
  syncQuery();
  applyDateRange();
}

function formatGasDisplay(raw: number, network: string): string {
  const mainCoin = getMainCoin(network);
  if (!mainCoin) return String(raw);
  const balance = formatCoinBalance(String(raw), mainCoin.decimals);
  return `${balance} ${mainCoin.unit}`;
}

function goMerchantDetail(row: FeeRankingItemView): void {
  const query: Record<string, string> = { merchantName: row.merchantName };
  if (selectedNetwork.value) query.network = selectedNetwork.value;
  if (dateRange.from) query.from = dateRange.from;
  if (dateRange.to) query.to = dateRange.to;
  router.push({
    name: "merchant-fee-monitor",
    params: { merchantEcode: row.ecode },
    query
  });
}

async function goMerchantConfig(row: FeeRankingItemView): Promise<void> {
  // 切换到 Configuration tab → Merchant Config sub-tab
  activeTab.value = 'config';
  configSubTab.value = 'merchant';

  // 预选该商户
  const merchant: MerchantListItemView = {
    id: 0, // Ranking 中没有 id，使用 0 作为占位
    code: row.ecode,
    merchantName: row.merchantName
  };
  selectedMerchantForConfig.value = merchant;
  cfgMerchantSearch.value = row.merchantName;
  editingMerchantChain.value = null;
  await loadMerchantConfig(row.ecode);
  initMerchantChainState();
}

async function selectMerchantForConfig(row: MerchantListItemView): Promise<void> {
  selectedMerchantForConfig.value = row;
  cfgMerchantSearch.value = row.merchantName;
  editingMerchantChain.value = null;
  await loadMerchantConfig(row.code);
  initMerchantChainState();
}

function initMerchantChainState(): void {
  const state: Record<string, { useCustom: boolean; rate: number }> = {};
  platformConfig.value.forEach((p: PlatformGasConfigView) => {
    const existing = (merchantConfig.value as MerchantGasConfigView[]).find(
      (c: MerchantGasConfigView) => c.network === p.network
    );
    state[p.network] = existing
      ? { useCustom: true, rate: existing.discount }
      : { useCustom: false, rate: p.platformDiscount };
  });
  merchantChainCustomState.value = state;
}

function startEditMerchantChain(chain: PlatformGasConfigView, index: number): void {
  const state = merchantChainCustomState.value[chain.network] || {
    useCustom: false,
    rate: chain.platformDiscount
  };
  editingMerchantChain.value = chain.network;
  merchantChainEditState.value = {
    network: chain.network,
    useCustom: state.useCustom,
    rate: state.rate,
    editIndex: index
  };
}

function cancelEditMerchantChain(): void {
  editingMerchantChain.value = null;
}

function toggleCustomDiscount(): void {
  merchantChainEditState.value.useCustom = !merchantChainEditState.value.useCustom;
}

async function saveMerchantChain(chain: PlatformGasConfigView): Promise<void> {
  if (!selectedMerchantForConfig.value) return;
  const editState = merchantChainEditState.value;
  merchantConfigSaving.value = true;
  try {
    const existing = (merchantConfig.value as MerchantGasConfigView[]).find(
      (c: MerchantGasConfigView) => c.network === chain.network
    );
    const payload: MerchantGasConfigView = {
      ecode: selectedMerchantForConfig.value.code,
      network: chain.network,
      gasPerTx: chain.gasPerTx,
      referenceGas: chain.referenceGas,
      exchangeRate: chain.exchangeRate,
      discount: editState.useCustom ? editState.rate : chain.platformDiscount,
      finalFeePerTx: editState.useCustom
        ? (chain.gasPerTx / getGasDecimalsDivisor(chain.network)) * chain.exchangeRate * editState.rate * USDT_DECIMALS
        : chain.finalFeePerTx
    };
    if (existing?.id) {
      await updateMerchantGasConfig({ ...payload, id: existing.id });
    } else {
      await addMerchantGasConfig(payload);
    }
    merchantChainCustomState.value[chain.network] = {
      useCustom: editState.useCustom,
      rate: editState.rate
    };
    editingMerchantChain.value = null;
    await loadMerchantConfig(selectedMerchantForConfig.value.code);
  } catch (e) {
    /* toast handled by composable */
  } finally {
    merchantConfigSaving.value = false;
  }
}

function getGasDecimalsDivisor(network: string): number {
  const mainCoin = getMainCoin(network);
  return Math.pow(10, mainCoin?.decimals ?? 0);
}

/**
 * gasPerTx 是链上原始单位（wei/sun/lamport 等），finalFeePerTx 是 USDT base unit（×1e6）。
 * 预览: gasPerTx → 主币数量 × rate × discount × 1e6 → USDT base unit → formatFeeFromRaw
 */
const USDT_DECIMALS = 1e6;

function calcPlatformFeeRaw(chain: PlatformGasConfigView): number {
  const d = getGasDecimalsDivisor(chain.network);
  return (chain.gasPerTx / d) * chain.exchangeRate * chain.platformDiscount * USDT_DECIMALS;
}

function calcMerchantFinalFeeRaw(chain: PlatformGasConfigView): number {
  return chain.finalFeePerTx;
}

function customPreviewFee(chain: PlatformGasConfigView): number {
  if (!merchantChainEditState.value.useCustom) return chain.finalFeePerTx;
  const d = getGasDecimalsDivisor(chain.network);
  return (chain.gasPerTx / d) * chain.exchangeRate * merchantChainEditState.value.rate * USDT_DECIMALS;
}

function formatDecimalTrimmed(val: number, decimals: number): string {
  return val.toFixed(decimals).replace(/(\.\d*?[1-9])0+$|\.0+$/, '$1');
}

function formatUsdtFee(val: number): string {
  return formatFeeFromRaw(val);
}

/** 初始化（从 route query 恢复或使用默认值） */
async function initFromQuery(): Promise<void> {
  await ensureLoaded();

  // 网络：优先从 query 恢复，否则使用默认值
  const qNetwork = route.query.network as string | undefined;
  if (qNetwork && (networks.value ?? []).includes(qNetwork)) {
    selectedNetwork.value = qNetwork;
  } else if ((networks.value ?? []).length > 0 && !selectedNetwork.value) {
    selectedNetwork.value = networks.value[0];
  }

  // 日期范围：优先从 query 恢复，否则使用默认值
  dateRangeValue.value = parseDateRangeFromQuery();

  // 如果没有 query 参数，主动填充默认值到 URL
  if (!route.query.network && !route.query.from) {
    syncQuery();
  }

  applyDateRange();
}

// 侧边栏点击同一导航项不会 remount，通过 watch 检测路由变化并补上 query
watch(
  () => route.fullPath,
  () => {
    if (!route.query.from && !route.query.to) {
      void initFromQuery();
    }
  }
);

onMounted(async () => {
  await ensureLoaded();

  // 网络：优先从 query 恢复，否则使用默认值
  const qNetwork = route.query.network as string | undefined;
  if (qNetwork && (networks.value ?? []).includes(qNetwork)) {
    selectedNetwork.value = qNetwork;
  } else if ((networks.value ?? []).length > 0 && !selectedNetwork.value) {
    selectedNetwork.value = networks.value[0];
  }

  // 日期范围：优先从 query 恢复，否则使用默认值
  dateRangeValue.value = parseDateRangeFromQuery();

  // 首次进入无 query → 主动填充默认值到 URL
  if (!route.query.network && !route.query.from) {
    syncQuery();
  }

  applyDateRange();
});
</script>

<style scoped>
.fee-page { padding-bottom: 40px; }

.page-header { margin-bottom: 20px; }
.page-header-row { display: flex; align-items: center; gap: 12px; }
.page-header-row h1 { margin: 0; font-size: 22px; font-weight: 600; color: var(--ink-950); }

.back-btn {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 4px 10px; border: 1px solid var(--ink-200); border-radius: 6px;
  background: #fff; font-size: 12px; font-weight: 500; color: var(--ink-600);
  cursor: pointer; font-family: inherit;
}
.back-btn:hover { background: var(--ink-50); }

/* Tab + Date Row */
.tab-date-row {
  display: flex; align-items: center; justify-content: space-between;
  padding: 0 0 14px; margin-bottom: 16px; flex-wrap: wrap; gap: 10px;
}

.tab-bar { display: flex; gap: 4px; }
.tab-btn {
  padding: 7px 20px; border-radius: 8px; font-size: 13px; font-weight: 600;
  cursor: pointer; font-family: inherit;
  border: 1px solid var(--ink-200); background: #fff; color: var(--ink-600);
}
.tab-btn:hover:not(.active) { background: var(--ink-50); }
.tab-btn.active { background: var(--accent-600); color: #fff; border-color: var(--accent-600); }

.date-range-bar { display: flex; align-items: center; gap: 6px; }
.date-range-bar label { font-size: 12px; font-weight: 500; color: var(--ink-500); }
.date-range-bar input[type="date"] {
  padding: 4px 8px; border: 1px solid var(--ink-200); border-radius: 6px;
  font-size: 12px; font-family: inherit; color: var(--ink-800); background: #fff;
}
.date-range-bar input[type="date"]:focus { border-color: var(--accent-500); outline: none; }
.date-sep { color: var(--ink-300); font-size: 12px; }

.network-select {
  padding: 5px 10px; border: 1px solid var(--ink-200); border-radius: 6px;
  font-size: 12px; font-family: inherit; color: var(--ink-700);
  background: #fff; cursor: pointer;
}
.network-select:focus { border-color: var(--accent-500); outline: none; }

/* Metric Strip */
.metric-strip {
  display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; margin-bottom: 20px;
}
@media (max-width: 700px) { .metric-strip { grid-template-columns: 1fr; } }

.metric-card {
  background: #fff; border: 1px solid var(--ink-200); border-radius: 10px;
  padding: 18px 20px; position: relative;
}
.metric-card::before {
  content: ""; position: absolute; top: 0; left: 0; right: 0; height: 3px;
  border-radius: 3px 3px 0 0; background: var(--accent-600);
}
.metric-card:nth-child(2)::before { background: var(--success-500); }
.metric-card:nth-child(3)::before { background: var(--warning-500); }
.mc-value { font-size: 24px; font-weight: 700; color: var(--ink-950); line-height: 1.1; }
.mc-label { font-size: 12px; color: var(--ink-500); margin-top: 4px; }

/* Section Card */
.section-card {
  background: #fff; border: 1px solid var(--ink-200); border-radius: 12px;
  overflow: hidden; margin-bottom: 20px;
}
.section-card h2 {
  font-size: 13px; font-weight: 600; color: var(--ink-950);
  padding: 14px 20px; border-bottom: 1px solid var(--ink-100);
  display: flex; align-items: center; justify-content: space-between;
}
.section-card .body { padding: 0; }

.ranking-search {
  padding: 5px 10px; border: 1px solid var(--ink-200); border-radius: 7px;
  font-size: 12px; font-family: inherit; color: var(--ink-700); background: #fff; width: 200px;
}
.ranking-search:focus { border-color: var(--accent-500); outline: none; }
.ranking-search::placeholder { color: var(--ink-400); }

/* Tables */
table { width: 100%; border-collapse: collapse; }
thead th {
  text-align: left; padding: 10px 14px; font-size: 11px; font-weight: 600;
  letter-spacing: .04em; text-transform: uppercase; color: var(--ink-500);
  background: var(--ink-50); border-bottom: 1px solid var(--ink-200); white-space: nowrap;
}
tbody td {
  padding: 12px 14px; font-size: 13px; border-bottom: 1px solid var(--ink-50);
  vertical-align: middle;
}
tbody tr { cursor: pointer; transition: background .15s; }
tbody tr:hover { background: var(--ink-50); }
tbody tr:last-child td { border-bottom: none; }

/* Actions Cell */
.actions-cell {
  display: flex; align-items: center; gap: 8px;
}
.btn-action {
  padding: 4px 10px; border-radius: 5px; font-size: 11px; font-weight: 600;
  cursor: pointer; font-family: inherit; border: 1px solid transparent;
  transition: all .15s;
}
.btn-configure {
  background: var(--accent-50); color: var(--accent-700); border-color: var(--accent-200);
}
.btn-configure:hover { background: var(--accent-100); }
.btn-detail {
  background: var(--ink-50); color: var(--ink-700); border-color: var(--ink-200);
}
.btn-detail:hover { background: var(--ink-100); }

.row-chevron {
  display: inline-block; width: 18px; height: 18px; color: var(--ink-300);
  vertical-align: middle; margin-left: 4px;
}

.rank-badge {
  display: inline-flex; align-items: center; justify-content: center;
  min-width: 24px; padding: 2px 8px; border-radius: 20px;
  font-size: 11px; font-weight: 600; background: var(--ink-100); color: var(--ink-600);
}
.rank-badge.rank-top { background: var(--warning-50); color: var(--warning-700); }

.source-label {
  display: inline-block; font-size: 10px; font-weight: 600; padding: 1px 6px;
  border-radius: 3px; margin-right: 6px;
}
.source-label.custom { background: var(--warning-50); color: var(--warning-700); }
.source-label.platform { background: var(--ink-50); color: var(--ink-600); }

.network-badge {
  display: inline-block; font-size: 10px; font-weight: 600; padding: 1px 6px;
  border-radius: 3px; background: var(--ink-50); color: var(--ink-600);
}

.gas-ref { color: var(--ink-400); font-size: 11px; }

/* Pagination */
.pagination {
  display: flex; align-items: center; justify-content: space-between;
  padding: 12px 16px; border-top: 1px solid var(--ink-100);
  font-size: 12px; color: var(--ink-500); background: #fff;
}
.pagination-left { display: flex; align-items: center; gap: 14px; }
.items-per-page { display: flex; align-items: center; gap: 6px; color: var(--ink-500); }
.items-per-page select {
  height: 30px; padding: 0 28px 0 10px; border: 1px solid var(--ink-200);
  border-radius: 6px; background: #fff; color: var(--ink-600); font-size: 12px; font-family: inherit;
}
.pagination-pages { display: flex; gap: 4px; }
.pagination-pages button {
  width: 30px; height: 30px; border: 1px solid var(--ink-200); border-radius: 6px;
  background: #fff; font-size: 12px; font-weight: 500; color: var(--ink-600);
  cursor: pointer; display: grid; place-items: center; font-family: inherit;
}
.pagination-pages button:hover { background: var(--ink-50); }
.pagination-pages button.active { background: var(--accent-600); color: #fff; border-color: var(--accent-600); }
.pagination-pages button:disabled { color: var(--ink-300); cursor: not-allowed; }

/* Sub-tabs */
.sub-tab-bar {
  display: flex; gap: 2px; padding: 0 0 12px;
  border-bottom: 1px solid var(--ink-200); margin-bottom: 16px;
}
.sub-tab-btn {
  padding: 6px 16px; font-size: 12px; font-weight: 600; cursor: pointer;
  font-family: inherit; border: none; background: transparent; color: var(--ink-500);
  border-bottom: 2px solid transparent;
}
.sub-tab-btn.active { color: var(--accent-700); border-bottom-color: var(--accent-600); }

.config-header { font-size: 13px; font-weight: 600; color: var(--ink-700); padding: 8px 0 12px; }

/* Editing */
.edit-highlight { background: var(--warning-50); }
.edit-input { width: 100px; padding: 4px 8px; border: 1px solid var(--ink-200); border-radius: 5px; font-size: 12px; font-family: inherit; }
.edit-input--sm { width: 72px; }
.edit-input:focus { border-color: var(--accent-600); outline: none; }

.btn-edit {
  padding: 5px 12px; border: 1px solid var(--accent-500); border-radius: 6px;
  font-size: 12px; font-weight: 600; background: #fff; color: var(--accent-700);
  cursor: pointer; font-family: inherit;
}
.btn-edit:hover { background: var(--accent-50); }

.btn-save {
  padding: 6px 16px; border: none; border-radius: 7px; font-size: 12px; font-weight: 600;
  background: var(--accent-600); color: #fff; cursor: pointer; font-family: inherit;
}
.btn-save:hover { background: var(--accent-700); }
.btn-save:disabled { opacity: .5; cursor: not-allowed; }

.btn-cancel {
  padding: 6px 16px; border: 1px solid var(--ink-200); border-radius: 7px; font-size: 12px;
  font-weight: 600; background: #fff; color: var(--ink-600); cursor: pointer; font-family: inherit;
}
.btn-cancel:hover { background: var(--ink-50); }

.edit-actions { display: flex; gap: 8px; }

/* Merchant Detail */
.merchant-view-control-row {
  display: flex; align-items: center; justify-content: space-between;
  gap: 16px; margin-bottom: 16px; flex-wrap: wrap;
}

.merchant-view-toggle { display: flex; gap: 3px; }
.mv-toggle-btn {
  padding: 5px 14px; border: 1px solid var(--ink-200); border-radius: 6px;
  font-size: 12px; font-weight: 600; background: #fff; color: var(--ink-500);
  cursor: pointer; font-family: inherit;
}
.mv-toggle-btn.active { background: var(--accent-600); color: #fff; border-color: var(--accent-600); }

.chart-section {
  background: #fff; border: 1px solid var(--ink-200); border-radius: 12px;
  padding: 16px 20px; margin-bottom: 16px;
}
.chart-section h3 {
  font-size: 13px; font-weight: 600; color: var(--ink-950);
  margin: 0 0 12px; display: flex; align-items: center; justify-content: space-between;
}

.view-toggle.icon-toggle { display: flex; gap: 2px; }
.view-toggle-btn {
  padding: 4px 6px; border-radius: 6px; display: inline-flex; align-items: center;
  background: transparent; border: none; cursor: pointer; color: var(--ink-400);
}
.view-toggle-btn.active { color: var(--ink-900); background: var(--ink-100); }

.merchant-selector-wrap { padding: 0 0 14px; }
.merchant-selector-bar { display: flex; gap: 10px; }
.merchant-input-group { position: relative; flex: 1; min-width: 200px; }
.merchant-input-group input[type="text"] {
  width: 100%; padding: 7px 36px 7px 12px; border: 1px solid var(--ink-200); border-radius: 7px;
  font-size: 13px; font-family: inherit; color: var(--ink-700); background: #fff; min-height: 38px;
}
.merchant-input-group input:focus { border-color: var(--accent-600); outline: none; box-shadow: 0 0 0 3px var(--accent-100); }

.search-chevron {
  position: absolute; right: 10px; top: 50%; transform: translateY(-50%);
  width: 16px; height: 16px; color: var(--ink-400); pointer-events: none;
  transition: color .15s, transform .15s;
}

/* Merchant Dropdown */
.merchant-dropdown {
  display: none; position: absolute; top: 100%; left: 0; right: 0;
  margin-top: 4px; background: #fff; border: 1px solid var(--ink-200); border-radius: 10px;
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.12); z-index: 100;
  max-height: 220px; overflow-y: auto;
}
.merchant-dropdown.visible { display: block; }
.merchant-dropdown .dd-row {
  display: flex; align-items: center; justify-content: space-between;
  padding: 10px 16px; cursor: pointer;
  transition: background .15s; border-bottom: 1px solid var(--ink-50);
}
.merchant-dropdown .dd-row:hover { background: var(--accent-50); }
.merchant-dropdown .dd-row:last-child { border-bottom: none; }
.merchant-dropdown .dd-name { font-size: 13px; font-weight: 500; color: var(--ink-950); }
.merchant-dropdown .dd-meta { display: flex; align-items: center; gap: 10px; font-size: 12px; color: var(--ink-500); }
.merchant-dropdown .dd-empty { padding: 12px 16px; font-size: 12px; color: var(--ink-500); text-align: center; }
.merchant-dropdown .dd-load-more {
  padding: 10px 16px; font-size: 12px; font-weight: 500; color: var(--accent-600);
  text-align: center; cursor: pointer; border-top: 1px solid var(--ink-50);
}
.merchant-dropdown .dd-load-more:hover { background: var(--accent-50); }

/* Tier Badge */
.tier-badge {
  display: inline-block; font-size: 10px; font-weight: 600;
  padding: 1px 8px; border-radius: 3px;
  background: var(--ink-100); color: var(--ink-600);
}
.tier-badge.gold { background: #fef9e7; color: #b7950b; }
.tier-badge.silver { background: #f0f0f0; color: #5a6a7a; }

/* Merchant Info Card */
.merchant-info-card {
  background: #fff; border: 1px solid var(--ink-200); border-radius: 12px;
  padding: 20px 24px; margin-bottom: 16px;
}
.merchant-info-card .mi-row { display: flex; align-items: center; gap: 12px; }
.merchant-info-card h2 { font-size: 18px; font-weight: 600; color: var(--ink-950); margin: 0; }

/* Status Dots */
.status-dot {
  display: inline-flex; align-items: center; gap: 5px; font-size: 11px; font-weight: 600;
  padding: 2px 10px; border-radius: 100px; white-space: nowrap;
}
.status-dot::before {
  content: ""; display: inline-block; width: 5px; height: 5px; border-radius: 50%; flex-shrink: 0;
}
.status-dot.active { background: var(--success-50); color: var(--success-700); }
.status-dot.active::before { background: var(--success-500); }
.status-dot.pending { background: var(--warning-50); color: var(--warning-700); }
.status-dot.pending::before { background: var(--warning-500); }
.status-dot.inactive { background: var(--ink-100); color: var(--ink-500); }
.status-dot.inactive::before { background: var(--ink-400); }

/* Config Panel */
.config-panel {
  background: #fff; border: 1px solid var(--ink-200); border-radius: 12px;
  overflow: hidden; margin-bottom: 20px;
}
.config-panel h3 {
  font-size: 13px; font-weight: 600; color: var(--ink-950);
  padding: 14px 20px; border-bottom: 1px solid var(--ink-100); margin: 0;
}
.config-panel .body { padding: 0; }
.config-note {
  font-size: 12px; color: var(--ink-500); padding: 12px 20px;
  background: var(--ink-50); border-bottom: 1px solid var(--ink-100);
  line-height: 1.5;
}

/* Discount Styles */
.superseded-discount { text-decoration: line-through; color: var(--ink-400); }
.active-discount { color: var(--accent-700); font-weight: 500; }
.cfg-highlight-row { background: var(--warning-50); }
.fee-source-label {
  display: block; font-size: 11px; color: var(--ink-400); margin-top: 2px;
}

/* Inline Edit Row */
.inline-edit-row { background: var(--ink-50); }
.inline-edit-row td { padding: 0 !important; }
.inline-edit-detail { padding: 16px 20px; }
.ied-header { font-size: 13px; margin-bottom: 12px; color: var(--ink-800); }
.ied-fields { display: flex; gap: 24px; margin-bottom: 12px; flex-wrap: wrap; }
.ied-field { display: flex; align-items: center; gap: 8px; font-size: 12px; color: var(--ink-600); }
.ied-field input[type="number"] {
  width: 80px; padding: 5px 8px; border: 1px solid var(--ink-200); border-radius: 5px;
  font-size: 13px; font-family: inherit; text-align: right;
}
.ied-field input[type="number"]:focus { border-color: var(--accent-600); outline: none; }
.ied-fee-preview {
  display: flex; gap: 20px; margin-bottom: 12px;
  padding: 10px 14px; background: #fff; border-radius: 8px; border: 1px solid var(--ink-200);
}
.ied-fee-item { display: flex; flex-direction: column; gap: 2px; }
.ied-fee-label { font-size: 11px; color: var(--ink-400); text-transform: uppercase; }
.ied-fee-value { font-size: 18px; font-weight: 700; color: var(--ink-950); }
.ied-fee-value.muted { color: var(--ink-300); }
.ied-actions { display: flex; gap: 8px; }

/* Mini Toggle Switch */
.mini-toggle {
  width: 40px; height: 22px; border-radius: 12px;
  background: var(--ink-200); cursor: pointer; position: relative;
  transition: background .15s; flex-shrink: 0;
}
.mini-toggle::after {
  content: ""; width: 18px; height: 18px; border-radius: 50%;
  background: #fff; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.15);
  position: absolute; top: 2px; left: 2px;
  transition: transform .15s;
}
.mini-toggle.on { background: var(--accent-600); }
.mini-toggle.on::after { transform: translateX(18px); }

/* Empty State */
.empty-state {
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  min-height: 240px; padding: 48px 24px; background: #fff;
  border: 1px solid var(--ink-200); border-radius: 10px; margin-bottom: 16px;
}
.empty-state .es-icon { font-size: 32px; margin-bottom: 12px; }
.empty-state h3 { font-size: 15px; color: var(--ink-800); margin: 0 0 8px; font-weight: 600; }
.empty-state p { font-size: 13px; color: var(--ink-500); margin: 0; }

.merchant-config-detail { margin-top: 0; }

/* Buttons */
.btn { cursor: pointer; font-family: inherit; }
.btn-primary {
  padding: 8px 18px; border-radius: 6px; border: 1px solid var(--accent-600);
  background: var(--accent-600); color: #fff; font-size: 13px; font-weight: 600;
}
.btn-primary:hover { background: var(--accent-700); }
.btn-primary:disabled { opacity: .4; cursor: not-allowed; }
.btn-secondary {
  padding: 6px 14px; border-radius: 6px; border: 1px solid var(--ink-300);
  background: #fff; color: var(--ink-600); font-size: 12px; font-weight: 500;
}
.btn-secondary:hover { background: var(--ink-50); }
.btn-sm { padding: 4px 12px; font-size: 11px; }

/* States */
.state-block {
  text-align: center; padding: 48px 24px; background: #fff;
  border: 1px solid var(--ink-200); border-radius: 10px; margin-bottom: 16px;
}
.state-block strong { display: block; font-size: 14px; color: var(--ink-800); margin-bottom: 6px; }
.state-block span { font-size: 13px; color: var(--ink-500); }
.state-block--error { border-color: var(--danger-200); }
</style>
