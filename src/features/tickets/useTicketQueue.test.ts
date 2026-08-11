import { createPinia, setActivePinia } from "pinia";
import { defineComponent, h } from "vue";
import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchTicketQueue } from "@/api/tickets";
import { useTicketQueue } from "@/features/tickets/useTicketQueue";

vi.mock("@/api/tickets", () => ({
  fetchTicketQueue: vi.fn()
}));

const mockedFetchTicketQueue = vi.mocked(fetchTicketQueue);

function flushPromises(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 0));
}

async function mountSubject() {
  const pinia = createPinia();
  setActivePinia(pinia);
  let api: ReturnType<typeof useTicketQueue> | null = null;
  const Harness = defineComponent({
    setup() {
      api = useTicketQueue();
      return () => h("div");
    }
  });
  mount(Harness, { global: { plugins: [pinia] } });
  await flushPromises();
  return api!;
}

describe("useTicketQueue", () => {
  beforeEach(() => {
    mockedFetchTicketQueue.mockReset();
    mockedFetchTicketQueue.mockResolvedValue({
      items: [
        {
          ticketId: "TK-1",
          ticketNumber: "TK-202604-001",
          title: "KYB review needs operation follow-up",
          ticketType: "kyb_review",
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
          },
          upstreamTriggerSource: "kyb",
          urgency: "high",
          displayStatus: "new",
          sla: { remainingText: "4h 20m", ratioRemaining: 0.64, breached: false, severity: "warning" },
          assignee: { accountId: "ops-reviewer-01", displayName: "Operations Reviewer" },
          merchant: { merchantId: "M-1001", displayName: "Atlas Digital" },
          currentQueue: "domain_processing",
          ticketVersion: 1
        }
      ],
      pagination: { page: 1, pageSize: 10, totalPages: 1, totalCount: 1 },
      filterOptions: { queue: ["all"] },
      adapterTypeProfiles: [],
      semanticErrors: [{ semanticCode: "stale_ticket_version", httpStatus: 409, meaning: "stale", frontendRule: "reload" }]
    });
  });

  it("loads persisted ticket read model fields", async () => {
    const api = await mountSubject();

    expect(mockedFetchTicketQueue).toHaveBeenCalledWith(expect.objectContaining({ center: "operations" }));
    expect(api.tickets.value[0]?.ticketVersion).toBe(1);
    expect(api.tickets.value[0]?.domainExtension?.projectionSchemaKey).toBe("risk_case_ticket_projection");
    expect(api.pagination.value.totalCount).toBe(1);
    expect(api.errorMessage.value).toBe("");
  });

  it("keeps an explicit error state when queue loading fails", async () => {
    mockedFetchTicketQueue.mockRejectedValueOnce(new Error("backend unavailable"));

    const api = await mountSubject();

    expect(api.tickets.value).toEqual([]);
    expect(api.errorMessage.value).toBe("backend unavailable");
  });
});
