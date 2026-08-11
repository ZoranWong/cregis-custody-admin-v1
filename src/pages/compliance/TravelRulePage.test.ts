import { flushPromises, mount } from "@vue/test-utils";
import { createMemoryHistory, createRouter } from "vue-router";
import { defineComponent, h } from "vue";
import { beforeEach, describe, expect, it, vi } from "vitest";
import TravelRulePage from "@/pages/compliance/TravelRulePage.vue";
import {
  fetchTravelRuleCaseDetail,
  fetchTravelRuleCases,
  fetchTravelRuleConfiguration,
  fetchTravelRuleExchangeDetail,
  fetchTravelRuleExchanges,
  submitTravelRuleRetryRequest,
  submitTravelRuleReview,
  submitTravelRuleSupplementRequest,
} from "@/api/compliance";

vi.mock("@/api/compliance", () => ({
  fetchTravelRuleCases: vi.fn(),
  fetchTravelRuleCaseDetail: vi.fn(),
  fetchTravelRuleExchanges: vi.fn(),
  fetchTravelRuleExchangeDetail: vi.fn(),
  fetchTravelRuleConfiguration: vi.fn(),
  submitTravelRuleReview: vi.fn(),
  submitTravelRuleSupplementRequest: vi.fn(),
  submitTravelRuleRetryRequest: vi.fn(),
}));

const casesResponse = {
  items: [
    {
      caseKey: "TRC-2026-0506-001",
      subjectRef: "MER-1048",
      subjectName: "Atlas Pay SG",
      txHash: "0x8af4...b219",
      amount: "128,400",
      currency: "USDC",
      counterpartyVasp: "Harbor VASP HK",
      lifecycleStatus: "PENDING_REVIEW",
      decisionStatus: "PENDING",
      priority: "High",
      updatedAt: "2026-05-06 14:20",
      exchangeStatus: "DELIVERED",
      jurisdiction: "SG -> HK",
      threshold: ">= 1,000 USD",
    },
  ],
  pagination: { page: 1, pageSize: 20, totalPages: 1, totalCount: 1 },
  filterOptions: {},
};

const exchangesResponse = {
  items: [
    {
      id: "TRE-2026-0506-002",
      caseRef: "TRC-2026-0506-001",
      direction: "OUTBOUND",
      vasp: "Harbor VASP HK",
      status: "TIMEOUT",
      evidence: "missing",
      retry: 2,
      exceptionReason: "Counterparty VASP acknowledgement timed out.",
    },
  ],
  pagination: { page: 1, pageSize: 20, totalPages: 1, totalCount: 1 },
  filterOptions: {},
};

const caseDetailResponse = {
  caseView: casesResponse.items[0],
  verificationResult: "Counterparty VASP profile verified against provider-neutral registry.",
  evidenceArchiveStatus: "archiving",
  vaspFacts: [{ label: "License status", value: "ACTIVE" }],
  transactionInfo: [{ label: "Amount", value: "128,400 USDC" }],
  thresholdTriggerSnapshot: [{ label: "Threshold", value: ">= 1,000 USD" }],
  exchangeSummary: {
    exchangeId: "TRE-2026-0506-002",
    exchangeStatus: "TIMEOUT",
    exceptionReason: "Counterparty VASP acknowledgement timed out.",
  },
  reviewHistory: [],
  supplementRequests: [],
  reviewMaterials: ["Exchange status summary"],
  dispositionHistory: ["Current decision status is PENDING"],
};

const exchangeDetailResponse = {
  exchange: exchangesResponse.items[0],
  linkedCaseRef: "TRC-2026-0506-001",
  evidenceNodeRef: "EV-TRE-2026-0506-002",
  vaspFacts: [{ label: "License status", value: "ACTIVE" }],
  receiptTimeline: [
    { status: "SENDING", label: "Sent to counterparty VASP", occurredAt: "2026-05-06 14:20", active: true },
    { status: "TIMEOUT", label: "TIMEOUT", occurredAt: "2026-05-06 14:20", active: true },
  ],
};

const configurationResponse = {
  version: "TR-CONFIG-v2.4",
  status: "RESERVED",
  scope: "SG/HK/AE, USDC/USDT/BTC/ETH",
  updatedAt: "2026-05-05 18:40",
  guardrail: "Configuration changes require supervisor approval before becoming active. ML-007 P1 exposes a read-only facade only.",
  conditions: [
    { title: "Cross-border high value", enabled: true, threshold: "1,000 USD", scope: "USDC, USDT, BTC, ETH" },
  ],
};

const ShellStub = defineComponent({
  setup(_, { slots }) {
    return () => h("main", slots.default?.());
  }
});

function buildRouter(initialPath: string, routeName: string) {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: initialPath,
        name: routeName,
        component: TravelRulePage,
      },
      {
        path: "/compliance/travel-rule/workbench",
        name: "travel-rule-workbench",
        component: TravelRulePage,
      },
      {
        path: "/compliance",
        name: "compliance-queue",
        component: { template: "<div />" },
      },
    ],
  });
}

describe("TravelRulePage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(fetchTravelRuleCases).mockResolvedValue(casesResponse);
    vi.mocked(fetchTravelRuleCaseDetail).mockResolvedValue(caseDetailResponse);
    vi.mocked(fetchTravelRuleExchanges).mockResolvedValue(exchangesResponse);
    vi.mocked(fetchTravelRuleExchangeDetail).mockResolvedValue(exchangeDetailResponse);
    vi.mocked(fetchTravelRuleConfiguration).mockResolvedValue(configurationResponse);
    vi.mocked(submitTravelRuleReview).mockResolvedValue({
      review: {
        reviewId: "TRR-1",
        caseKey: "TRC-2026-0506-001",
        decision: "CLEAR",
        decisionStatus: "CLEARED",
        opinion: "ok",
        reviewer: "travel-rule-specialist",
        reviewedAt: "2026-05-06 15:30",
      },
      caseView: { ...casesResponse.items[0], decisionStatus: "CLEARED", lifecycleStatus: "CLEARED" },
      evidenceArchiveStatus: "archived",
      fundsExecutionTriggered: false,
      chainExecutionTriggered: false,
    });
    vi.mocked(submitTravelRuleSupplementRequest).mockResolvedValue({
      supplementRequest: {
        requestId: "TRS-1",
        caseKey: "TRC-2026-0506-001",
        target: "counterparty_vasp",
        description: "Need supplement.",
        deadline: "2026-05-08 18:00",
        requestedAt: "2026-05-06 15:45",
      },
      caseView: { ...casesResponse.items[0], decisionStatus: "NEED_SUPPLEMENT" },
    });
    vi.mocked(submitTravelRuleRetryRequest).mockResolvedValue({
      exchange: { ...exchangesResponse.items[0], retry: 3 },
      providerUnavailableFlag: true,
      providerError: {
        semanticCode: "provider_unavailable",
        httpStatus: 503,
        message: "Travel Rule provider is temporarily unavailable.",
      },
    });
  });

  it("renders the workbench case list and detail controls", async () => {
    const router = buildRouter("/compliance/travel-rule/workbench", "travel-rule-workbench");
    await router.push("/compliance/travel-rule/workbench");
    await router.isReady();

    const wrapper = mount(TravelRulePage, {
      global: {
        plugins: [router],
        stubs: { AdminShellLayout: ShellStub },
      },
    });
    await flushPromises();

    expect(wrapper.text()).toContain("Travel Rule Workbench");
    expect(wrapper.text()).toContain("TRC-2026-0506-001");
    expect(fetchTravelRuleCaseDetail).not.toHaveBeenCalled();

    await wrapper.find("tbody tr:last-child").trigger("click");
    await flushPromises();

    expect(wrapper.text()).toContain("Review Action");
    expect(wrapper.text()).toContain("VASP Facts");
    expect(fetchTravelRuleCaseDetail).toHaveBeenCalledWith("TRC-2026-0506-001");
    expect(fetchTravelRuleCases).toHaveBeenCalledWith({ lifecycleStatus: "", priority: "", query: "", page: 1, pageSize: 20 });
  });

  it("keeps the case drawer stable when exchange summary is absent", async () => {
    vi.mocked(fetchTravelRuleCaseDetail).mockResolvedValueOnce({
      ...caseDetailResponse,
      exchangeSummary: undefined,
    } as unknown as typeof caseDetailResponse);
    const router = buildRouter("/compliance/travel-rule/workbench", "travel-rule-workbench");
    await router.push("/compliance/travel-rule/workbench");
    await router.isReady();

    const wrapper = mount(TravelRulePage, {
      global: {
        plugins: [router],
        stubs: { AdminShellLayout: ShellStub },
      },
    });
    await flushPromises();

    await wrapper.find("tbody tr:last-child").trigger("click");
    await flushPromises();

    expect(wrapper.text()).toContain("Exchange Summary");
    expect(wrapper.text()).toContain("Review Action");
  });

  it("submits review and supplement actions from the workbench", async () => {
    const router = buildRouter("/compliance/travel-rule/workbench", "travel-rule-workbench");
    await router.push("/compliance/travel-rule/workbench");
    await router.isReady();

    const wrapper = mount(TravelRulePage, {
      global: {
        plugins: [router],
        stubs: { AdminShellLayout: ShellStub },
      },
    });
    await flushPromises();

    await wrapper.find("tbody tr:last-child").trigger("click");
    await flushPromises();

    await wrapper.find("textarea").setValue("Reviewed materials are complete.");
    await wrapper.findAll("button").find((button) => button.text() === "Clear")?.trigger("click");
    await flushPromises();
    expect(submitTravelRuleReview).toHaveBeenCalledWith("TRC-2026-0506-001", {
      decision: "CLEAR",
      opinion: "Reviewed materials are complete.",
    });

    await wrapper.find("textarea").setValue("Need counterparty supplement.");
    await wrapper.findAll("button").find((button) => button.text() === "Request Supplement")?.trigger("click");
    await flushPromises();
    expect(submitTravelRuleSupplementRequest).toHaveBeenCalledWith("TRC-2026-0506-001", {
      target: "counterparty_vasp",
      description: "Need counterparty supplement.",
      deadline: "2026-05-08 18:00",
    });
  });

  it("renders the exchange evidence ledger", async () => {
    const router = buildRouter("/compliance/travel-rule/exchange-status", "travel-rule-exchange-status");
    await router.push("/compliance/travel-rule/exchange-status");
    await router.isReady();

    const wrapper = mount(TravelRulePage, {
      global: {
        plugins: [router],
        stubs: { AdminShellLayout: ShellStub },
      },
    });
    await flushPromises();

    expect(wrapper.text()).toContain("Travel Rule Exchange & Evidence");
    expect(wrapper.text()).toContain("TRE-2026-0506-002");
    expect(fetchTravelRuleExchangeDetail).not.toHaveBeenCalled();

    await wrapper.find("tbody tr:last-child").trigger("click");
    await flushPromises();

    expect(wrapper.text()).toContain("Exception Actions");
    expect(fetchTravelRuleExchangeDetail).toHaveBeenCalledWith("TRE-2026-0506-002");
    expect(fetchTravelRuleExchanges).toHaveBeenCalledWith({ direction: "", status: "", vasp: "", page: 1, pageSize: 20 });
  });

  it("submits provider-neutral retry request from exchange status", async () => {
    const router = buildRouter("/compliance/travel-rule/exchange-status", "travel-rule-exchange-status");
    await router.push("/compliance/travel-rule/exchange-status");
    await router.isReady();

    const wrapper = mount(TravelRulePage, {
      global: {
        plugins: [router],
        stubs: { AdminShellLayout: ShellStub },
      },
    });
    await flushPromises();

    await wrapper.find("tbody tr:last-child").trigger("click");
    await flushPromises();

    await wrapper.find("textarea").setValue("Retry after timeout.");
    await wrapper.findAll("button").find((button) => button.text() === "Create Retry Request")?.trigger("click");
    await flushPromises();

    expect(submitTravelRuleRetryRequest).toHaveBeenCalledWith("TRE-2026-0506-002", {
      retryReason: "Retry after timeout.",
    });
    expect(wrapper.text()).toContain("provider_unavailable");
  });

  it("renders the governed configuration surface", async () => {
    const router = buildRouter("/compliance/travel-rule/configuration", "travel-rule-configuration");
    await router.push("/compliance/travel-rule/configuration");
    await router.isReady();

    const wrapper = mount(TravelRulePage, {
      global: {
        plugins: [router],
        stubs: { AdminShellLayout: ShellStub },
      },
    });
    await flushPromises();

    expect(wrapper.text()).toContain("Travel Rule Configuration");
    expect(wrapper.text()).toContain("TR-CONFIG-v2.4");
    expect(wrapper.text()).toContain("Approval Guardrail");
    expect(fetchTravelRuleConfiguration).toHaveBeenCalled();
  });
});
