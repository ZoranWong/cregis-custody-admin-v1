import { computed, onMounted, reactive, ref } from "vue";
import { confirmRiskAppetite, fetchRiskAppetite, fetchRiskProfiles, submitRiskAppetite } from "@/api/risk";
import { useUiStore } from "@/stores/ui";
import type {
  RiskAppetiteConfirmRequest,
  RiskAppetiteResponse,
  RiskAppetiteSubmitRequest,
  RiskProfile,
  RiskProfileListRequest,
  RiskProfileListResponse
} from "@/features/risk/strategyGovernanceTypes";

export function useRiskProfileAppetite(initial: RiskProfileListRequest = {}) {
  const uiStore = useUiStore();
  const loading = ref(false);
  const submitting = ref(false);
  const errorMessage = ref("");
  const profileList = ref<RiskProfileListResponse | null>(null);
  const appetite = ref<RiskAppetiteResponse | null>(null);
  const filters = reactive<RiskProfileListRequest>({ page: 1, pageSize: 20, ...initial });

  const profiles = computed<RiskProfile[]>(() => profileList.value?.items ?? []);
  const currentConfig = computed(() => appetite.value?.riskAppetiteConfig ?? null);
  const dualConfirmationRequired = computed(() => appetite.value?.dualConfirmationRequired ?? false);

  async function load(): Promise<void> {
    loading.value = true;
    errorMessage.value = "";
    try {
      const [profilesResponse, appetiteResponse] = await Promise.all([
        fetchRiskProfiles(filters),
        fetchRiskAppetite(true)
      ]);
      profileList.value = profilesResponse;
      appetite.value = appetiteResponse;
    } catch (caught) {
      errorMessage.value = caught instanceof Error ? caught.message : "Risk profile and appetite unavailable.";
      uiStore.showToast("error", "Unable to load risk appetite", errorMessage.value);
    } finally {
      loading.value = false;
    }
  }

  async function submit(request: RiskAppetiteSubmitRequest): Promise<void> {
    submitting.value = true;
    try {
      appetite.value = await submitRiskAppetite(request);
    } finally {
      submitting.value = false;
    }
  }

  async function confirm(appetiteConfigId: string, request: RiskAppetiteConfirmRequest): Promise<void> {
    submitting.value = true;
    try {
      appetite.value = await confirmRiskAppetite(appetiteConfigId, request);
    } finally {
      submitting.value = false;
    }
  }

  function updateFilter(next: Partial<RiskProfileListRequest>): void {
    Object.assign(filters, next, { page: next.page ?? 1 });
    void load();
  }

  onMounted(() => {
    void load();
  });

  return {
    filters,
    loading,
    submitting,
    errorMessage,
    profiles,
    appetite,
    currentConfig,
    dualConfirmationRequired,
    load,
    submit,
    confirm,
    updateFilter
  };
}
