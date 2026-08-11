import { createPinia, setActivePinia } from "pinia";
import { defineComponent, h } from "vue";
import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchRiskCaseDetail, submitRiskAdjudication, submitRiskDisposition } from "@/api/risk";
import { useRiskCaseDetail } from "@/features/risk/useRiskCaseDetail";
import type { RiskCaseDetailResponse } from "@/features/risk/types";

vi.mock("@/api/risk", () => ({
  fetchRiskCaseDetail: vi.fn(),
  submitRiskDisposition: vi.fn(),
  submitRiskAdjudication: vi.fn(),
  escalateRiskCase: vi.fn()
}));

const mockedFetchRiskCaseDetail = vi.mocked(fetchRiskCaseDetail);
const mockedSubmitRiskDisposition = vi.mocked(submitRiskDisposition);
const mockedSubmitRiskAdjudication = vi.mocked(submitRiskAdjudication);

function flushPromises(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 0));
}

function detail(overrides: Partial<RiskCaseDetailResponse> = {}): RiskCaseDetailResponse {
  return {
    ticketShell: {
      ticket: {
        ticketId: "TK-3",
        ticketNumber: "TK-202605-003",
        title: "Risk case requires disposition",
        ticketType: "RISK_CASE_REVIEW",
        engineState: "assigned",
        displayStatus: "new",
        urgency: "high",
        creator: { accountId: "system", displayName: "System" },
        assignee: { accountId: "risk-reviewer-01", displayName: "Risk Reviewer" },
        createdAt: "2026-05-08 10:00:00"
      },
      businessContext: {
        merchant: { merchantId: "M-1003", displayName: "Orion Markets" },
        upstreamTriggerSource: "risk",
        currentQueue: "domain_processing",
        sla: { remainingText: "8h", ratioRemaining: 0.5, breached: false, severity: "warning" }
      },
      detail: { description: "Risk context" },
      followUpRefs: [],
      evidenceRefs: [],
      comments: [],
      auditEvents: [],
      availableActions: [],
      actionPermissions: {
        start_progress: { enabled: false },
        reassign: { enabled: false },
        add_comment: { enabled: false },
        add_evidence: { enabled: false },
        submit_completion: { enabled: false },
        close: { enabled: false },
        withdraw: { enabled: false }
      },
      ticketVersion: 1
    },
    riskCase: {
      ticketId: "TK-3",
      caseId: "risk-case-1003",
      caseNumber: "RC-202605-1003",
      riskType: "transaction_pattern",
      riskLevel: "high",
      status: "pending",
      domainPriority: "high",
      readonlyAfterEscalation: false,
      rawProjection: {}
    },
    kytSummary: {
      riskScore: 86,
      riskCategory: "transaction_pattern",
      matchHits: [],
      rawReportAvailable: false,
      provider: "KYT Provider",
      queryTime: "2026-05-08 10:00:00"
    },
    merchantContext: {
      merchantName: "Orion Markets",
      merchantType: "Payment Service Provider",
      merchantStatus: "Under Review",
      onboardedAt: "2026-05-08 10:00:00",
      recentTxCount30d: 128,
      recentTxVolume30d: "1250000.00 USDT",
      recentTxSummary30d: "Recent transaction pattern"
    },
    disposition: { submitEnabled: true, caseClaimedByOther: false, escalated: false },
    adjudication: { submitEnabled: false, timeoutWarning: false, escalatedReadonly: false },
    followUpRefs: [],
    evidenceRefs: [],
    comments: [],
    operationHistory: [],
    availableActions: ["submit_disposition"],
    ticketVersion: 1,
    ...overrides
  };
}

async function mountSubject() {
  const pinia = createPinia();
  setActivePinia(pinia);
  let api: ReturnType<typeof useRiskCaseDetail> | null = null;
  const Harness = defineComponent({
    setup() {
      api = useRiskCaseDetail("TK-3");
      return () => h("div");
    }
  });
  mount(Harness, { global: { plugins: [pinia] } });
  await flushPromises();
  return api!;
}

describe("useRiskCaseDetail", () => {
  beforeEach(() => {
    mockedFetchRiskCaseDetail.mockReset();
    mockedSubmitRiskDisposition.mockReset();
    mockedSubmitRiskAdjudication.mockReset();
    mockedFetchRiskCaseDetail.mockResolvedValue(detail());
    mockedSubmitRiskDisposition.mockResolvedValue(detail({
      riskCase: { ...detail().riskCase, status: "pending_approval" },
      disposition: { opinion: "Escalate", submitEnabled: false, caseClaimedByOther: false, escalated: false },
      adjudication: { submitEnabled: true, timeoutWarning: false, escalatedReadonly: false },
      availableActions: ["submit_adjudication", "escalate_to_compliance"]
    }));
  });

  it("keeps ticket shell separate from risk projection", async () => {
    const api = await mountSubject();

    expect(api.detail.value?.ticketShell.ticket.ticketType).toBe("RISK_CASE_REVIEW");
    expect(api.detail.value?.riskCase.caseNumber).toBe("RC-202605-1003");
    expect(api.canSubmitDisposition.value).toBe(true);
  });

  it("submits reviewer disposition with current ticket version", async () => {
    const api = await mountSubject();
    await api.submitDisposition("Escalate", "Needs supervisor");

    expect(mockedSubmitRiskDisposition).toHaveBeenCalledWith("TK-3", {
      ticketVersion: 1,
      opinion: "Escalate",
      notes: "Needs supervisor"
    });
    expect(api.canSubmitAdjudication.value).toBe(true);
  });
});
