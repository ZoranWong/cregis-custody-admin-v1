import { createPinia, setActivePinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import { defineComponent, h } from "vue";
import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/api/request";
import {
  createOnboardingCommunication,
  fetchOnboardingMerchantManagementLink,
  fetchOnboardingApplicationDetail,
  fetchOnboardingApplications,
  fetchOnboardingTicketLink,
  refreshOnboardingCase,
  sendOnboardingSupplementReminder
} from "@/api/onboarding";
import { useOnboardingDetail, useOnboardingList } from "@/features/ops/useOnboarding";
import { useUiStore } from "@/stores/ui";
import type { OnboardingDetailView, OnboardingListResponse } from "@/types/models";

vi.mock("@/api/onboarding", () => ({
  createOnboardingCommunication: vi.fn(),
  fetchOnboardingMerchantManagementLink: vi.fn(),
  fetchOnboardingApplicationDetail: vi.fn(),
  fetchOnboardingApplications: vi.fn(),
  fetchOnboardingTicketLink: vi.fn(),
  refreshOnboardingCase: vi.fn(),
  sendOnboardingSupplementReminder: vi.fn()
}));

const mockedFetchList = vi.mocked(fetchOnboardingApplications);
const mockedFetchDetail = vi.mocked(fetchOnboardingApplicationDetail);
const mockedRefreshCase = vi.mocked(refreshOnboardingCase);
const mockedFetchTicketLink = vi.mocked(fetchOnboardingTicketLink);
const mockedFetchMerchantLink = vi.mocked(fetchOnboardingMerchantManagementLink);
const mockedSendReminder = vi.mocked(sendOnboardingSupplementReminder);
const mockedCreateCommunication = vi.mocked(createOnboardingCommunication);

function flushPromises(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 0));
}

async function mountListSubject() {
  const pinia = createPinia();
  setActivePinia(pinia);
  let api: ReturnType<typeof useOnboardingList> | null = null;
  const Harness = defineComponent({
    setup() {
      api = useOnboardingList();
      return () => h("div");
    }
  });
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/onboarding", name: "ops-onboarding-list", component: Harness },
      { path: "/onboarding/:applicationId", name: "ops-onboarding-detail", component: { template: "<div />" } }
    ]
  });
  await router.push("/onboarding");
  await router.isReady();
  mount(Harness, { global: { plugins: [pinia, router] } });
  await flushPromises();
  return { api: api!, router };
}

async function mountDetailSubject() {
  const pinia = createPinia();
  setActivePinia(pinia);
  let api: ReturnType<typeof useOnboardingDetail> | null = null;
  const Harness = defineComponent({
    setup() {
      api = useOnboardingDetail();
      return () => h("div");
    }
  });
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/onboarding/:applicationId", name: "ops-onboarding-detail", component: Harness },
      { path: "/merchants/:merchantId", name: "ops-merchant-detail", component: { template: "<div />" } }
    ]
  });
  await router.push("/onboarding/APP-1001");
  await router.isReady();
  mount(Harness, { global: { plugins: [pinia, router] } });
  await flushPromises();
  return { api: api!, router };
}

describe("useOnboardingList", () => {
  beforeEach(() => {
    mockedFetchList.mockReset();
    mockedFetchDetail.mockReset();
    mockedRefreshCase.mockReset();
    mockedFetchTicketLink.mockReset();
    mockedFetchMerchantLink.mockReset();
    mockedSendReminder.mockReset();
    mockedCreateCommunication.mockReset();
    mockedFetchList.mockResolvedValue(listResponse());
  });

  it("loads onboarding applications and routes to detail", async () => {
    const { api, router } = await mountListSubject();

    expect(mockedFetchList).toHaveBeenCalledWith(expect.objectContaining({
      stage: "all",
      providerNeutralState: "all",
      includeTerminal: false,
      includeHandedOff: false,
      page: 1
    }));
    expect(api.records.value[0]?.applicationId).toBe("APP-1001");

    api.openDetail("APP-1001");
    await flushPromises();

    expect(router.currentRoute.value.name).toBe("ops-onboarding-detail");
  });

  it("normalizes provider-neutral list rows without changing the source route contract", async () => {
    mockedFetchList.mockResolvedValue({
      ...listResponse(),
      records: [{
        ...detailResponse("supplement_requested", "initial").application,
        merchantName: "",
        currentStageLabel: ""
      }]
    });
    const { api } = await mountListSubject();

    expect(api.records.value[0]?.merchantName).toBe("Unknown merchant");
    expect(api.records.value[0]?.currentStageLabel).toBe("supplement_requested");
  });

  it("updates provider-neutral queue filters without enabling terminal rows by default", async () => {
    const { api } = await mountListSubject();

    await api.updateFilters({
      providerNeutralState: "supplement_requested",
      responsibilityParty: "merchant",
      slaState: "blocked",
      assignee: "Operations Reviewer",
      reviewer: "Operations Reviewer"
    });

    expect(mockedFetchList).toHaveBeenLastCalledWith(expect.objectContaining({
      providerNeutralState: "supplement_requested",
      responsibilityParty: "merchant",
      slaState: "blocked",
      assignee: "Operations Reviewer",
      reviewer: "Operations Reviewer",
      includeTerminal: false,
      includeHandedOff: false
    }));
  });

  it("passes explicit terminal and handed-off visibility filters", async () => {
    const { api } = await mountListSubject();

    await api.updateFilters({ includeTerminal: true, includeHandedOff: true });

    expect(mockedFetchList).toHaveBeenLastCalledWith(expect.objectContaining({
      includeTerminal: true,
      includeHandedOff: true
    }));
  });
});

describe("useOnboardingDetail", () => {
  beforeEach(() => {
    mockedFetchList.mockReset();
    mockedFetchDetail.mockReset();
    mockedRefreshCase.mockReset();
    mockedFetchTicketLink.mockReset();
    mockedFetchMerchantLink.mockReset();
    mockedSendReminder.mockReset();
    mockedCreateCommunication.mockReset();
    mockedFetchDetail.mockResolvedValue(detailResponse("supplement_requested", "initial"));
  });

  it("creates communication records and updates detail", async () => {
    mockedCreateCommunication.mockResolvedValue(detailResponse("supplement_requested", "called merchant"));
    const { api } = await mountDetailSubject();

    await api.createCommunication("note", "called merchant");

    expect(mockedCreateCommunication).toHaveBeenCalledWith("APP-1001", { type: "note", content: "called merchant" });
    expect(api.detail.value?.communicationRecords[0]?.content).toBe("called merchant");
  });

  it("reloads detail when supplement reminder hits state conflict", async () => {
    mockedSendReminder.mockRejectedValue(new ApiError("state_conflict: supplement_reminder_not_allowed", 409, "state_conflict"));
    mockedFetchDetail.mockResolvedValueOnce(detailResponse("handoff_pending", "initial"));
    mockedFetchDetail.mockResolvedValueOnce(detailResponse("handoff_pending", "reloaded"));
    const { api } = await mountDetailSubject();

    await api.sendSupplementReminder();

    expect(mockedFetchDetail).toHaveBeenCalledTimes(2);
    expect(api.detail.value?.communicationRecords[0]?.content).toBe("reloaded");
  });

  it("reloads detail when state conflict is only available in the response envelope", async () => {
    mockedRefreshCase.mockRejectedValue(new ApiError(
      "state_conflict: stale_onboarding_case",
      409,
      409,
      { code: 409, message: "state_conflict: stale_onboarding_case" }
    ));
    mockedFetchDetail.mockResolvedValueOnce(detailResponse("supplement_requested", "initial"));
    mockedFetchDetail.mockResolvedValueOnce(detailResponse("supplement_requested", "reloaded after conflict"));
    const { api } = await mountDetailSubject();

    await api.refreshCase();

    expect(mockedFetchDetail).toHaveBeenCalledTimes(2);
    expect(api.detail.value?.communicationRecords[0]?.content).toBe("reloaded after conflict");
  });

  it("refreshes provider-neutral case without expecting provider payload", async () => {
    mockedRefreshCase.mockResolvedValue({
      refreshResult: "deferred",
      caseSummary: detailResponse("supplement_requested", "initial").application,
      latestTraceEvents: []
    });
    mockedFetchDetail.mockResolvedValueOnce(detailResponse("supplement_requested", "initial"));
    mockedFetchDetail.mockResolvedValueOnce(detailResponse("supplement_requested", "refreshed"));
    const { api } = await mountDetailSubject();

    await api.refreshCase();

    expect(mockedRefreshCase).toHaveBeenCalledWith("APP-1001");
    expect(api.detail.value?.communicationRecords[0]?.content).toBe("refreshed");
  });

  it("resolves ticket link as reference without navigating into ticket lifecycle", async () => {
    mockedFetchTicketLink.mockResolvedValue({
      ticketKey: "TK-1",
      ticketCode: "TK-202604-001",
      openUrlRef: "/tickets/TK-1",
      returnUrlRef: "/onboarding/APP-1001"
    });
    const { api, router } = await mountDetailSubject();

    await api.openTicketLink();

    expect(mockedFetchTicketLink).toHaveBeenCalledWith("APP-1001", "TK-1");
    expect(router.currentRoute.value.fullPath).toBe("/onboarding/APP-1001");
    expect(useUiStore().toast?.title).toBe("Ticket reference ready");
  });

  it("opens Merchant Management only when backend gate returns an open ref", async () => {
    mockedFetchMerchantLink.mockResolvedValue({
      caseKey: "APP-1001",
      handoffState: "completed",
      merchantRecordRef: "MCH-1001",
      openUrlRef: "/merchants/MCH-1001"
    });
    const { api, router } = await mountDetailSubject();

    await api.openMerchantManagementLink();

    expect(router.currentRoute.value.fullPath).toBe("/merchants/MCH-1001");
  });

  it("keeps Merchant Management closed when backend gate returns no open ref", async () => {
    mockedFetchMerchantLink.mockResolvedValue({
      caseKey: "APP-1001",
      handoffState: "not_eligible",
      disabledReason: "Merchant Management opens only after successful handoff."
    });
    const { api, router } = await mountDetailSubject();

    await api.openMerchantManagementLink();

    expect(router.currentRoute.value.fullPath).toBe("/onboarding/APP-1001");
    expect(useUiStore().toast?.title).toBe("Merchant Management unavailable");
  });

  it("handles link lookup failures without unhandled navigation errors", async () => {
    mockedFetchTicketLink.mockRejectedValue(new Error("link unavailable"));
    const { api, router } = await mountDetailSubject();

    await api.openTicketLink();

    expect(router.currentRoute.value.fullPath).toBe("/onboarding/APP-1001");
    expect(useUiStore().toast?.title).toBe("Unable to open ticket reference");
  });
});

function listResponse(): OnboardingListResponse {
  return {
    records: [detailResponse("supplement_requested", "initial").application],
    pagination: { page: 1, pageSize: 10, totalCount: 1, totalPages: 1 },
    summary: { total: 1, blocked: 1, supplements: 1, handoffPending: 0 },
    stageOptions: [{ code: "all", label: "All stages" }]
    ,
    filterOptions: {
      providerNeutralStateOptions: [{ code: "supplement_requested", label: "Supplement requested" }],
      responsibilityPartyOptions: [{ code: "merchant", label: "Merchant" }],
      slaStateOptions: [{ code: "blocked", label: "Blocked" }],
      assigneeOptions: [{ code: "Operations Reviewer", label: "Operations Reviewer" }],
      reviewerOptions: [{ code: "Operations Reviewer", label: "Operations Reviewer" }]
    },
    defaultVisibilityRule: "terminal and handed_off hidden unless explicitly included"
  };
}

function detailResponse(stage: string, timelineContent: string): OnboardingDetailView {
  return {
    application: {
      applicationId: "APP-1001",
      merchantName: "Atlas Digital",
      merchantType: "VASP",
      currentStage: stage,
      currentStageLabel: stage,
      blockingSignal: stage === "supplement_requested" ? "missing_documents" : undefined,
      submittedAt: "2026-04-30 10:00:00",
      ticketContext: {
        ticketId: "TK-1",
        ticketNumber: "TK-202604-001",
        displayStatus: "in_progress",
        queue: "domain_processing",
        assignee: "Operations Reviewer",
        sla: "4h"
      }
    },
    workflowStatus: {
      currentStage: stage,
      currentStageLabel: stage,
      blockingSignal: stage === "supplement_requested" ? "missing_documents" : undefined,
      suggestedAction: "Follow up"
    },
    ticketContext: {
      ticketId: "TK-1",
      ticketNumber: "TK-202604-001",
      displayStatus: "in_progress",
      queue: "domain_processing",
      assignee: "Operations Reviewer",
      sla: "4h"
    },
    communicationRecords: [{ timestamp: "2026-04-30 10:00:00", type: "note", content: timelineContent, author: "Ops" }],
    followUpActions: [{ actionId: "send_supplement_reminder", label: "Send supplement reminder", enabled: true }],
    handoffTrace: []
  };
}
