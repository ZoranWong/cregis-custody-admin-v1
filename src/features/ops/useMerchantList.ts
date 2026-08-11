import { computed, onMounted, reactive, ref } from "vue";
import { useRouter } from "vue-router";
import { fetchOpsMerchants, type OpsMerchantQuery } from "@/api/operations";
import { useUiStore } from "@/stores/ui";
import type { OpsMerchantListResponse } from "@/types/models";

export function useOpsMerchantList(initial: OpsMerchantQuery = {}) {
  const router = useRouter();
  const uiStore = useUiStore();
  const loading = ref(false);
  const response = ref<OpsMerchantListResponse | null>(null);
  const filters = reactive<OpsMerchantQuery>({
    search: "",
    status: "all",
    tier: "all",
    expiryRange: "all",
    sort: "expiry_asc",
    page: 1,
    pageSize: 10,
    ...initial
  });

  const records = computed(() => response.value?.records ?? []);
  const summary = computed(() => response.value?.summary ?? { total: 0, renewalWarning: 0, expired: 0 });
  const pagination = computed(() => response.value?.pagination ?? { page: 1, pageSize: 10, totalCount: 0, totalPages: 0 });
  const filterOptions = computed(() => response.value?.filterOptions ?? {
    statusOptions: [],
    tierOptions: [],
    expiryRangeOptions: [],
    sortOptions: []
  });

  async function load(): Promise<void> {
    loading.value = true;
    try {
      response.value = await fetchOpsMerchants(filters);
    } catch (caught) {
      uiStore.showToast("error", "Unable to load merchants", caught instanceof Error ? caught.message : "Merchant management unavailable.");
    } finally {
      loading.value = false;
    }
  }

  async function updateFilters(next: Partial<OpsMerchantQuery>): Promise<void> {
    Object.assign(filters, next, { page: next.page ?? 1 });
    await load();
  }

  function openDetail(merchantId: string): void {
    void router.push({ name: "merchant-detail", params: { merchantId } });
  }

  onMounted(() => {
    void load();
  });

  function goToPage(page: number): Promise<void> {
    return updateFilters({ page });
  }

  function setPageSize(pageSize: number): Promise<void> {
    return updateFilters({ page: 1, pageSize });
  }

  return { loading, filters, records, summary, pagination, filterOptions, load, updateFilters, openDetail, goToPage, setPageSize };
}
