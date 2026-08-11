import { mount } from "@vue/test-utils";
import { defineComponent, h, reactive, ref } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import RiskRuleManagementPage from "@/pages/risk/RiskRuleManagementPage.vue";

let routeName: string | symbol | undefined = "risk-strategy-rules";
const ruleFilters = reactive({});
const reviewFilters = reactive({});
const openRule = vi.fn();
const decide = vi.fn();
const updateReviewFilter = vi.fn();

vi.mock("vue-router", () => ({
  useRoute: () => ({ name: routeName })
}));

vi.mock("@/layouts/AdminShellLayout.vue", () => ({
  default: defineComponent({
    setup(_, { slots }) {
      return () => h("main", slots.default?.());
    }
  })
}));

vi.mock("@/features/risk/useRiskStrategyRules", () => ({
  useRiskStrategyRules: () => ({
    filters: ruleFilters,
    loading: ref(false),
    saving: ref(false),
    testing: ref(false),
    errorMessage: ref(""),
    detail: ref(ruleDetail()),
    rules: ref([ruleDetail().rule]),
    selectedRule: ref(null),
    load: vi.fn(),
    openRule,
    saveDraft: vi.fn(),
    runTest: vi.fn(),
    updateFilter: vi.fn()
  })
}));

vi.mock("@/features/risk/useRiskStrategyReview", () => ({
  useRiskStrategyReview: () => ({
    filters: reviewFilters,
    loading: ref(false),
    submitting: ref(false),
    errorMessage: ref(""),
    reviews: ref([reviewTicket()]),
    pagination: ref({ page: 1, pageSize: 20, totalPages: 1, totalCount: 1 }),
    decide,
    submitCompliance: vi.fn(),
    confirmGoLive: vi.fn(),
    updateFilter: updateReviewFilter
  })
}));

afterEach(() => {
  routeName = "risk-strategy-rules";
  openRule.mockReset();
  decide.mockReset();
  updateReviewFilter.mockReset();
});

describe("RiskRuleManagementPage", () => {
  it("opens the Rule Library workspace by default", () => {
    const wrapper = mount(RiskRuleManagementPage);

    expect(wrapper.get(".page-title").text()).toBe("Rule Governance");
    expect(wrapper.get(".page-tabs").text()).toContain("Rule Library");
    expect(wrapper.get(".page-tabs").text()).toContain("Review Tickets");
    expect(wrapper.get(".page-tab.active").text()).toContain("Rule Library");
  });

  it("opens Review Tickets for the compatibility review route", () => {
    routeName = "risk-strategy-reviews";
    const wrapper = mount(RiskRuleManagementPage);

    expect(wrapper.get(".page-tab.active").text()).toContain("Review Tickets");
    expect(wrapper.text()).toContain("review-rule-kyt-high-amount-1");
  });

  it("opens rule details in a drawer from the rule library", async () => {
    const wrapper = mount(RiskRuleManagementPage);

    await wrapper.get("tbody tr").trigger("click");

    expect(openRule).toHaveBeenCalledWith("rule-kyt-high-amount");
    expect(wrapper.get(".governance-drawer").text()).toContain("Rule Definition");
    expect(wrapper.get(".governance-drawer").text()).toContain("Condition Builder");
    expect(wrapper.get(".governance-drawer").text()).toContain("Test Console");
  });

  it("opens review ticket details in a drawer and routes manager actions there", async () => {
    routeName = "risk-strategy-reviews";
    const wrapper = mount(RiskRuleManagementPage);

    await wrapper.get("tbody tr").trigger("click");
    expect(wrapper.get(".governance-drawer").text()).toContain("Risk Rule Extension");

    await wrapper.get(".drawer-footer .btn-secondary").trigger("click");

    expect(decide).toHaveBeenCalledWith("review-rule-kyt-high-amount-1", expect.objectContaining({ reviewAction: "approve" }));
  });

  it("uses backend review status values for supplement filters", async () => {
    routeName = "risk-strategy-reviews";
    const wrapper = mount(RiskRuleManagementPage);
    const statusSelect = wrapper.find(".filter-bar select");

    expect(statusSelect.text()).toContain("Supplement requested");
    expect(statusSelect.html()).toContain('value="supplement_requested"');

    await statusSelect.setValue("supplement_requested");

    expect(updateReviewFilter).toHaveBeenCalledWith({ reviewStatus: "supplement_requested" });
  });
});

function ruleDetail() {
  return {
    rule: {
      ruleId: "rule-kyt-high-amount",
      ruleName: "High amount KYT screening",
      ruleType: "transaction_behavior",
      scopeSummary: "merchant_types: all",
      status: "draft",
      riskMappingLevel: "high",
      currentVersionRef: "ver-kyt-high-amount-1",
      activeVersion: null,
      updatedAt: "2026-05-09T00:00:00Z",
      updatedBy: "risk_strategist",
      editable: true,
      canSubmitReview: true
    },
    currentVersion: {
      versionId: "ver-kyt-high-amount-1",
      versionNumber: 1,
      versionStatus: "draft",
      changeSummary: "Initial draft",
      createdBy: "risk_strategist",
      createdAt: "2026-05-09T00:00:00Z",
      thresholds: { amount: 10000, frequency: 3, score: 80 },
      riskMappingLevel: "high"
    },
    versionHistory: [],
    conditions: [{ conditionId: "cond-1", field: "amount", operator: "gte", value: "10000", conditionPreview: "amount gte 10000" }],
    testSummary: null
  };
}

function reviewTicket() {
  return {
    reviewId: "review-rule-kyt-high-amount-1",
    ruleId: "rule-kyt-high-amount",
    versionId: "ver-kyt-high-amount-1",
    changeType: "threshold_adjustment",
    priority: "high",
    submittedBy: "risk_strategist",
    submittedAt: "2026-05-09T00:00:00Z",
    reviewStatus: "pending_review",
    actionEnabled: true,
    requiresComplianceSubmission: false,
    complianceTracker: null,
    goLivePlan: null
  };
}
