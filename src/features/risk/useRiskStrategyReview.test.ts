import { createPinia, setActivePinia } from "pinia";
import { defineComponent, h } from "vue";
import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  confirmRiskStrategyGoLive,
  decideRiskStrategyReview,
  fetchRiskStrategyReviews,
  submitRiskStrategyCompliance
} from "@/api/risk";
import { useRiskStrategyReview } from "@/features/risk/useRiskStrategyReview";
import type { RiskStrategyReviewListResponse } from "@/features/risk/strategyGovernanceTypes";

vi.mock("@/api/risk", () => ({
  fetchRiskStrategyReviews: vi.fn(),
  decideRiskStrategyReview: vi.fn(),
  submitRiskStrategyCompliance: vi.fn(),
  confirmRiskStrategyGoLive: vi.fn()
}));

const mockedFetch = vi.mocked(fetchRiskStrategyReviews);
const mockedDecide = vi.mocked(decideRiskStrategyReview);
const mockedSubmitCompliance = vi.mocked(submitRiskStrategyCompliance);
const mockedConfirmGoLive = vi.mocked(confirmRiskStrategyGoLive);

function flushPromises(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 0));
}

async function mountSubject() {
  const pinia = createPinia();
  setActivePinia(pinia);
  let api: ReturnType<typeof useRiskStrategyReview> | null = null;
  const Harness = defineComponent({
    setup() {
      api = useRiskStrategyReview();
      return () => h("div");
    }
  });
  mount(Harness, { global: { plugins: [pinia] } });
  await flushPromises();
  return api!;
}

describe("useRiskStrategyReview", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedFetch.mockResolvedValue(reviewList());
    mockedDecide.mockResolvedValue({
      strategyChangeReview: reviewList().items[0]!,
      requiresComplianceSubmission: true
    });
    mockedSubmitCompliance.mockResolvedValue({
      submissionId: "sub-review-1",
      reviewId: "review-rule-kyt-high-amount-1",
      ml007ReviewRef: "ml007-review-1",
      submissionPayloadSummary: "summary",
      complianceStatus: "submitted",
      timeline: [],
      lastPolledAt: "2026-05-09T00:00:00Z",
      canGoLive: false,
      pollingIndicator: "30s"
    });
    mockedConfirmGoLive.mockResolvedValue({
      ruleGoLivePlan: {
        goLiveId: "golive-review-rule-kyt-high-amount-1",
        ruleId: "rule-kyt-high-amount",
        versionId: "ver-kyt-high-amount-1",
        timing: "immediate",
        scopeReadonly: "scope",
        goLiveStatus: "active",
        confirmButtonEnabled: false
      },
      riskRuleStatus: "active",
      ruleVersionStatus: "active"
    });
  });

  it("loads reviews and executes manager governance actions", async () => {
    const api = await mountSubject();

    expect(api.reviews.value[0]?.reviewId).toBe("review-rule-kyt-high-amount-1");
    await api.decide("review-rule-kyt-high-amount-1", { reviewAction: "approve", reviewNote: "Approved" });
    await api.submitCompliance("review-rule-kyt-high-amount-1", {
      submissionPayloadSummary: "Submit for compliance",
      ruleVersionRef: "ver-kyt-high-amount-1",
      evidenceRefs: ["test-1"]
    });
    await api.confirmGoLive("golive-review-rule-kyt-high-amount-1", {
      timing: "immediate",
      scopeConfirmation: "Scope confirmed"
    });

    expect(mockedDecide).toHaveBeenCalledWith("review-rule-kyt-high-amount-1", expect.objectContaining({ reviewAction: "approve" }));
    expect(mockedSubmitCompliance).toHaveBeenCalledWith("review-rule-kyt-high-amount-1", expect.objectContaining({ ruleVersionRef: "ver-kyt-high-amount-1" }));
    expect(mockedConfirmGoLive).toHaveBeenCalledWith("golive-review-rule-kyt-high-amount-1", expect.objectContaining({ scopeConfirmation: "Scope confirmed" }));
  });
});

function reviewList(): RiskStrategyReviewListResponse {
  return {
    items: [{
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
    }],
    pagination: { page: 1, pageSize: 20, totalPages: 1, totalCount: 1 },
    filterOptions: { reviewStatus: ["pending_review"] }
  };
}
