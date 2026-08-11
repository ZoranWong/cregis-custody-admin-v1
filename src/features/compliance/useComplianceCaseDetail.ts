import { computed, onMounted, ref } from "vue";
import { ApiError } from "@/api/request";
import { fetchComplianceCaseDetail, submitComplianceFinalDecision, submitComplianceReview } from "@/api/compliance";
import { useUiStore } from "@/stores/ui";
import type { ComplianceCaseDetailResponse, ComplianceFinalDecision } from "@/features/compliance/types";

export function useComplianceCaseDetail(ticketId: string) {
  const uiStore = useUiStore();
  const loading = ref(false);
  const actionPending = ref(false);
  const conflictMessage = ref("");
  const detail = ref<ComplianceCaseDetailResponse | null>(null);

  const canReview = computed(() => Boolean(detail.value?.review.submitEnabled));
  const canFinalDecision = computed(() => Boolean(detail.value?.finalDecision.submitEnabled));

  async function load(): Promise<void> {
    loading.value = true;
    try {
      detail.value = await fetchComplianceCaseDetail(ticketId);
    } catch (caught) {
      uiStore.showToast("error", "Unable to load compliance case", caught instanceof Error ? caught.message : "Compliance case unavailable.");
    } finally {
      loading.value = false;
    }
  }

  async function runAction(submit: () => Promise<ComplianceCaseDetailResponse>): Promise<void> {
    if (!detail.value || actionPending.value) {
      return;
    }
    actionPending.value = true;
    conflictMessage.value = "";
    try {
      detail.value = await submit();
    } catch (caught) {
      await handleActionError(caught);
    } finally {
      actionPending.value = false;
    }
  }

  async function submitReview(opinion: string): Promise<void> {
    await runAction(() => submitComplianceReview(ticketId, {
      ticketVersion: detail.value!.ticketVersion,
      opinion
    }));
  }

  async function submitFinalDecision(decision: ComplianceFinalDecision, opinion: string): Promise<void> {
    await runAction(() => submitComplianceFinalDecision(ticketId, {
      ticketVersion: detail.value!.ticketVersion,
      decision,
      opinion
    }));
  }

  async function handleActionError(caught: unknown): Promise<void> {
    const message = caught instanceof Error ? caught.message : "Compliance action failed.";
    if (isConflict(caught)) {
      conflictMessage.value = "This compliance case was updated elsewhere. The latest version has been loaded; review it before retrying.";
      await load();
      uiStore.showToast("info", "Compliance case refreshed", conflictMessage.value);
      return;
    }
    uiStore.showToast("error", "Compliance action failed", message);
  }

  onMounted(() => {
    void load();
  });

  return {
    loading,
    actionPending,
    conflictMessage,
    detail,
    canReview,
    canFinalDecision,
    load,
    submitReview,
    submitFinalDecision
  };
}

function isConflict(caught: unknown): boolean {
  if (caught instanceof ApiError) {
    return caught.status === 409 || JSON.stringify(caught.payload || {}).includes("state_conflict");
  }
  return caught instanceof Error && /state_conflict|stale_ticket_version/.test(caught.message);
}
