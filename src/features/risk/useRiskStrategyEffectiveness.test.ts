import { createPinia, setActivePinia } from "pinia";
import { defineComponent, h } from "vue";
import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchRiskStrategyEffectiveness } from "@/api/risk";
import { useRiskStrategyEffectiveness } from "@/features/risk/useRiskStrategyEffectiveness";

vi.mock("@/api/risk", () => ({
  fetchRiskStrategyEffectiveness: vi.fn()
}));

const mockedFetch = vi.mocked(fetchRiskStrategyEffectiveness);

function flushPromises(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 0));
}

async function mountSubject() {
  const pinia = createPinia();
  setActivePinia(pinia);
  let api: ReturnType<typeof useRiskStrategyEffectiveness> | null = null;
  const Harness = defineComponent({
    setup() {
      api = useRiskStrategyEffectiveness("rule-kyt-high-amount");
      return () => h("div");
    }
  });
  mount(Harness, { global: { plugins: [pinia] } });
  await flushPromises();
  return api!;
}

describe("useRiskStrategyEffectiveness", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedFetch.mockResolvedValue({
      ruleId: "rule-kyt-high-amount",
      measurementWindow: "30d",
      totalHits: 91,
      falsePositiveRate: 0.2844,
      falseNegativeRate: 0.1651,
      dataInsufficient: false,
      dispositionDistribution: { hold_count: 64, release_count: 41 },
      thresholdSimulation: {
        hitsBefore: 128,
        hitsAfter: 91,
        falsePositiveRateChange: -0.1156,
        falseNegativeRateChange: 0.1156,
        simulationDeltaLabel: "fewer expected reviews"
      },
      metricHealthLabel: "reduced_noise"
    });
  });

  it("loads effectiveness and refreshes threshold override", async () => {
    const api = await mountSubject();

    expect(api.falsePositivePercent.value).toBe("28.4%");
    expect(api.hitDelta.value).toBe(-37);
    api.updateFilter({ measurementWindow: "90d", thresholdOverride: 15000, thresholds: { amount: 15000, frequency: 5, score: 85 } });
    await flushPromises();

    expect(mockedFetch).toHaveBeenLastCalledWith("rule-kyt-high-amount", expect.objectContaining({
      measurementWindow: "90d",
      thresholdOverride: 15000,
      thresholds: { amount: 15000, frequency: 5, score: 85 }
    }));
  });
});
