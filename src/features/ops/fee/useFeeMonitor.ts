import { computed, reactive, ref } from "vue";
import { useFeeOverview } from "@/features/ops/fee/useFeeOverview";
import { usePlatformGasConfig } from "@/features/ops/fee/usePlatformGasConfig";
import { useMerchantGasConfig } from "@/features/ops/fee/useMerchantGasConfig";

export function useFeeMonitor() {
  const overview = useFeeOverview();
  const platform = usePlatformGasConfig();
  const merchant = useMerchantGasConfig();

  const configSubTab = ref<"platform" | "merchant">("platform");

  async function loadMainData(): Promise<void> {
    overview.loading.value = true;
    overview.loadError.value = "";
    try {
      await Promise.all([
        overview.loadOverview(),
        overview.loadRanking(),
        platform.loadPlatformConfig()
      ]);
    } catch (e) {
      overview.loadError.value = e instanceof Error ? e.message : "Failed to load Fee Monitor data.";
    } finally {
      overview.loading.value = false;
    }
  }

  async function applyDateRange(): Promise<void> {
    overview.appliedDateRange.from = overview.dateRange.from;
    overview.appliedDateRange.to = overview.dateRange.to;
    await loadMainData();
  }

  function resetDateRange(): void {
    overview.dateRange.from = "";
    overview.dateRange.to = "";
    overview.appliedDateRange.from = "";
    overview.appliedDateRange.to = "";
  }

  return {
    // Overview
    loading: overview.loading,
    loadError: overview.loadError,
    activeTab: overview.activeTab,
    dateRange: overview.dateRange,
    selectedNetwork: overview.selectedNetwork,
    overview: overview.overview,
    rankingItems: overview.rankingItems,
    rankingPagination: overview.rankingPagination,
    loadRanking: overview.loadRanking,
    // Config tabs
    configSubTab,
    // Platform config
    platformConfig: platform.platformConfig,
    editForm: platform.editForm,
    configSaving: platform.configSaving,
    startEditChain: platform.startEditChain,
    cancelEditChain: platform.cancelEditChain,
    saveChainConfig: platform.saveChainConfig,
    isEditing: platform.isEditing,
    // Merchant config
    merchantConfig: merchant.merchantConfig,
    merchantConfigSaving: merchant.merchantConfigSaving,
    loadMerchantConfig: merchant.loadMerchantConfig,
    // Orchestrated actions
    loadMainData,
    applyDateRange,
    resetDateRange
  };
}
