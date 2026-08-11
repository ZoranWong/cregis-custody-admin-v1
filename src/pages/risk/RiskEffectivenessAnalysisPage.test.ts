import { mount } from "@vue/test-utils";
import { defineComponent, h, reactive, ref } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import RiskEffectivenessAnalysisPage from "@/pages/risk/RiskEffectivenessAnalysisPage.vue";
import type { RiskStrategyEffectivenessRequest } from "@/features/risk/strategyTypes";

const filters = reactive<RiskStrategyEffectivenessRequest>({ measurementWindow: "30d" });
const updateFilter = vi.fn((next: Partial<RiskStrategyEffectivenessRequest>) => Object.assign(filters, next));

vi.mock("@/layouts/AdminShellLayout.vue", () => ({
  default: defineComponent({
    setup(_, { slots }) {
      return () => h("main", slots.default?.());
    }
  })
}));

vi.mock("@/features/risk/useRiskStrategyEffectiveness", () => ({
  useRiskStrategyEffectiveness: () => ({
    filters,
    loading: ref(false),
    errorMessage: ref(""),
    dashboard: ref({
      ruleId: "rule-kyt-high-amount",
      measurementWindow: "30d",
      totalHits: 1247,
      falsePositiveRate: 0.497,
      falseNegativeRate: 0.021,
      dataInsufficient: false,
      dispositionDistribution: {
        release: 620,
        hold: 450,
        block: 120,
        escalate: 57
      },
      thresholdSimulation: {
        hitsBefore: 1247,
        hitsAfter: 1030,
        falsePositiveRateChange: -0.05,
        falseNegativeRateChange: 0.01,
        simulationDeltaLabel: "217 fewer hits"
      },
      metricHealthLabel: "needs tuning"
    }),
    falsePositivePercent: ref("49.7%"),
    falseNegativePercent: ref("2.1%"),
    hitDelta: ref(-217),
    load: vi.fn(),
    updateFilter
  })
}));

afterEach(() => {
  updateFilter.mockClear();
  delete filters.thresholdOverride;
});

describe("RiskEffectivenessAnalysisPage", () => {
  it("renders analysis tabs and opens threshold tuning from metric cards", async () => {
    const wrapper = mount(RiskEffectivenessAnalysisPage);

    expect(wrapper.get(".page-tabs").text()).toContain("False Positive Analysis");
    expect(wrapper.get(".page-tabs").text()).toContain("False Negative Analysis");
    expect(wrapper.text()).not.toContain("Threshold Tuning");

    await wrapper.find(".metric-card").trigger("click");

    expect(wrapper.text()).toContain("Threshold Tuning");
    expect(wrapper.text()).toContain("Hits before");
    expect(wrapper.text()).toContain("Amount Threshold");
    expect(wrapper.text()).toContain("Frequency Threshold");
    expect(wrapper.text()).toContain("Score Threshold");
    expect(wrapper.text()).not.toContain("require additional strategy effectiveness API fields");

    await wrapper.findAll(".page-tab")[1]!.trigger("click");

    expect(wrapper.get(".page-tab.active").text()).toContain("False Negative Analysis");
  });

  it("runs threshold simulation from the tuning controls", async () => {
    const wrapper = mount(RiskEffectivenessAnalysisPage);

    await wrapper.find(".metric-card").trigger("click");
    await wrapper.get("#thresholdOverride").setValue(45000);
    await wrapper.find(".tuning-actions .btn-primary").trigger("click");

    expect(updateFilter).toHaveBeenCalledWith({
      thresholdOverride: 45000,
      thresholds: {
        amount: 45000,
        frequency: 3,
        score: 75
      }
    });
  });
});
