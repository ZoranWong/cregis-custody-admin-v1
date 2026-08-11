import { onMounted, ref } from "vue";
import { fetchOpsNotifications } from "@/api/operations";
import { useUiStore } from "@/stores/ui";
import type { OpsMerchantNotificationRecordView } from "@/types/models";

export function useOpsMessageNotification() {
  const uiStore = useUiStore();
  const loading = ref(false);
  const records = ref<OpsMerchantNotificationRecordView[]>([]);

  async function load(): Promise<void> {
    loading.value = true;
    try {
      records.value = await fetchOpsNotifications();
    } catch (caught) {
      uiStore.showToast("error", "Unable to load notifications", caught instanceof Error ? caught.message : "Notification history unavailable.");
    } finally {
      loading.value = false;
    }
  }

  onMounted(() => {
    void load();
  });

  return { loading, records, load };
}
