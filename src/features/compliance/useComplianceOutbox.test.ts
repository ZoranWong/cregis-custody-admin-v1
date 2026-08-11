import { createPinia, setActivePinia } from "pinia";
import { defineComponent, h } from "vue";
import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchComplianceOutbox, fetchComplianceOutboxNotification } from "@/api/compliance";
import { useComplianceOutbox } from "@/features/compliance/useComplianceOutbox";

vi.mock("@/api/compliance", () => ({
  fetchComplianceOutbox: vi.fn(),
  fetchComplianceOutboxNotification: vi.fn()
}));

const mockedFetchComplianceOutbox = vi.mocked(fetchComplianceOutbox);
const mockedFetchComplianceOutboxNotification = vi.mocked(fetchComplianceOutboxNotification);

function flushPromises(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 0));
}

async function mountSubject() {
  const pinia = createPinia();
  setActivePinia(pinia);
  let api: ReturnType<typeof useComplianceOutbox> | null = null;
  const Harness = defineComponent({
    setup() {
      api = useComplianceOutbox();
      return () => h("div");
    }
  });
  mount(Harness, { global: { plugins: [pinia] } });
  await flushPromises();
  return api!;
}

describe("useComplianceOutbox", () => {
  beforeEach(() => {
    mockedFetchComplianceOutbox.mockReset();
    mockedFetchComplianceOutboxNotification.mockReset();
    mockedFetchComplianceOutbox.mockResolvedValue({
      items: [notification()],
      pagination: { page: 1, pageSize: 20, totalPages: 1, totalCount: 1 },
      filterOptions: { typeOptions: ["Escalation Final Decision"] }
    });
    mockedFetchComplianceOutboxNotification.mockResolvedValue(notification());
  });

  it("loads read-only compliance outbox notifications", async () => {
    const api = await mountSubject();

    expect(mockedFetchComplianceOutbox).toHaveBeenCalledWith(expect.objectContaining({
      page: 1,
      pageSize: 20,
      sortField: "sent_at",
      sortDirection: "desc"
    }));
    expect(api.notifications.value[0]?.notificationId).toBe("CO-202605-001");
  });

  it("loads notification detail for drawer rendering", async () => {
    const api = await mountSubject();
    await api.openNotification("CO-202605-001");

    expect(mockedFetchComplianceOutboxNotification).toHaveBeenCalledWith("CO-202605-001");
    expect(api.selected.value?.body).toContain("confirmed by compliance supervisor");
  });

  it("filters notifications and toggles sent-at sorting with snapshots", async () => {
    const api = await mountSubject();

    api.updateFilter({ type: "Rule Review Result", deliveryStatus: "pending", page: 3 });
    await flushPromises();
    api.toggleSort();
    await flushPromises();

    expect(mockedFetchComplianceOutbox).toHaveBeenNthCalledWith(2, expect.objectContaining({
      type: "Rule Review Result",
      deliveryStatus: "pending",
      page: 3
    }));
    expect(mockedFetchComplianceOutbox).toHaveBeenNthCalledWith(3, expect.objectContaining({
      sortField: "sent_at",
      sortDirection: "asc",
      page: 1
    }));
  });
});

function notification() {
  return {
    notificationId: "CO-202605-001",
    type: "Escalation Final Decision",
    caseId: "CC-202605-1007",
    caseSubject: "Orion Markets",
    recipient: "Risk Team",
    sentAt: "2026-05-08 10:00:00",
    deliveryStatus: "pending",
    body: "Compliance case CC-202605-1007 was confirmed by compliance supervisor.",
    decision: "confirm",
    decisionBy: "compliance_supervisor",
    decidedAt: "2026-05-08 10:00:00"
  };
}
