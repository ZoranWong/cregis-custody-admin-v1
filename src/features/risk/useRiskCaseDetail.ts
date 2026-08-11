import { computed, onMounted, ref } from "vue";
import { ApiError } from "@/api/request";
import { escalateRiskCase, fetchRiskCaseDetail, submitRiskAdjudication, submitRiskDisposition } from "@/api/risk";
import { useUiStore } from "@/stores/ui";
import type { RiskAdjudicationDecision, RiskCaseDetailResponse, RiskEscalationReason } from "@/features/risk/types";

export function useRiskCaseDetail(ticketId: string) {
  const uiStore = useUiStore();
  const loading = ref(false);
  const actionPending = ref(false);
  const conflictMessage = ref("");
  const detail = ref<RiskCaseDetailResponse | null>(null);

  const canSubmitDisposition = computed(() => Boolean(detail.value?.disposition.submitEnabled));
  const canSubmitAdjudication = computed(() => Boolean(detail.value?.adjudication.submitEnabled));
  const canEscalate = computed(() => Boolean(detail.value?.availableActions.includes("escalate_to_compliance")));

  async function load(): Promise<void> {
    loading.value = true;
    try {
      detail.value = await fetchRiskCaseDetail(ticketId);
    } catch (caught) {
      uiStore.showToast("error", "Unable to load risk case", caught instanceof Error ? caught.message : "Risk case unavailable.");
    } finally {
      loading.value = false;
    }
  }

  async function runAction(submit: () => Promise<RiskCaseDetailResponse>): Promise<void> {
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

  async function handleActionError(caught: unknown): Promise<void> {
    const message = caught instanceof Error ? caught.message : "Risk action failed.";
    if (isConflict(caught)) {
      conflictMessage.value = "This risk case was updated elsewhere. The latest version has been loaded; review it before retrying.";
      await load();
      uiStore.showToast("info", "Risk case refreshed", conflictMessage.value);
      return;
    }
    uiStore.showToast("error", "Risk action failed", message);
  }

  async function submitDisposition(opinion: string, notes = ""): Promise<void> {
    await runAction(() => submitRiskDisposition(ticketId, {
      ticketVersion: detail.value!.ticketVersion,
      opinion,
      notes
    }));
  }

  async function adjudicate(decision: RiskAdjudicationDecision, opinion: string): Promise<void> {
    await runAction(() => submitRiskAdjudication(ticketId, {
      ticketVersion: detail.value!.ticketVersion,
      decision,
      opinion
    }));
  }

  async function escalate(reason: RiskEscalationReason, notes = ""): Promise<void> {
    await runAction(() => escalateRiskCase(ticketId, {
      ticketVersion: detail.value!.ticketVersion,
      reason,
      notes,
      confirmed: true
    }));
  }

  onMounted(() => {
    void load();
  });

  return {
    loading,
    actionPending,
    conflictMessage,
    detail,
    canSubmitDisposition,
    canSubmitAdjudication,
    canEscalate,
    load,
    submitDisposition,
    adjudicate,
    escalate
  };
}

function isConflict(caught: unknown): boolean {
  if (caught instanceof ApiError) {
    return caught.status === 409
      || String(caught.code || "").includes("state_conflict")
      || String(caught.message || "").includes("state_conflict")
      || JSON.stringify(caught.payload || {}).includes("stale_ticket_version");
  }
  return caught instanceof Error && /state_conflict|stale_ticket_version/.test(caught.message);
}
