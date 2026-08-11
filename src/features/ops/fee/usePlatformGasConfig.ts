import { reactive, ref } from "vue";
import {
  fetchPlatformGasConfigList,
  updatePlatformGasConfig
} from "@/api/operationsFee";
import { useUiStore } from "@/stores/ui";
import type { PlatformGasConfigView } from "@/features/ops/fee/types";

export function usePlatformGasConfig() {
  const uiStore = useUiStore();

  const platformConfig = ref<PlatformGasConfigView[]>([]);
  const editingChain = ref<string | null>(null);
  const editForm = reactive<Partial<PlatformGasConfigView>>({});
  const configSaving = ref(false);

  async function loadPlatformConfig(): Promise<void> {
    try {
      platformConfig.value = await fetchPlatformGasConfigList();
    } catch (e) {
      uiStore.showToast("error", "Platform config unavailable", e instanceof Error ? e.message : "Try again.");
    }
  }

  function startEditChain(network: string): void {
    const item = platformConfig.value.find((c: PlatformGasConfigView) => c.network === network);
    if (!item) return;
    editingChain.value = network;
    editForm.gasPerTx = item.gasPerTx;
    editForm.exchangeRate = item.exchangeRate;
    editForm.platformDiscount = item.platformDiscount;
  }

  function cancelEditChain(): void {
    editingChain.value = null;
    Object.assign(editForm, { gasPerTx: undefined, exchangeRate: undefined, platformDiscount: undefined });
  }

  async function saveChainConfig(): Promise<void> {
    const item = platformConfig.value.find((c: PlatformGasConfigView) => c.network === editingChain.value);
    if (!item) return;
    configSaving.value = true;
    try {
      await updatePlatformGasConfig({
        id: item.id,
        network: item.network,
        gasPerTx: editForm.gasPerTx ?? item.gasPerTx,
        referenceGas: item.referenceGas,
        exchangeRate: editForm.exchangeRate ?? item.exchangeRate,
        platformDiscount: editForm.platformDiscount ?? item.platformDiscount,
        finalFeePerTx: item.finalFeePerTx
      });
      cancelEditChain();
      await loadPlatformConfig();
      uiStore.showToast("success", "Configuration updated", `Chain ${item.network} updated successfully.`);
    } catch (e) {
      uiStore.showToast("error", "Save failed", e instanceof Error ? e.message : "Unable to save configuration.");
    } finally {
      configSaving.value = false;
    }
  }

  function isEditing(network: string): boolean {
    return editingChain.value === network;
  }

  return {
    platformConfig,
    editingChain,
    editForm,
    configSaving,
    loadPlatformConfig,
    startEditChain,
    cancelEditChain,
    saveChainConfig,
    isEditing
  };
}
