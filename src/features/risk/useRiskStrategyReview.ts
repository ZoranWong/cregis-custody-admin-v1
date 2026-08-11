import { computed, onMounted, reactive, ref } from "vue";
import {
  confirmRiskStrategyGoLive,
  decideRiskStrategyReview,
  fetchRiskStrategyReviews,
  submitRiskStrategyCompliance
} from "@/api/risk";
import { useUiStore } from "@/stores/ui";
import type {
  ComplianceSubmissionRequest,
  GoLiveConfirmRequest,
  RiskStrategyReview,
  RiskStrategyReviewDecisionRequest,
  RiskStrategyReviewListRequest,
  RiskStrategyReviewListResponse
} from "@/features/risk/strategyGovernanceTypes";

export function useRiskStrategyReview(initial: RiskStrategyReviewListRequest = {}) {
  const uiStore = useUiStore();
  const loading = ref(false);
  const submitting = ref(false);
  const errorMessage = ref("");
  const list = ref<RiskStrategyReviewListResponse | null>(null);
  const filters = reactive<RiskStrategyReviewListRequest>({ page: 1, pageSize: 20, ...initial });

  const reviews = computed<RiskStrategyReview[]>(() => list.value?.items ?? []);
  const selectedReview = computed(() => reviews.value[0] ?? null);
  const pagination = computed(() => list.value?.pagination ?? { page: 1, pageSize: 20, totalPages: 0, totalCount: 0 });

  async function load(): Promise<void> {
    loading.value = true;
    errorMessage.value = "";
    try {
      list.value = await fetchRiskStrategyReviews(filters);
    } catch (caught) {
      errorMessage.value = caught instanceof Error ? caught.message : "Strategy reviews unavailable.";
      uiStore.showToast("error", "Unable to load strategy reviews", errorMessage.value);
    } finally {
      loading.value = false;
    }
  }

  async function decide(reviewId: string, request: RiskStrategyReviewDecisionRequest): Promise<void> {
    submitting.value = true;
    try {
      await decideRiskStrategyReview(reviewId, request);
      await load();
    } finally {
      submitting.value = false;
    }
  }

  async function submitCompliance(reviewId: string, request: ComplianceSubmissionRequest): Promise<void> {
    submitting.value = true;
    try {
      await submitRiskStrategyCompliance(reviewId, request);
      await load();
    } finally {
      submitting.value = false;
    }
  }

  async function confirmGoLive(goLiveId: string, request: GoLiveConfirmRequest): Promise<void> {
    submitting.value = true;
    try {
      await confirmRiskStrategyGoLive(goLiveId, request);
      await load();
    } finally {
      submitting.value = false;
    }
  }

  function updateFilter(next: Partial<RiskStrategyReviewListRequest>): void {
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
    reviews,
    selectedReview,
    pagination,
    load,
    decide,
    submitCompliance,
    confirmGoLive,
    updateFilter
  };
}
