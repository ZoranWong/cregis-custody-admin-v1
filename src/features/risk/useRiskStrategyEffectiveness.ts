import { computed, onMounted, reactive, ref } from "vue";
import { fetchRiskStrategyEffectiveness } from "@/api/risk";
import { useUiStore } from "@/stores/ui";
import type { RiskStrategyEffectivenessRequest, RiskStrategyEffectivenessResponse } from "@/features/risk/strategyTypes";

export function useRiskStrategyEffectiveness(ruleId: string, initial: RiskStrategyEffectivenessRequest = {}) {
  const uiStore = useUiStore();
  const loading = ref(false);
  const errorMessage = ref("");
  const dashboard = ref<RiskStrategyEffectivenessResponse | null>(null);
  const filters = reactive<RiskStrategyEffectivenessRequest>({
    measurementWindow: "30d",
    ...initial
  });

  const falsePositivePercent = computed(() => percent(dashboard.value?.falsePositiveRate));
  const falseNegativePercent = computed(() => percent(dashboard.value?.falseNegativeRate));
  const hitDelta = computed(() => {
    const simulation = dashboard.value?.thresholdSimulation;
    return simulation ? simulation.hitsAfter - simulation.hitsBefore : 0;
  });

  async function load(): Promise<void> {
    loading.value = true;
    errorMessage.value = "";
    try {
      dashboard.value = await fetchRiskStrategyEffectiveness(ruleId, filters);
    } catch (caught) {
      errorMessage.value = caught instanceof Error ? caught.message : "Risk effectiveness unavailable.";
      uiStore.showToast("error", "Unable to load effectiveness", errorMessage.value);
    } finally {
      loading.value = false;
    }
  }

  function updateFilter(next: Partial<RiskStrategyEffectivenessRequest>): void {
    Object.assign(filters, next);
    void load();
  }

  onMounted(() => {
    void load();
  });

  return {
    filters,
    loading,
    errorMessage,
    dashboard,
    falsePositivePercent,
    falseNegativePercent,
    hitDelta,
    load,
    updateFilter
  };
}

function percent(value: number | undefined): string {
  return `${Math.round((value ?? 0) * 1000) / 10}%`;
}
