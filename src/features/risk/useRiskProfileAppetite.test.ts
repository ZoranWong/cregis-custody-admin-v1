import { createPinia, setActivePinia } from "pinia";
import { defineComponent, h } from "vue";
import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { confirmRiskAppetite, fetchRiskAppetite, fetchRiskProfiles, submitRiskAppetite } from "@/api/risk";
import { useRiskProfileAppetite } from "@/features/risk/useRiskProfileAppetite";
import type { RiskAppetiteResponse, RiskProfileListResponse } from "@/features/risk/strategyGovernanceTypes";

vi.mock("@/api/risk", () => ({
  fetchRiskProfiles: vi.fn(),
  fetchRiskAppetite: vi.fn(),
  submitRiskAppetite: vi.fn(),
  confirmRiskAppetite: vi.fn()
}));

const mockedProfiles = vi.mocked(fetchRiskProfiles);
const mockedAppetite = vi.mocked(fetchRiskAppetite);
const mockedSubmit = vi.mocked(submitRiskAppetite);
const mockedConfirm = vi.mocked(confirmRiskAppetite);

function flushPromises(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 0));
}

async function mountSubject() {
  const pinia = createPinia();
  setActivePinia(pinia);
  let api: ReturnType<typeof useRiskProfileAppetite> | null = null;
  const Harness = defineComponent({
    setup() {
      api = useRiskProfileAppetite();
      return () => h("div");
    }
  });
  mount(Harness, { global: { plugins: [pinia] } });
  await flushPromises();
  return api!;
}

describe("useRiskProfileAppetite", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedProfiles.mockResolvedValue(profileList());
    mockedAppetite.mockResolvedValue(appetite("active", false));
    mockedSubmit.mockResolvedValue(appetite("pending_dual_confirmation", true));
    mockedConfirm.mockResolvedValue(appetite("active", false));
  });

  it("loads profiles and handles appetite submit/confirm", async () => {
    const api = await mountSubject();

    expect(api.profiles.value[0]?.merchantName).toBe("Orion Markets");
    expect(api.currentConfig.value?.configStatus).toBe("active");
    await api.submit({
      highRiskThreshold: 90,
      mediumRiskThreshold: 65,
      autoEscalationCondition: "risk_score >= 95",
      largeAmountThreshold: 75000,
      reassessmentCycle: "14d",
      changeDiff: "Raise thresholds"
    });
    expect(api.dualConfirmationRequired.value).toBe(true);

    await api.confirm("appetite-draft-2", { confirmationNote: "Confirmed" });
    expect(mockedConfirm).toHaveBeenCalledWith("appetite-draft-2", { confirmationNote: "Confirmed" });
  });
});

function profileList(): RiskProfileListResponse {
  return {
    items: [{
      profileId: "profile-orion-markets",
      subjectRef: "merchant-orion",
      merchantName: "Orion Markets",
      merchantType: "enterprise",
      riskLevel: "high",
      riskScore: 88,
      recentEventCount: 12,
      highRiskFlag: true,
      updatedAt: "2026-05-09T00:00:00Z",
      eventTimeline: [{
        timestamp: "2026-05-09T00:00:00Z",
        type: "rule_hit",
        summary: "High amount rule hit",
        linked_record_ref: "rule-kyt-high-amount"
      }],
      ruleHits: [{
        rule_id: "rule-kyt-high-amount",
        hit_count: 7
      }],
      dispositionHistory: [{
        case_id: "RC-202605-1003",
        decision: "escalated"
      }]
    }],
    pagination: { page: 1, pageSize: 20, totalPages: 1, totalCount: 1 },
    filterOptions: { riskLevel: ["high"] }
  };
}

function appetite(status: string, dualRequired: boolean): RiskAppetiteResponse {
  return {
    riskAppetiteConfig: {
      appetiteConfigId: dualRequired ? "appetite-draft-2" : "appetite-active-1",
      versionNumber: dualRequired ? 2 : 1,
      highRiskThreshold: 90,
      mediumRiskThreshold: 65,
      autoEscalationCondition: "risk_score >= 95",
      largeAmountThreshold: 75000,
      reassessmentCycle: "14d",
      changeDiff: "Raise thresholds",
      submittedBy: "manager-1",
      submittedAt: "2026-05-09T00:00:00Z",
      confirmedBy: dualRequired ? null : "manager-2",
      confirmedAt: dualRequired ? null : "2026-05-09T00:00:00Z",
      configStatus: status,
      thresholdPreview: "high >= 90"
    },
    riskAppetiteDiff: { changeDiff: "Raise thresholds" },
    dualConfirmationRequired: dualRequired,
    canActivate: !dualRequired
  };
}
