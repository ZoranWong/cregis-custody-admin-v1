import { computed, onMounted, reactive, ref } from "vue";
import { fetchComplianceCases } from "@/api/compliance";
import { useUiStore } from "@/stores/ui";
import type { ComplianceCaseQueueItem, ComplianceCaseQueueRequest, ComplianceCaseQueueResponse } from "@/features/compliance/types";

export function useComplianceQueue(initial: ComplianceCaseQueueRequest = {}) {
  const uiStore = useUiStore();
  const loading = ref(false);
  const errorMessage = ref("");
  const queue = ref<ComplianceCaseQueueResponse | null>(null);
  const filters = reactive<ComplianceCaseQueueRequest>({
    tab: "all",
    page: 1,
    pageSize: 20,
    sortField: "priority",
    sortDirection: "desc",
    ...initial
  });

  const cases = computed<ComplianceCaseQueueItem[]>(() => queue.value?.items ?? []);
  const pagination = computed(() => queue.value?.pagination ?? { page: 1, pageSize: 20, totalPages: 0, totalCount: 0 });

  async function load(): Promise<void> {
    loading.value = true;
    errorMessage.value = "";
    try {
      queue.value = await fetchComplianceCases({ ...filters });
    } catch (caught) {
      errorMessage.value = caught instanceof Error ? caught.message : "Compliance queue unavailable.";
      uiStore.showToast("error", "Unable to load compliance cases", errorMessage.value);
    } finally {
      loading.value = false;
    }
  }

  function updateFilter(next: Partial<ComplianceCaseQueueRequest>): void {
    Object.assign(filters, next, { page: next.page ?? 1 });
    void load();
  }

  function toggleSort(sortField: NonNullable<ComplianceCaseQueueRequest["sortField"]>): void {
    const sortDirection = filters.sortField === sortField && filters.sortDirection === "desc" ? "asc" : "desc";
    updateFilter({ sortField, sortDirection });
  }

  onMounted(() => {
    void load();
  });

  return { filters, loading, errorMessage, queue, cases, pagination, load, updateFilter, toggleSort };
}
