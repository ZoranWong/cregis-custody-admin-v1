import { ref } from "vue";
import {
  fetchMerchantGasConfigList,
  type MerchantGasConfigQuery
} from "@/api/operationsFee";
import { useUiStore } from "@/stores/ui";
import type { MerchantGasConfigView } from "@/features/ops/fee/types";

export function useMerchantGasConfig() {
  const uiStore = useUiStore();

  const merchantConfig = ref<MerchantGasConfigView[]>([]);
  const merchantConfigLoading = ref(false);
  const merchantConfigSaving = ref(false);

  async function loadMerchantConfig(ecode: string): Promise<void> {
    merchantConfigLoading.value = true;
    try {
      const query: MerchantGasConfigQuery = { ecode };
      merchantConfig.value = await fetchMerchantGasConfigList(query);
    } catch (e) {
      uiStore.showToast("error", "Merchant config unavailable", e instanceof Error ? e.message : "Try again.");
    } finally {
      merchantConfigLoading.value = false;
    }
  }

  return {
    merchantConfig,
    merchantConfigLoading,
    merchantConfigSaving,
    loadMerchantConfig
  };
}
