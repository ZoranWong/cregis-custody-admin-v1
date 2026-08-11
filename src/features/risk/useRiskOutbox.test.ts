import { createPinia, setActivePinia } from "pinia";
import { defineComponent, h } from "vue";
import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchRiskOutbox, fetchRiskOutboxNotification } from "@/api/risk";
import { useRiskOutbox } from "@/features/risk/useRiskOutbox";

vi.mock("@/api/risk", () => ({
  fetchRiskOutbox: vi.fn(),
  fetchRiskOutboxNotification: vi.fn()
}));

const mockedFetchRiskOutbox = vi.mocked(fetchRiskOutbox);
const mockedFetchRiskOutboxNotification = vi.mocked(fetchRiskOutboxNotification);

function flushPromises(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 0));
}

async function mountSubject() {
  const pinia = createPinia();
  setActivePinia(pinia);
  let api: ReturnType<typeof useRiskOutbox> | null = null;
  const Harness = defineComponent({
    setup() {
      api = useRiskOutbox();
      return () => h("div");
    }
  });
  mount(Harness, { global: { plugins: [pinia] } });
  await flushPromises();
  return api!;
}

describe("useRiskOutbox", () => {
  beforeEach(() => {
    mockedFetchRiskOutbox.mockReset();
    mockedFetchRiskOutboxNotification.mockReset();
    mockedFetchRiskOutbox.mockResolvedValue({
      items: [notification()],
      pagination: { page: 1, pageSize: 20, totalPages: 1, totalCount: 1 },
      filterOptions: { typeOptions: ["Escalation Notice"] }
    });
    mockedFetchRiskOutboxNotification.mockResolvedValue(notification());
  });

  it("loads read-only risk outbox notifications", async () => {
    const api = await mountSubject();

    expect(mockedFetchRiskOutbox).toHaveBeenCalledWith(expect.objectContaining({ page: 1, pageSize: 20 }));
    expect(api.notifications.value[0]?.notificationId).toBe("NO-202605-001");
  });

  it("loads notification detail for drawer rendering", async () => {
    const api = await mountSubject();
    await api.openNotification("NO-202605-001");

    expect(mockedFetchRiskOutboxNotification).toHaveBeenCalledWith("NO-202605-001");
    expect(api.selected.value?.body).toContain("compliance final review");
  });

  it("passes recipient, time range, and keyword filters to the outbox API", async () => {
    const api = await mountSubject();

    api.updateFilter({ recipient: "Compliance Team", timeRange: "7d", keyword: "Orion" });
    await flushPromises();

    expect(mockedFetchRiskOutbox).toHaveBeenLastCalledWith(expect.objectContaining({
      recipient: "Compliance Team",
      timeRange: "7d",
      keyword: "Orion"
    }));
  });
});

function notification() {
  return {
    notificationId: "NO-202605-001",
    type: "Escalation Notice",
    caseId: "RC-202605-1003",
    caseMerchant: "Orion Markets",
    recipient: "Compliance Team",
    sentAt: "2026-05-08 10:00:00",
    deliveryStatus: "pending",
    body: "Risk case RC-202605-1003 was escalated for compliance final review.",
    decision: "escalate",
    decisionBy: "risk_supervisor",
    decidedAt: "2026-05-08 10:00:00"
  };
}
