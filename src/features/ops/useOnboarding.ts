import { computed, onMounted, reactive, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import {
  fetchOnboardingMerchantManagementLink,
  createOnboardingCommunication,
  fetchOnboardingApplicationDetail,
  fetchOnboardingApplications,
  fetchOnboardingTicketLink,
  refreshOnboardingCase,
  sendOnboardingSupplementReminder,
  type OnboardingQuery
} from "@/api/onboarding";
import { normalizeOnboardingListItem, readOnboardingSemanticError } from "@/features/onboarding";
import { useUiStore } from "@/stores/ui";
import type { OnboardingDetailView, OnboardingListResponse } from "@/types/models";

export function useOnboardingList(initial: OnboardingQuery = {}) {
  const router = useRouter();
  const uiStore = useUiStore();
  const loading = ref(false);
  const errorMessage = ref("");
  const response = ref<OnboardingListResponse | null>(null);
  const filters = reactive<OnboardingQuery>({
    stage: "all",
    providerNeutralState: "all",
    responsibilityParty: "all",
    slaState: "all",
    assignee: "all",
    reviewer: "all",
    includeTerminal: false,
    includeHandedOff: false,
    search: "",
    blockingOnly: false,
    page: 1,
    pageSize: 20,
    ...initial
  });

  const records = computed(() => response.value?.records ?? []);
  const summary = computed(() => response.value?.summary ?? { total: 0, blocked: 0, supplements: 0, handoffPending: 0 });
  const pagination = computed(() => response.value?.pagination ?? { page: 1, pageSize: 20, totalCount: 0, totalPages: 0 });
  const stageOptions = computed(() => response.value?.stageOptions ?? []);
  const providerNeutralStateOptions = computed(() => response.value?.filterOptions?.providerNeutralStateOptions ?? stageOptions.value);
  const filterOptions = computed(() => response.value?.filterOptions ?? {
    providerNeutralStateOptions: providerNeutralStateOptions.value,
    responsibilityPartyOptions: [],
    slaStateOptions: [],
    assigneeOptions: [],
    reviewerOptions: []
  });
  const defaultVisibilityRule = computed(() => response.value?.defaultVisibilityRule ?? "Terminal and handed-off cases are hidden by default.");

  async function load(): Promise<void> {
    loading.value = true;
    errorMessage.value = "";
    try {
      const nextResponse = await fetchOnboardingApplications(filters);
      response.value = {
        ...nextResponse,
        records: nextResponse.records.map(normalizeOnboardingListItem)
      };
    } catch (caught) {
      errorMessage.value = readErrorMessage(caught, "Onboarding queue unavailable.");
      uiStore.showToast("error", "Unable to load onboarding", errorMessage.value);
    } finally {
      loading.value = false;
    }
  }

  async function updateFilters(next: Partial<OnboardingQuery>): Promise<void> {
    Object.assign(filters, next, { page: next.page ?? 1 });
    await load();
  }

  function openDetail(applicationId: string): void {
    void router.push({ name: "ops-onboarding-detail", params: { applicationId } });
  }

  onMounted(() => {
    void load();
  });

  return {
    loading,
    errorMessage,
    filters,
    records,
    summary,
    pagination,
    stageOptions,
    providerNeutralStateOptions,
    filterOptions,
    defaultVisibilityRule,
    load,
    updateFilters,
    openDetail
  };
}

export function useOnboardingDetail() {
  const route = useRoute();
  const router = useRouter();
  const uiStore = useUiStore();
  const loading = ref(false);
  const reminding = ref(false);
  const recording = ref(false);
  const refreshing = ref(false);
  const errorMessage = ref("");
  const detail = ref<OnboardingDetailView | null>(null);
  const applicationId = computed(() => String(route.params.applicationId || ""));

  async function load(): Promise<void> {
    if (!applicationId.value) {
      return;
    }
    loading.value = true;
    errorMessage.value = "";
    try {
      detail.value = await fetchOnboardingApplicationDetail(applicationId.value);
    } catch (caught) {
      errorMessage.value = readErrorMessage(caught, "Application detail unavailable.");
      uiStore.showToast("error", "Unable to load onboarding detail", errorMessage.value);
    } finally {
      loading.value = false;
    }
  }

  async function sendSupplementReminder(): Promise<void> {
    if (!detail.value) {
      return;
    }
    reminding.value = true;
    try {
      detail.value = await sendOnboardingSupplementReminder(
        detail.value.application.applicationId,
        "Supplement reminder sent from Merchant Onboarding. KYB canonical state unchanged."
      );
      uiStore.showToast("success", "Supplement reminder recorded", "The reminder was added to the onboarding communication timeline.");
    } catch (caught) {
      if (isStateConflict(caught)) {
        await load();
      }
      uiStore.showToast("error", "Unable to send reminder", readErrorMessage(caught, "Reminder was not recorded."));
    } finally {
      reminding.value = false;
    }
  }

  async function createCommunication(type: "note" | "call" | "email", content: string): Promise<void> {
    if (!detail.value || !content.trim()) {
      return;
    }
    recording.value = true;
    try {
      detail.value = await createOnboardingCommunication(detail.value.application.applicationId, { type, content: content.trim() });
      uiStore.showToast("success", "Communication recorded", "The onboarding timeline was updated.");
    } catch (caught) {
      if (isStateConflict(caught)) {
        await load();
      }
      uiStore.showToast("error", "Unable to record communication", readErrorMessage(caught, "Communication was not recorded."));
    } finally {
      recording.value = false;
    }
  }

  async function refreshCase(): Promise<void> {
    if (!detail.value) {
      return;
    }
    refreshing.value = true;
    try {
      const response = await refreshOnboardingCase(detail.value.application.applicationId);
      await load();
      uiStore.showToast("info", "Refresh deferred", `Provider-neutral refresh result: ${response.refreshResult}.`);
    } catch (caught) {
      if (isStateConflict(caught)) {
        await load();
      }
      uiStore.showToast("error", "Unable to refresh case", readErrorMessage(caught, "Refresh was not completed."));
    } finally {
      refreshing.value = false;
    }
  }

  async function openTicketLink(): Promise<void> {
    const ticketId = detail.value?.ticketContext?.ticketId;
    if (!detail.value || !ticketId) {
      return;
    }
    try {
      const link = await fetchOnboardingTicketLink(detail.value.application.applicationId, ticketId);
      uiStore.showToast("info", "Ticket reference ready", `Use ${link.ticketCode} in Collaborative Tickets when lifecycle handling is required.`);
    } catch (caught) {
      if (isStateConflict(caught)) {
        await load();
      }
      uiStore.showToast("error", "Unable to open ticket reference", readErrorMessage(caught, "Ticket reference unavailable."));
    }
  }

  async function openMerchantManagementLink(): Promise<void> {
    if (!detail.value) {
      return;
    }
    try {
      const link = await fetchOnboardingMerchantManagementLink(detail.value.application.applicationId);
      if (link.openUrlRef) {
        await router.push(link.openUrlRef);
        return;
      }
      uiStore.showToast("info", "Merchant Management unavailable", link.disabledReason || "Merchant is not handed off yet.");
    } catch (caught) {
      if (isStateConflict(caught)) {
        await load();
      }
      uiStore.showToast("error", "Unable to open Merchant Management", readErrorMessage(caught, "Merchant Management link unavailable."));
    }
  }

  onMounted(() => {
    void load();
  });

  return {
    loading,
    reminding,
    recording,
    refreshing,
    errorMessage,
    detail,
    applicationId,
    load,
    sendSupplementReminder,
    createCommunication,
    refreshCase,
    openTicketLink,
    openMerchantManagementLink
  };
}

function isStateConflict(caught: unknown): boolean {
  return readOnboardingSemanticError(caught, "Unknown error").semanticCode === "state_conflict";
}

function readErrorMessage(caught: unknown, fallback: string): string {
  return readOnboardingSemanticError(caught, fallback).message;
}
