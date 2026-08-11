import { createPinia, setActivePinia } from "pinia";
import { defineComponent, h } from "vue";
import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchComplianceCases } from "@/api/compliance";
import { useComplianceQueue } from "@/features/compliance/useComplianceQueue";

vi.mock("@/api/compliance", () => ({
  fetchComplianceCases: vi.fn()
}));

const mockedFetchComplianceCases = vi.mocked(fetchComplianceCases);

function flushPromises(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 0));
}

async function mountSubject() {
  const pinia = createPinia();
  setActivePinia(pinia);
  let api: ReturnType<typeof useComplianceQueue> | null = null;
  const Harness = defineComponent({
    setup() {
      api = useComplianceQueue();
      return () => h("div");
    }
  });
  mount(Harness, { global: { plugins: [pinia] } });
  await flushPromises();
  return api!;
}

describe("useComplianceQueue", () => {
  beforeEach(() => {
    mockedFetchComplianceCases.mockReset();
    mockedFetchComplianceCases.mockResolvedValue({
      items: [{
        ticketId: "TK-7",
        ticketNumber: "TK-202605-007",
        caseId: "CC-202605-1007",
        caseType: "escalation",
        subjectName: "Orion Markets",
        priority: "high",
        submittedAt: "2026-05-08 10:00:00",
        status: "pending_final_decision",
        assigneeName: "Compliance Reviewer",
        assigneeInitials: "CR",
        ticketVersion: 2
      }],
      pagination: { page: 1, pageSize: 20, totalPages: 1, totalCount: 1 },
      tabInfo: { currentTab: "all", tabEnabled: true },
      filterOptions: { caseTypeOptions: ["rule_review", "escalation"] }
    });
  });

  it("loads compliance queue with all-tab defaults", async () => {
    const api = await mountSubject();

    expect(mockedFetchComplianceCases).toHaveBeenCalledWith(expect.objectContaining({
      tab: "all",
      page: 1,
      pageSize: 20,
      sortField: "priority",
      sortDirection: "desc"
    }));
    expect(api.cases.value[0]?.caseId).toBe("CC-202605-1007");
    expect(api.pagination.value.totalCount).toBe(1);
  });

  it("resets pagination for filters and toggles contract sorting", async () => {
    const api = await mountSubject();

    api.updateFilter({ caseType: "escalation", status: "pending_final", page: 4 });
    await flushPromises();
    api.toggleSort("subject_name");
    await flushPromises();

    expect(mockedFetchComplianceCases).toHaveBeenNthCalledWith(2, expect.objectContaining({
      caseType: "escalation",
      status: "pending_final",
      page: 4
    }));
    expect(mockedFetchComplianceCases).toHaveBeenNthCalledWith(3, expect.objectContaining({
      sortField: "subject_name",
      sortDirection: "desc",
      page: 1
    }));
  });
});
