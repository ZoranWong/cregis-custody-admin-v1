import { mount } from "@vue/test-utils";
import { defineComponent, h, reactive, ref } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import RiskProfileAppetitePage from "@/pages/risk/RiskProfileAppetitePage.vue";

const updateFilter = vi.fn();
const submit = vi.fn();
const confirm = vi.fn();
const filters = reactive({});

vi.mock("@/layouts/AdminShellLayout.vue", () => ({
  default: defineComponent({
    setup(_, { slots }) {
      return () => h("main", slots.default?.());
    }
  })
}));

vi.mock("@/features/risk/useRiskProfileAppetite", () => ({
  useRiskProfileAppetite: () => ({
    filters,
    loading: ref(false),
    submitting: ref(false),
    errorMessage: ref(""),
    profiles: ref([{
      profileId: "profile-1",
      subjectRef: "MER-1",
      merchantName: "Atlas Digital",
      merchantType: "enterprise",
      riskLevel: "high",
      riskScore: 91,
      recentEventCount: 4,
      highRiskFlag: true,
      updatedAt: "2026-05-09T00:00:00Z",
      scoreTrend: [
        { date: "2026-05-01", score: 82 },
        { date: "2026-05-09", score: 91 }
      ],
      eventTimeline: [{
        timestamp: "2026-05-09T02:00:00Z",
        type: "rule_hit",
        summary: "Large velocity spike detected",
        linked_record_ref: "rule-kyt-velocity"
      }],
      ruleHits: [{
        rule_id: "rule-kyt-velocity",
        rule_name: "KYT Velocity",
        hit_count: 4,
        hit_time: "2026-05-09T02:00:00Z",
        reason: "4 hits in 10 minutes",
        result: "escalated"
      }],
      dispositionHistory: [{
        disposition_id: "DISP-1001",
        time: "2026-05-09T03:00:00Z",
        type: "manual_review",
        operator: "risk_manager"
      }]
    }]),
    currentConfig: ref({
      appetiteConfigId: "cfg-1",
      versionNumber: 2,
      highRiskThreshold: 90,
      mediumRiskThreshold: 65,
      autoEscalationCondition: "risk_score >= 95",
      largeAmountThreshold: 75000,
      reassessmentCycle: "14d",
      changeDiff: "Raise threshold",
      submittedBy: "risk_manager",
      submittedAt: "2026-05-09T00:00:00Z",
      confirmedBy: null,
      confirmedAt: null,
      configStatus: "pending_confirmation",
      thresholdPreview: "High >= 90"
    }),
    dualConfirmationRequired: ref(true),
    load: vi.fn(),
    submit,
    confirm,
    updateFilter
  })
}));

afterEach(() => {
  updateFilter.mockReset();
  submit.mockReset();
  confirm.mockReset();
});

describe("RiskProfileAppetitePage", () => {
  it("uses prototype profile and appetite workspace tabs", async () => {
    const wrapper = mount(RiskProfileAppetitePage);

    expect(wrapper.get(".page-tab.active").text()).toContain("Risk Profile");
    expect(wrapper.text()).toContain("Atlas Digital");
    await wrapper.find("tbody tr").trigger("click");

    expect(wrapper.text()).toContain("Score Trend");
    expect(wrapper.text()).toContain("+9");
    expect(wrapper.text()).toContain("Event Timeline");
    expect(wrapper.text()).toContain("Large velocity spike detected");
    expect(wrapper.get(".detail-tab.active").text()).toContain("Rule Hits");
    expect(wrapper.text()).toContain("Rule Name");
    expect(wrapper.text()).toContain("Hit Time");
    expect(wrapper.text()).toContain("KYT Velocity");
    expect(wrapper.text()).toContain("4 hits in 10 minutes");

    await wrapper.findAll(".detail-tab")[1]!.trigger("click");

    expect(wrapper.get(".detail-tab.active").text()).toContain("Disposition History");
    expect(wrapper.text()).toContain("Disposition#");
    expect(wrapper.text()).toContain("Operator");
    expect(wrapper.text()).toContain("DISP-1001");
    expect(wrapper.text()).toContain("risk_manager");
    expect(wrapper.text()).not.toContain("requires the profile detail event feed");

    await wrapper.findAll(".page-tab")[1]!.trigger("click");

    expect(wrapper.get(".page-tab.active").text()).toContain("Risk Appetite Config");
    expect(wrapper.text()).toContain("Risk Score Thresholds");
    expect(wrapper.text()).toContain("Case Amount & Cycle");
    expect(wrapper.text()).toContain("Current Active Version");
    expect(wrapper.findAll(".appetite-panel input")).toHaveLength(7);

    await wrapper.findAll(".appetite-panel input")[0]!.setValue(92);
    await wrapper.findAll(".action-row .btn")[0]!.trigger("click");

    expect(submit).toHaveBeenCalledWith(expect.objectContaining({
      highRiskThreshold: 92,
      mediumRiskThreshold: 65,
      largeAmountThreshold: 75000
    }));

    await wrapper.findAll(".page-tab")[0]!.trigger("click");
    await wrapper.findAll(".filter-bar select")[2]!.setValue("true");

    expect(updateFilter).toHaveBeenCalledWith({ highRiskFlag: true });
  });
});
