import { createPinia, setActivePinia } from "pinia";
import { defineComponent, h } from "vue";
import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchRiskCaseQueue } from "@/api/risk";
import { useRiskQueue } from "@/features/risk/useRiskQueue";

vi.mock("@/api/risk", () => ({
  fetchRiskCaseQueue: vi.fn()
}));

const mockedFetchRiskCaseQueue = vi.mocked(fetchRiskCaseQueue);

function flushPromises(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 0));
}

async function mountSubject() {
  const pinia = createPinia();
  setActivePinia(pinia);
  let api: ReturnType<typeof useRiskQueue> | null = null;
  const Harness = defineComponent({
    setup() {
      api = useRiskQueue();
      return () => h("div");
    }
  });
  mount(Harness, { global: { plugins: [pinia] } });
  await flushPromises();
  return api!;
}

describe("useRiskQueue", () => {
  beforeEach(() => {
    mockedFetchRiskCaseQueue.mockReset();
    mockedFetchRiskCaseQueue.mockResolvedValue({
      items: [{
        ticketId: "TK-3",
        ticketNumber: "TK-202605-003",
        caseId: "RC-202605-1003",
        priority: "high",
        merchantName: "Orion Markets",
        riskType: "transaction_pattern",
        submittedAt: "2026-05-08 10:00:00",
        sla: { remainingText: "8h 00m", ratioRemaining: 0.5, breached: false, severity: "warning" },
        status: "pending",
        assigneeName: "Risk Reviewer",
        assigneeInitials: "RR",
        ticketVersion: 1
      }],
      pagination: { page: 1, pageSize: 20, totalPages: 1, totalCount: 1 },
      filterOptions: { priorityOptions: ["high", "medium", "low"] }
    });
  });

  it("loads risk queue with disposition defaults", async () => {
    const api = await mountSubject();

    expect(mockedFetchRiskCaseQueue).toHaveBeenCalledWith(expect.objectContaining({ tab: "disposition" }));
    expect(api.cases.value[0]?.caseId).toBe("RC-202605-1003");
    expect(api.pagination.value.totalCount).toBe(1);
  });
});
