import { createPinia, setActivePinia } from "pinia";
import { defineComponent, h } from "vue";
import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/api/request";
import { fetchTicketDetail, startTicketProgress } from "@/api/tickets";
import { useTicketDetail } from "@/features/tickets/useTicketDetail";
import type { TicketDetailView } from "@/features/tickets/types";

vi.mock("@/api/tickets", () => ({
  fetchTicketDetail: vi.fn(),
  startTicketProgress: vi.fn(),
  submitTicketCompletion: vi.fn(),
  closeTicket: vi.fn(),
  addTicketComment: vi.fn(),
  attachTicketEvidence: vi.fn(),
  attachKybTicketContext: vi.fn()
}));

const mockedFetchTicketDetail = vi.mocked(fetchTicketDetail);
const mockedStartTicketProgress = vi.mocked(startTicketProgress);

function flushPromises(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 0));
}

function ticketDetail(overrides: Partial<TicketDetailView> = {}): TicketDetailView {
  return {
    ticket: {
      ticketId: "TK-1",
      ticketNumber: "TK-202604-001",
      title: "KYB review needs operation follow-up",
      ticketType: "kyb_review",
      engineState: "assigned",
      displayStatus: "new",
      urgency: "high",
      creator: { accountId: "creator-01", displayName: "Ticket Creator" },
      assignee: { accountId: "ops-reviewer-01", displayName: "Operations Reviewer" },
      createdAt: "2026-04-29 10:00:00"
    },
    businessContext: {
      merchant: { merchantId: "M-1001", displayName: "Atlas Digital" },
      upstreamTriggerSource: "kyb",
      currentQueue: "domain_processing",
      sla: { remainingText: "4h 20m", ratioRemaining: 0.64, breached: false, severity: "warning" }
    },
    detail: {
      description: "Review package",
      typeExtensionSummary: "KYB refs only",
      domainExtension: {
        typeProfile: {
          ticketType: "RISK_CASE_REVIEW",
          typeFamily: "risk",
          owningCenter: "risk",
          domainOwner: "ML-006",
          allowedDomainObjectType: "risk_case",
          initialQueue: "domain_processing",
          defaultUrgency: "high",
          closePolicy: "domain_terminal_projection_close",
          activeState: "active"
        },
        binding: {
          bindingId: "bind-TK-1",
          ticketId: "TK-1",
          ticketType: "RISK_CASE_REVIEW",
          domainOwner: "ML-006",
          domainObjectType: "risk_case",
          domainObjectRef: "risk-case-1",
          projectionSchemaKey: "risk_case_ticket_projection",
          projectionVersion: 1,
          syncDirection: "bidirectional_status_projection",
          lifecycleState: "active"
        },
        projectionSchemaKey: "risk_case_ticket_projection",
        projection: { risk_case_status: "pending_disposition" }
      }
    },
    followUpRefs: [],
    evidenceRefs: [],
    comments: [],
    auditEvents: [],
    availableActions: ["start_progress", "add_comment", "add_evidence", "reassign"],
    actionPermissions: {
      start_progress: { enabled: true },
      reassign: { enabled: true },
      add_comment: { enabled: true },
      add_evidence: { enabled: true },
      submit_completion: { enabled: false, disabledReason: "Action is unavailable for the current ticket state or role." },
      close: { enabled: false, disabledReason: "Action is unavailable for the current ticket state or role." },
      withdraw: { enabled: false, disabledReason: "Action is unavailable for the current ticket state or role." }
    },
    ticketVersion: 1,
    ...overrides
  };
}

async function mountSubject() {
  const pinia = createPinia();
  setActivePinia(pinia);
  let api: ReturnType<typeof useTicketDetail> | null = null;
  const Harness = defineComponent({
    setup() {
      api = useTicketDetail("TK-1");
      return () => h("div");
    }
  });
  mount(Harness, { global: { plugins: [pinia] } });
  await flushPromises();
  return api!;
}

describe("useTicketDetail", () => {
  beforeEach(() => {
    mockedFetchTicketDetail.mockReset();
    mockedStartTicketProgress.mockReset();
    mockedFetchTicketDetail.mockResolvedValue(ticketDetail());
    mockedStartTicketProgress.mockResolvedValue(ticketDetail({
      ticket: { ...ticketDetail().ticket, engineState: "in_progress", displayStatus: "in_progress" },
      ticketVersion: 2
    }));
  });

  it("exposes server action permissions and disabled reasons", async () => {
    const api = await mountSubject();

    expect(api.can("start_progress")).toBe(true);
    expect(api.can("close")).toBe(false);
    expect(api.disabledReason("close")).toContain("unavailable");
    expect(api.detail.value?.detail.domainExtension?.binding.domainObjectRef).toBe("risk-case-1");
  });

  it("refreshes detail and surfaces conflict state on stale ticket version", async () => {
    mockedStartTicketProgress.mockRejectedValueOnce(new ApiError("stale_ticket_version", 409, "stale_ticket_version"));
    mockedFetchTicketDetail
      .mockResolvedValueOnce(ticketDetail())
      .mockResolvedValueOnce(ticketDetail({ ticketVersion: 3 }));

    const api = await mountSubject();
    await api.start();
    await flushPromises();

    expect(api.conflictMessage.value).toContain("updated elsewhere");
    expect(api.detail.value?.ticketVersion).toBe(3);
    expect(mockedFetchTicketDetail).toHaveBeenCalledTimes(2);
  });
});
