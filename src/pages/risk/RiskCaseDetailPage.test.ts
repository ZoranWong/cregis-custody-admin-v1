import { mount } from "@vue/test-utils";
import { computed, defineComponent, h, ref } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import RiskCaseDetailPage from "@/pages/risk/RiskCaseDetailPage.vue";
import type { RiskCaseDetailResponse } from "@/features/risk/types";

const detailRef = ref<RiskCaseDetailResponse | null>(detail());
const submitDisposition = vi.fn();
const adjudicate = vi.fn();
const escalate = vi.fn();

vi.mock("vue-router", () => ({
  RouterLink: defineComponent({
    props: {
      to: { type: String, required: true },
    },
    setup(props, { slots }) {
      return () => h("a", { href: props.to }, slots.default?.());
    }
  }),
  useRoute: () => ({ params: { ticketId: "TK-3" } })
}));

vi.mock("@/layouts/AdminShellLayout.vue", () => ({
  default: defineComponent({
    setup(_, { slots }) {
      return () => h("main", slots.default?.());
    }
  })
}));

vi.mock("@/features/risk/useRiskCaseDetail", () => ({
  useRiskCaseDetail: () => ({
    loading: ref(false),
    actionPending: ref(false),
    conflictMessage: ref(""),
    detail: detailRef,
    canSubmitDisposition: computed(() => Boolean(detailRef.value?.disposition.submitEnabled)),
    canSubmitAdjudication: computed(() => Boolean(detailRef.value?.adjudication.submitEnabled)),
    canEscalate: computed(() => Boolean(detailRef.value?.availableActions.includes("escalate_to_compliance"))),
    submitDisposition,
    adjudicate,
    escalate
  })
}));

afterEach(() => {
  detailRef.value = detail();
  submitDisposition.mockReset();
  adjudicate.mockReset();
  escalate.mockReset();
});

describe("RiskCaseDetailPage", () => {
  it("renders the prototype case detail sections", () => {
    const wrapper = mount(RiskCaseDetailPage);

    expect(wrapper.get('a[href="/risk"]').text()).toContain("Back to Queue");
    expect(wrapper.text()).toContain("Ticket Shell");
    expect(wrapper.text()).toContain("Risk Case Extension");
    expect(wrapper.text()).toContain("Merchant Context");
    expect(wrapper.text()).toContain("Ticket Audit Trail");
    expect(wrapper.text()).toContain("Ticket Action");
  });

  it("opens the KYT raw report modal from the risk extension", async () => {
    const wrapper = mount(RiskCaseDetailPage);

    expect(wrapper.find(".modal").exists()).toBe(false);
    await wrapper.get("button.btn-ghost").trigger("click");

    expect(wrapper.get(".modal").text()).toContain("KYT Provider Raw Report");
    expect(wrapper.get(".modal-pre").text()).toContain("Elliptic");
    expect(wrapper.get(".modal-pre").text()).toContain("FastPay HK Ltd.");
  });

  it("submits reviewer-entered disposition opinion and notes", async () => {
    const wrapper = mount(RiskCaseDetailPage);

    const fields = wrapper.findAll("textarea");
    await fields[0]!.setValue("Recommend hold for supervisor review");
    await fields[1]!.setValue("KYT score remains elevated after manual review");
    await wrapper.get(".op-panel .btn-primary").trigger("click");

    expect(submitDisposition).toHaveBeenCalledWith(
      "Recommend hold for supervisor review",
      "KYT score remains elevated after manual review",
    );
  });
});

function detail(): RiskCaseDetailResponse {
  return {
    ticketShell: {
      ticket: {
        ticketId: "TK-3",
        ticketNumber: "TK-202605-003",
        title: "Risk case review ticket",
        ticketType: "RISK_CASE_REVIEW",
        engineState: "assigned",
        displayStatus: "pending_disposition",
        urgency: "high",
        creator: { accountId: "system", displayName: "KYT screening automation" },
        assignee: { accountId: "risk-reviewer-01", displayName: "Li Wei" },
        createdAt: "2026-05-08 10:00:00"
      },
      businessContext: {
        merchant: { merchantId: "M-1003", displayName: "FastPay HK Ltd." },
        upstreamTriggerSource: "Operations KYT screening",
        currentQueue: "Risk Disposition",
        sla: { remainingText: "01:42 remaining", ratioRemaining: 0.5, breached: false, severity: "warning" }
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
      riskType: "sanctions_match",
      riskLevel: "high",
      status: "pending",
      domainPriority: "high",
      readonlyAfterEscalation: false,
      rawProjection: { source: "kyt" }
    },
    kytSummary: {
      riskScore: 87,
      riskCategory: "Sanctions / OFAC SDN List",
      matchHits: [
        { match_type: "SDN List", match_desc: "Entity name match: FastPay Holdings" },
      ],
      rawReportAvailable: true,
      provider: "Elliptic",
      queryTime: "2026-05-08 10:00:00"
    },
    merchantContext: {
      merchantName: "FastPay HK Ltd.",
      merchantType: "Payment Service Provider",
      merchantStatus: "Active",
      onboardedAt: "2025-11-15",
      recentTxCount30d: 1247,
      recentTxVolume30d: "2.8M USD",
      recentTxSummary30d: "3 flagged by KYT"
    },
    disposition: { submitEnabled: true, caseClaimedByOther: false, escalated: false },
    adjudication: { submitEnabled: false, timeoutWarning: false, escalatedReadonly: false },
    followUpRefs: [],
    evidenceRefs: [],
    comments: [],
    operationHistory: [{
      eventId: "evt-1",
      ticketId: "TK-3",
      eventType: "ticket_created",
      actor: "System",
      occurredAt: "2026-05-08 10:00:00",
      summary: "Sanctions screening triggered"
    }],
    availableActions: ["submit_disposition"],
    ticketVersion: 1
  };
}
