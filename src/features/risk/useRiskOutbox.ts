import { computed, onMounted, reactive, ref } from "vue";
import { fetchRiskOutbox, fetchRiskOutboxNotification } from "@/api/risk";
import { useUiStore } from "@/stores/ui";
import type { RiskOutboxNotification, RiskOutboxRequest, RiskOutboxResponse } from "@/features/risk/types";

export function useRiskOutbox(initial: RiskOutboxRequest = {}) {
  const uiStore = useUiStore();
  const loading = ref(false);
  const detailLoading = ref(false);
  const errorMessage = ref("");
  const outbox = ref<RiskOutboxResponse | null>(null);
  const selected = ref<RiskOutboxNotification | null>(null);
  const filters = reactive<RiskOutboxRequest>({
    page: 1,
    pageSize: 20,
    ...initial
  });

  const notifications = computed<RiskOutboxNotification[]>(() => outbox.value?.items ?? []);
  const pagination = computed(() => outbox.value?.pagination ?? { page: 1, pageSize: 20, totalPages: 0, totalCount: 0 });

  async function load(): Promise<void> {
    loading.value = true;
    errorMessage.value = "";
    try {
      outbox.value = await fetchRiskOutbox(filters);
    } catch (caught) {
      errorMessage.value = caught instanceof Error ? caught.message : "Risk outbox unavailable.";
      uiStore.showToast("error", "Unable to load risk outbox", errorMessage.value);
    } finally {
      loading.value = false;
    }
  }

  async function openNotification(notificationId: string): Promise<void> {
    detailLoading.value = true;
    try {
      selected.value = await fetchRiskOutboxNotification(notificationId);
    } catch (caught) {
      uiStore.showToast("error", "Unable to load notification", caught instanceof Error ? caught.message : "Notification unavailable.");
    } finally {
      detailLoading.value = false;
    }
  }

  function updateFilter(next: Partial<RiskOutboxRequest>): void {
    Object.assign(filters, next, { page: next.page ?? 1 });
    void load();
  }

  onMounted(() => {
    void load();
  });

  return {
    filters,
    loading,
    detailLoading,
    errorMessage,
    outbox,
    selected,
    notifications,
    pagination,
    load,
    openNotification,
    updateFilter
  };
}
