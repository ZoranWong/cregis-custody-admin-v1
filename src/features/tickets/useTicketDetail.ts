import { computed, onMounted, ref } from "vue";
import { ApiError } from "@/api/request";
import {
  addTicketComment,
  attachKybTicketContext,
  attachTicketEvidence,
  closeTicket,
  fetchTicketDetail,
  startTicketProgress,
  submitTicketCompletion
} from "@/api/tickets";
import { useUiStore } from "@/stores/ui";
import type { TicketAction, TicketActionPermission, TicketDetailView } from "@/features/tickets/types";

export function useTicketDetail(ticketId: string) {
  const uiStore = useUiStore();
  const loading = ref(false);
  const actionPending = ref(false);
  const conflictMessage = ref("");
  const detail = ref<TicketDetailView | null>(null);

  const permissions = computed<Record<TicketAction, TicketActionPermission>>(
    () => detail.value?.actionPermissions ?? ({} as Record<TicketAction, TicketActionPermission>)
  );

  function can(action: TicketAction): boolean {
    return Boolean(permissions.value[action]?.enabled);
  }

  function disabledReason(action: TicketAction): string {
    return permissions.value[action]?.disabledReason || "";
  }

  async function load(): Promise<void> {
    loading.value = true;
    try {
      detail.value = await fetchTicketDetail(ticketId);
    } catch (caught) {
      uiStore.showToast("error", "Unable to load ticket", caught instanceof Error ? caught.message : "Ticket detail unavailable.");
    } finally {
      loading.value = false;
    }
  }

  async function runAction(action: TicketAction, submit: () => Promise<TicketDetailView>): Promise<void> {
    if (!detail.value || actionPending.value) {
      return;
    }
    if (!can(action)) {
      uiStore.showToast("info", "Action unavailable", disabledReason(action) || "The current ticket state does not allow this action.");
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
    const message = caught instanceof Error ? caught.message : "Ticket action failed.";
    if (isStaleVersion(caught)) {
      conflictMessage.value = "This ticket was updated elsewhere. The latest version has been loaded; review it before retrying.";
      await load();
      uiStore.showToast("info", "Ticket version refreshed", conflictMessage.value);
      return;
    }
    uiStore.showToast("error", "Ticket action failed", message);
  }

  async function start(): Promise<void> {
    if (!detail.value) {
      return;
    }
    await runAction("start_progress", () => startTicketProgress(ticketId, {
        ticketVersion: detail.value!.ticketVersion,
        comment: "Started from shared ticket detail page"
      }));
  }

  async function submitCompletion(): Promise<void> {
    if (!detail.value) {
      return;
    }
    await runAction("submit_completion", () => submitTicketCompletion(ticketId, {
        ticketVersion: detail.value!.ticketVersion,
        completionPayload: {
          summary: "Completed by operations",
          actions_taken: "Confirmed merchant context",
          return_result: "completed"
        }
      }));
  }

  async function closeAsResolved(): Promise<void> {
    if (!detail.value) {
      return;
    }
    await runAction("close", () => closeTicket(ticketId, {
        ticketVersion: detail.value!.ticketVersion,
        terminalDisposition: "resolved",
        closeReason: "Resolved through shared ticket workflow"
      }));
  }

  async function addComment(body: string): Promise<void> {
    await runAction("add_comment", () => addTicketComment(ticketId, { body }));
  }

  async function attachEvidence(): Promise<void> {
    await runAction("add_evidence", () => attachTicketEvidence(ticketId, {
        label: "Trace reference",
        refType: "trace_ref",
        refValue: `trace:${ticketId}`
      }));
  }

  async function attachKybContext(): Promise<void> {
    if (!detail.value) {
      return;
    }
    await runAction("add_evidence", () => attachKybTicketContext(ticketId, {
        ticketVersion: detail.value!.ticketVersion,
        merchantSubjectRefId: "merchant-subject-demo",
        caseRefId: "case-demo",
        kybActionHint: "review"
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
    can,
    disabledReason,
    load,
    start,
    submitCompletion,
    closeAsResolved,
    addComment,
    attachEvidence,
    attachKybContext
  };
}

function isStaleVersion(caught: unknown): boolean {
  if (caught instanceof ApiError) {
    return String(caught.code || "").includes("stale_ticket_version")
      || String(caught.message || "").includes("stale_ticket_version")
      || JSON.stringify(caught.payload || {}).includes("stale_ticket_version");
  }
  return caught instanceof Error && caught.message.includes("stale_ticket_version");
}
