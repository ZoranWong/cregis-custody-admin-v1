import { createPinia, setActivePinia } from "pinia";
import { defineComponent, h } from "vue";
import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchComplianceCaseDetail, submitComplianceFinalDecision, submitComplianceReview } from "@/api/compliance";
import { useComplianceCaseDetail } from "@/features/compliance/useComplianceCaseDetail";
import type { ComplianceCaseDetailResponse } from "@/features/compliance/types";

vi.mock("@/api/compliance", () => ({
  fetchComplianceCaseDetail: vi.fn(),
  submitComplianceReview: vi.fn(),
  submitComplianceFinalDecision: vi.fn()
}));

const mockedFetchComplianceCaseDetail = vi.mocked(fetchComplianceCaseDetail);
const mockedSubmitComplianceReview = vi.mocked(submitComplianceReview);
const mockedSubmitComplianceFinalDecision = vi.mocked(submitComplianceFinalDecision);

function flushPromises(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 0));
}

function detail(overrides: Partial<ComplianceCaseDetailResponse> = {}): ComplianceCaseDetailResponse {
  return {
    ticketShell: {
      ticket: {
        ticketId: "TK-7",
        ticketNumber: "TK-202605-007",
        title: "Compliance escalation final decision",
        ticketType: "COMPLIANCE_RISK_ESCALATION",
        engineState: "assigned",
        displayStatus: "new",
        urgency: "high",
        creator: { accountId: "system", displayName: "System" },
        assignee: { accountId: "compliance-reviewer-01", displayName: "Compliance Reviewer" },
        createdAt: "2026-05-08 10:00:00"
      },
      businessContext: {
        merchant: { merchantId: "M-1007", displayName: "Orion Markets" },
        upstreamTriggerSource: "compliance",
        currentQueue: "domain_processing",
        sla: { remainingText: "4h", ratioRemaining: 0.4, breached: false, severity: "warning" }
      },
      detail: { description: "Compliance projection context" },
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
      ticketVersion: 2
    },
    complianceCase: {
      ticketId: "TK-7",
      caseId: "CC-202605-1007",
      caseType: "escalation",
      subjectName: "Orion Markets",
      priority: "high",
      submittedAt: "2026-05-08 10:00:00",
      status: "pending_review",
      rawProjection: {}
    },
    escalationPackage: {
      escalatedFrom: "ML-006",
      escalatedBy: "risk_supervisor",
      escalatedAt: "2026-05-08 10:00:00",
      escalationReason: "regulatory_risk",
      riskType: "transaction_pattern",
      priority: "high",
      sourceTagColor: "red"
    },
    ml006DispositionHistory: [],
    ml006RawData: [],
    review: { submitted: false, withdrawn: false, submitEnabled: true },
    finalDecision: { submitEnabled: false, syncedToMl006: false, ml006SupplementReceived: false },
    ml006SyncResult: null,
    outboxNotification: null,
    ticketVersion: 2,
    ...overrides
  };
}

async function mountSubject() {
  const pinia = createPinia();
  setActivePinia(pinia);
  let api: ReturnType<typeof useComplianceCaseDetail> | null = null;
  const Harness = defineComponent({
    setup() {
      api = useComplianceCaseDetail("TK-7");
      return () => h("div");
    }
  });
  mount(Harness, { global: { plugins: [pinia] } });
  await flushPromises();
  return api!;
}

describe("useComplianceCaseDetail", () => {
  beforeEach(() => {
    mockedFetchComplianceCaseDetail.mockReset();
    mockedSubmitComplianceReview.mockReset();
    mockedSubmitComplianceFinalDecision.mockReset();
    mockedFetchComplianceCaseDetail.mockResolvedValue(detail());
    mockedSubmitComplianceReview.mockResolvedValue(detail({
      review: { opinion: "Reviewed against compliance policy", submitted: true, withdrawn: false, submitEnabled: false },
      finalDecision: { submitEnabled: true, syncedToMl006: false, ml006SupplementReceived: false },
      ticketVersion: 3
    }));
    mockedSubmitComplianceFinalDecision.mockResolvedValue(detail({
      complianceCase: { ...detail().complianceCase, status: "confirmed" },
      review: { opinion: "Reviewed against compliance policy", submitted: true, withdrawn: false, submitEnabled: false },
      finalDecision: {
        decision: "confirm",
        opinion: "Confirmed by compliance supervisor",
        submitEnabled: false,
        syncedToMl006: true,
        ml006SupplementReceived: false
      },
      ml006SyncResult: { decision: "confirm", synced: true },
      ticketVersion: 4
    }));
  });

  it("keeps ticket shell separate from compliance projection", async () => {
    const api = await mountSubject();

    expect(api.detail.value?.ticketShell.ticket.ticketType).toBe("COMPLIANCE_RISK_ESCALATION");
    expect(api.detail.value?.complianceCase.caseId).toBe("CC-202605-1007");
    expect(api.canReview.value).toBe(true);
  });

  it("submits review and final decision with current ticket version", async () => {
    const api = await mountSubject();
    await api.submitReview("Reviewed against compliance policy");

    expect(mockedSubmitComplianceReview).toHaveBeenCalledWith("TK-7", {
      ticketVersion: 2,
      opinion: "Reviewed against compliance policy"
    });
    expect(api.canFinalDecision.value).toBe(true);

    await api.submitFinalDecision("confirm", "Confirmed by compliance supervisor");

    expect(mockedSubmitComplianceFinalDecision).toHaveBeenCalledWith("TK-7", {
      ticketVersion: 3,
      decision: "confirm",
      opinion: "Confirmed by compliance supervisor"
    });
    expect(api.detail.value?.ml006SyncResult).toEqual({ decision: "confirm", synced: true });
  });
});
