import { createPinia, setActivePinia } from "pinia";
import { defineComponent, h } from "vue";
import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fetchRiskStrategyRuleDetail,
  fetchRiskStrategyRules,
  runRiskStrategyRuleTest,
  upsertRiskStrategyDraft
} from "@/api/risk";
import { useRiskStrategyRules } from "@/features/risk/useRiskStrategyRules";
import type { RiskStrategyRuleDetailResponse, RiskStrategyRuleListResponse } from "@/features/risk/strategyTypes";

vi.mock("@/api/risk", () => ({
  fetchRiskStrategyRules: vi.fn(),
  fetchRiskStrategyRuleDetail: vi.fn(),
  upsertRiskStrategyDraft: vi.fn(),
  runRiskStrategyRuleTest: vi.fn()
}));

const mockedRules = vi.mocked(fetchRiskStrategyRules);
const mockedDetail = vi.mocked(fetchRiskStrategyRuleDetail);
const mockedUpsert = vi.mocked(upsertRiskStrategyDraft);
const mockedRunTest = vi.mocked(runRiskStrategyRuleTest);

function flushPromises(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 0));
}

async function mountSubject() {
  const pinia = createPinia();
  setActivePinia(pinia);
  let api: ReturnType<typeof useRiskStrategyRules> | null = null;
  const Harness = defineComponent({
    setup() {
      api = useRiskStrategyRules();
      return () => h("div");
    }
  });
  mount(Harness, { global: { plugins: [pinia] } });
  await flushPromises();
  await flushPromises();
  return api!;
}

describe("useRiskStrategyRules", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedRules.mockResolvedValue(ruleList());
    mockedDetail.mockResolvedValue(ruleDetail(false));
    mockedUpsert.mockResolvedValue({
      version: ruleDetail(false).currentVersion,
      validationStatus: "valid",
      canSubmitReview: false
    });
    mockedRunTest.mockResolvedValue({
      ruleTestResult: ruleDetail(true).testSummary!,
      canSubmitAfterTest: true
    });
  });

  it("loads rule filters and opens first rule detail", async () => {
    const api = await mountSubject();

    expect(mockedRules).toHaveBeenCalledWith(expect.objectContaining({ page: 1, pageSize: 20 }));
    expect(mockedDetail).toHaveBeenCalledWith("rule-kyt-high-amount");
    expect(api.rules.value[0]?.ruleName).toBe("High amount KYT screening");
    expect(api.detail.value?.conditions[0]?.conditionPreview).toContain("amount");
  });

  it("saves draft and runs rule test", async () => {
    const api = await mountSubject();

    await api.saveDraft({
      ruleName: "High amount KYT screening",
      ruleType: "transaction_behavior",
      scope: "merchant_types: all",
      conditions: [{ field: "amount", operator: "gte", value: "15000", logicToNext: null }],
      thresholds: { amount: 15000, frequency: 5, score: 85 },
      riskMappingLevel: "high",
      changeSummary: "Raise threshold"
    });
    await api.runTest({
      inputSnapshot: {
        merchantType: "enterprise",
        amount: 18000,
        transactionType: "withdrawal",
        currency: "USDT",
        jurisdiction: "HK",
        transactionFrequency: 6,
        score: 91
      }
    });

    expect(mockedUpsert).toHaveBeenCalledWith("rule-kyt-high-amount", expect.objectContaining({ changeSummary: "Raise threshold" }));
    expect(mockedRunTest).toHaveBeenCalledWith("rule-kyt-high-amount", "ver-kyt-high-amount-1", expect.any(Object));
  });
});

function ruleList(): RiskStrategyRuleListResponse {
  return {
    items: [{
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
      canSubmitReview: false
    }],
    pagination: { page: 1, pageSize: 20, totalPages: 1, totalCount: 1 },
    filterOptions: { status: ["draft"] }
  };
}

function ruleDetail(withTest: boolean): RiskStrategyRuleDetailResponse {
  return {
    rule: ruleList().items[0]!,
    currentVersion: {
      versionId: "ver-kyt-high-amount-1",
      versionNumber: 1,
      versionStatus: "draft",
      changeSummary: "Initial draft",
      createdBy: "risk_strategist",
      createdAt: "2026-05-09T00:00:00Z",
      thresholds: { amount: 10000, frequency: 3, score: 80 },
      riskMappingLevel: "high",
      submitButtonEnabled: withTest
    },
    versionHistory: [],
    conditions: [{ conditionId: "cond-1", field: "amount", operator: "gte", value: "10000", conditionPreview: "amount gte 10000" }],
    testSummary: withTest ? {
      testId: "test-1",
      versionId: "ver-kyt-high-amount-1",
      ruleId: "rule-kyt-high-amount",
      inputSnapshot: {
        merchantType: "enterprise",
        amount: 18000,
        transactionType: "withdrawal",
        currency: "USDT",
        jurisdiction: "HK"
      },
      hit: true,
      hitReason: "matched",
      riskLevel: "high",
      testStatus: "passed",
      testedBy: "risk_strategist",
      testedAt: "2026-05-09T00:00:00Z",
      canSubmitAfterTest: true
    } : null
  };
}
