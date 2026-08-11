import { computed, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { fetchOpsMerchantDetail, type OpsMerchantNotificationRequest } from "@/api/operations";
import { useUiStore } from "@/stores/ui";
import type { OpsMerchantDetailView } from "@/types/models";

export function useOpsMerchantDetail() {
  const route = useRoute();
  const router = useRouter();
  const uiStore = useUiStore();
  const loading = ref(false);
  const sending = ref(false);
  const detail = ref<OpsMerchantDetailView | null>(null);
  const merchantId = computed(() => String(route.params.merchantId || ""));

  async function load(): Promise<void> {
    if (!merchantId.value) {
      return;
    }
    loading.value = true;
    try {
      detail.value = await fetchOpsMerchantDetail(merchantId.value);
    } catch (caught) {
      uiStore.showToast("error", "Unable to load merchant", caught instanceof Error ? caught.message : "Merchant detail unavailable.");
    } finally {
      loading.value = false;
    }
  }

  async function backToList(): Promise<void> {
    await router.push("/merchants");
  }

  async function sendNotification(request?: Partial<OpsMerchantNotificationRequest>): Promise<void> {
    if (!detail.value) {
      return;
    }
    sending.value = true;
    try {
      const title = request?.title || "Operations notice";
      detail.value.traceRecords = [
        {
          timestamp: new Date().toISOString(),
          type: request?.type || "announcement",
          description: `${title} staged from Merchant Management.`
        },
        ...detail.value.traceRecords
      ];
      uiStore.showToast("info", "Notification not sent", "Canonical merchant detail is read-only in this surface.");
    } catch (caught) {
      uiStore.showToast("error", "Unable to send notification", caught instanceof Error ? caught.message : "Notification was not recorded.");
    } finally {
      sending.value = false;
    }
  }

  onMounted(() => {
    void load();
  });

  return { loading, sending, detail, merchantId, load, backToList, sendNotification };
}
