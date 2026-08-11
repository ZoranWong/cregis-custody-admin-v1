import { computed, onMounted, reactive, ref } from "vue";
import { fetchComplianceOutbox, fetchComplianceOutboxNotification } from "@/api/compliance";
import { useUiStore } from "@/stores/ui";
import type { ComplianceOutboxNotification, ComplianceOutboxRequest, ComplianceOutboxResponse } from "@/features/compliance/types";

export function useComplianceOutbox(initial: ComplianceOutboxRequest = {}) {
  const uiStore = useUiStore();
  const loading = ref(false);
  const detailLoading = ref(false);
  const errorMessage = ref("");
  const outbox = ref<ComplianceOutboxResponse | null>(null);
  const selected = ref<ComplianceOutboxNotification | null>(null);
  const filters = reactive<ComplianceOutboxRequest>({
    page: 1,
    pageSize: 20,
    sortField: "sent_at",
    sortDirection: "desc",
    ...initial
  });

  const notifications = computed<ComplianceOutboxNotification[]>(() => outbox.value?.items ?? []);
  const pagination = computed(() => outbox.value?.pagination ?? { page: 1, pageSize: 20, totalPages: 0, totalCount: 0 });

  async function load(): Promise<void> {
    loading.value = true;
    errorMessage.value = "";
    try {
      outbox.value = await fetchComplianceOutbox({ ...filters });
    } catch (caught) {
      errorMessage.value = caught instanceof Error ? caught.message : "Compliance outbox unavailable.";
      uiStore.showToast("error", "Unable to load compliance outbox", errorMessage.value);
    } finally {
      loading.value = false;
    }
  }

  async function openNotification(notificationId: string): Promise<void> {
    detailLoading.value = true;
    try {
      selected.value = await fetchComplianceOutboxNotification(notificationId);
    } catch (caught) {
      uiStore.showToast("error", "Unable to load notification", caught instanceof Error ? caught.message : "Notification unavailable.");
    } finally {
      detailLoading.value = false;
    }
  }

  function closeNotification(): void {
    selected.value = null;
  }

  function updateFilter(next: Partial<ComplianceOutboxRequest>): void {
    Object.assign(filters, next, { page: next.page ?? 1 });
    void load();
  }

  function toggleSort(): void {
    updateFilter({ sortField: "sent_at", sortDirection: filters.sortDirection === "desc" ? "asc" : "desc" });
  }

  onMounted(() => {
    void load();
  });

  return { filters, loading, detailLoading, errorMessage, outbox, selected, notifications, pagination, load, openNotification, closeNotification, updateFilter, toggleSort };
}
