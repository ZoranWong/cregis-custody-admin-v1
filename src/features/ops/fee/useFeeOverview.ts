import { computed, reactive, ref } from "vue";
import {
  fetchFeeOverview,
  fetchFeeRanking,
  type FeeOverviewQuery,
  type FeeRankingQuery
} from "@/api/operationsFee";
import { useUiStore } from "@/stores/ui";
import type {
  FeeOverviewView,
  FeeRankingItemView,
  FeeRankingResponseView
} from "@/features/ops/fee/types";

export function useFeeOverview() {
  const uiStore = useUiStore();

  const loading = ref(false);
  const loadError = ref("");
  const activeTab = ref<"overview" | "config">("overview");

  const dateRange = reactive({ from: "", to: "" });
  const appliedDateRange = reactive({ from: "", to: "" });

  const selectedNetwork = ref("");

  const overview = ref<FeeOverviewView | null>(null);
  const ranking = ref<FeeRankingResponseView | null>(null);

  const rankingFilters = reactive<FeeRankingQuery>({ pageNum: 1, pageSize: 10 });

  const rankingItems = computed<FeeRankingItemView[]>(() => ranking.value?.records ?? []);
  const rankingPagination = computed(() => ({
    page: ranking.value?.current ?? 1,
    pageSize: ranking.value?.size ?? 10,
    totalPages: ranking.value?.pages ?? 0,
    totalCount: ranking.value?.total ?? 0
  }));

  function buildNetworkParam(): string | undefined {
    return selectedNetwork.value || undefined;
  }

  async function loadOverview(): Promise<void> {
    const query: FeeOverviewQuery = {};
    if (appliedDateRange.from) query.startDate = appliedDateRange.from;
    if (appliedDateRange.to) query.endDate = appliedDateRange.to;
    const network = buildNetworkParam();
    if (network) query.network = network;
    try {
      overview.value = await fetchFeeOverview(query);
    } catch (e) {
      uiStore.showToast("error", "Fee overview unavailable", e instanceof Error ? e.message : "Try again.");
    }
  }

  async function loadRanking(overrides: Partial<FeeRankingQuery> = {}): Promise<void> {
    Object.assign(rankingFilters, overrides);
    const query: FeeRankingQuery = { ...rankingFilters };
    if (appliedDateRange.from) query.startDate = appliedDateRange.from;
    if (appliedDateRange.to) query.endDate = appliedDateRange.to;
    const network = buildNetworkParam();
    if (network) query.network = network;
    try {
      ranking.value = await fetchFeeRanking(query);
    } catch (e) {
      uiStore.showToast("error", "Fee ranking unavailable", e instanceof Error ? e.message : "Try again.");
    }
  }

  async function loadMainData(): Promise<void> {
    loading.value = true;
    loadError.value = "";
    try {
      await Promise.all([loadOverview(), loadRanking()]);
    } catch (e) {
      loadError.value = e instanceof Error ? e.message : "Failed to load Fee Monitor data.";
    } finally {
      loading.value = false;
    }
  }

  async function applyDateRange(): Promise<void> {
    appliedDateRange.from = dateRange.from;
    appliedDateRange.to = dateRange.to;
    await loadMainData();
  }

  function resetDateRange(): void {
    dateRange.from = "";
    dateRange.to = "";
    appliedDateRange.from = "";
    appliedDateRange.to = "";
  }

  return {
    loading,
    loadError,
    activeTab,
    dateRange,
    appliedDateRange,
    selectedNetwork,
    overview,
    ranking,
    rankingItems,
    rankingPagination,
    loadOverview,
    loadRanking,
    loadMainData,
    applyDateRange,
    resetDateRange
  };
}
