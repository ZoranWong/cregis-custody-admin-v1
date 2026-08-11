import { computed, onMounted, reactive, ref } from "vue";
import { fetchRiskCaseQueue } from "@/api/risk";
import { useUiStore } from "@/stores/ui";
import type { RiskCaseQueueItem, RiskCaseQueueRequest, RiskCaseQueueResponse } from "@/features/risk/types";

export function useRiskQueue(initial: RiskCaseQueueRequest = {}) {
  const uiStore = useUiStore();
  const loading = ref(false);
  const errorMessage = ref("");
  const queue = ref<RiskCaseQueueResponse | null>(null);
  const filters = reactive<RiskCaseQueueRequest>({
    tab: "disposition",
    page: 1,
    pageSize: 20,
    ...initial
  });

  const cases = computed<RiskCaseQueueItem[]>(() => queue.value?.items ?? []);
  const pagination = computed(() => queue.value?.pagination ?? { page: 1, pageSize: 20, totalPages: 0, totalCount: 0 });

  async function load(): Promise<void> {
    loading.value = true;
    errorMessage.value = "";
    try {
      queue.value = await fetchRiskCaseQueue(filters);
    } catch (caught) {
      errorMessage.value = caught instanceof Error ? caught.message : "Risk queue unavailable.";
      uiStore.showToast("error", "Unable to load risk cases", errorMessage.value);
    } finally {
      loading.value = false;
    }
  }

  function updateFilter(next: Partial<RiskCaseQueueRequest>): void {
    Object.assign(filters, next, { page: next.page ?? 1 });
    void load();
  }

  onMounted(() => {
    void load();
  });

  return {
    filters,
    loading,
    errorMessage,
    queue,
    cases,
    pagination,
    load,
    updateFilter
  };
}
