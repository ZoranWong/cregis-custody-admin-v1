import { onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import {
  approveCase,
  assignTask,
  claimTask,
  escalateCase,
  exportCase,
  exportTask,
  fetchCaseDetail,
  fetchStaffOptions,
  markTaskViewed,
  rejectCase,
  requestDocuments
} from "@/api/kyb";
import type { KybCaseDetailView, StaffOption } from "@/types/models";
import { readOnboardingSemanticError } from "@/features/onboarding";
import { useNavigationStore } from "@/stores/navigation";
import { useUiStore } from "@/stores/ui";

export function useKybCaseDetail() {
  const route = useRoute();
  const uiStore = useUiStore();
  const navigationStore = useNavigationStore();
  const loading = ref(false);
  const detail = ref<KybCaseDetailView | null>(null);
  const staffOptions = ref<StaffOption[]>([]);

  async function load(force = false): Promise<void> {
    const caseId = String(route.params.caseId || "");
    if (!caseId) {
      return;
    }
    if (!force && detail.value?.id === caseId) {
      return;
    }
    loading.value = true;
    try {
      detail.value = await fetchCaseDetail(caseId);
      if (staffOptions.value.length === 0) {
        staffOptions.value = await fetchStaffOptions();
      }
    } catch (caught) {
      uiStore.showToast("error", "Unable to load case detail", readErrorMessage(caught, "Unable to load case detail."));
    } finally {
      loading.value = false;
    }
  }

  async function runDecision(action: "approve" | "reject" | "request-documents", reason: string): Promise<boolean> {
    if (!detail.value?.id) {
      return false;
    }
    try {
      if (action === "approve") {
        detail.value = await approveCase(detail.value.id, reason);
      } else if (action === "reject") {
        detail.value = await rejectCase(detail.value.id, reason);
      } else {
        detail.value = await requestDocuments(detail.value.id, reason);
      }
      void navigationStore.ensureShellMetrics(true);
      uiStore.showToast("success", "Case updated", "The canonical KYB case has been updated.");
      return true;
    } catch (caught) {
      uiStore.showToast("error", "Action failed", readErrorMessage(caught, "Unable to update the case."));
      return false;
    }
  }

  async function runEscalate(reason: string): Promise<boolean> {
    if (!detail.value?.id) {
      return false;
    }
    try {
      detail.value = await escalateCase(detail.value.id, reason);
      void navigationStore.ensureShellMetrics(true);
      uiStore.showToast("success", "Case escalated", "The case has been escalated for manual review.");
      return true;
    } catch (caught) {
      uiStore.showToast("error", "Escalation failed", readErrorMessage(caught, "Unable to escalate the case."));
      return false;
    }
  }

  async function copyIdentifier(value: string): Promise<void> {
    if (!value) {
      return;
    }
    await navigator.clipboard.writeText(value);
    uiStore.showToast("success", "Copied", "Identifier copied to clipboard.");
  }

  async function runTaskAction(
    taskId: string | number,
    action: "claim" | "mark-viewed" | "assign",
    options?: {
      assignedUserId?: string;
      assignedRole?: string;
    }
  ): Promise<boolean> {
    try {
      if (action === "claim") {
        await claimTask(taskId);
      } else if (action === "mark-viewed") {
        await markTaskViewed(taskId);
      } else {
        if (!options?.assignedUserId) {
          return false;
        }
        await assignTask(taskId, options.assignedUserId, options.assignedRole || "OPERATIONS");
      }
      await load(true);
      void navigationStore.ensureShellMetrics(true);
      uiStore.showToast("success", "Task updated", "The task action has been applied.");
      return true;
    } catch (caught) {
      uiStore.showToast("error", "Task action failed", readErrorMessage(caught, "Unable to update the task."));
      return false;
    }
  }

  async function showCaseExport(): Promise<Record<string, unknown> | null> {
    if (!detail.value?.id) {
      return null;
    }
    try {
      return await exportCase(detail.value.id);
    } catch (caught) {
      uiStore.showToast("error", "Export failed", readErrorMessage(caught, "Unable to export case snapshot."));
      return null;
    }
  }

  async function showTaskExport(taskId: string | number): Promise<Record<string, unknown> | null> {
    try {
      return await exportTask(taskId);
    } catch (caught) {
      uiStore.showToast("error", "Export failed", readErrorMessage(caught, "Unable to export task snapshot."));
      return null;
    }
  }

  watch(
    () => route.params.caseId,
    () => {
      void load(true);
    }
  );

  onMounted(() => {
    void load(true);
  });

  return {
    detail,
    loading,
    staffOptions,
    runDecision,
    runEscalate,
    runTaskAction,
    copyIdentifier,
    showCaseExport,
    showTaskExport
  };
}

function readErrorMessage(caught: unknown, fallback: string): string {
  return readOnboardingSemanticError(caught, fallback).message;
}
