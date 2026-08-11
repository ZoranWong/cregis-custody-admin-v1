import { mount } from "@vue/test-utils";
import { computed, defineComponent, h, ref } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import ComplianceCaseDetailPage from "@/pages/compliance/ComplianceCaseDetailPage.vue";
import type { ComplianceCaseDetailResponse } from "@/features/compliance/types";

const detailRef = ref<ComplianceCaseDetailResponse | null>(null);
const submitFinalDecision = vi.fn();

vi.mock("vue-router", () => ({
  RouterLink: defineComponent({
    props: { to: { type: [String, Object], required: true } },
    setup(_, { slots }) {
      return () => h("a", slots.default?.());
    }
  }),
  useRoute: () => ({ params: { ticketId: "TK-7" } })
}));

vi.mock("@/layouts/AdminShellLayout.vue", () => ({
  default: defineComponent({
    setup(_, { slots }) {
      return () => h("main", slots.default?.());
    }
  })
}));

vi.mock("@/features/compliance/useComplianceCaseDetail", () => ({
  useComplianceCaseDetail: () => ({
    loading: ref(false),
    actionPending: ref(false),
    conflictMessage: ref(""),
    detail: detailRef,
    canReview: computed(() => Boolean(detailRef.value?.review.submitEnabled)),
    canFinalDecision: computed(() => Boolean(detailRef.value?.finalDecision.submitEnabled)),
    submitReview: vi.fn(),
    submitFinalDecision
  })
}));

afterEach(() => {
  detailRef.value = null;
  submitFinalDecision.mockReset();
});

describe("ComplianceCaseDetailPage", () => {
  it("maps rule review primary and secondary decisions", async () => {
    detailRef.value = detail({ complianceCase: { ...baseComplianceCase(), caseType: "rule_review" } });
    const wrapper = mount(ComplianceCaseDetailPage);

    await wrapper.get("[data-testid='compliance-decision-primary']").trigger("click");
    await wrapper.get("[data-testid='compliance-decision-secondary']").trigger("click");
    await wrapper.get("[data-testid='compliance-decision-return']").trigger("click");

    expect(submitFinalDecision).toHaveBeenNthCalledWith(1, "approve", "Final decision approved by compliance supervisor");
    expect(submitFinalDecision).toHaveBeenNthCalledWith(2, "reject", "Final decision rejected by compliance supervisor");
    expect(submitFinalDecision).toHaveBeenNthCalledWith(3, "request_revision", "Final decision returned for additional review");
  });

  it("maps escalation primary and secondary decisions", async () => {
    detailRef.value = detail({ complianceCase: { ...baseComplianceCase(), caseType: "escalation" } });
    const wrapper = mount(ComplianceCaseDetailPage);

    await wrapper.get("[data-testid='compliance-decision-primary']").trigger("click");
    await wrapper.get("[data-testid='compliance-decision-secondary']").trigger("click");
    await wrapper.get("[data-testid='compliance-decision-return']").trigger("click");

    expect(submitFinalDecision).toHaveBeenNthCalledWith(1, "confirm", "Final decision approved by compliance supervisor");
    expect(submitFinalDecision).toHaveBeenNthCalledWith(2, "overturn", "Final decision rejected by compliance supervisor");
    expect(submitFinalDecision).toHaveBeenNthCalledWith(3, "return_for_supplement", "Final decision returned for additional review");
  });
});

function detail(overrides: Partial<ComplianceCaseDetailResponse> = {}): ComplianceCaseDetailResponse {
  return {
    ticketShell: {
      ticket: {
        ticketId: "TK-7",
        ticketNumber: "TK-202605-007",
        title: "Compliance case",
        ticketType: "COMPLIANCE_RISK_ESCALATION",
        engineState: "assigned",
        displayStatus: "new",
        urgency: "high",
        creator: { accountId: "system", displayName: "System" },
        assignee: { accountId: "compliance-reviewer-01", displayName: "Compliance Reviewer" },
        createdAt: "2026-05-08 10:00:00"
      },
      businessContext: {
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
    complianceCase: baseComplianceCase(),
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
    review: { opinion: "Reviewed", submitted: true, withdrawn: false, submitEnabled: false },
    finalDecision: { submitEnabled: true, syncedToMl006: false, ml006SupplementReceived: false },
    ml006SyncResult: null,
    outboxNotification: null,
    ticketVersion: 2,
    ...overrides
  };
}

function baseComplianceCase() {
  return {
    ticketId: "TK-7",
    caseId: "CC-202605-1007",
    caseType: "escalation",
    subjectName: "Orion Markets",
    priority: "high",
    submittedAt: "2026-05-08 10:00:00",
    status: "pending_final_decision",
    rawProjection: {}
  };
}
