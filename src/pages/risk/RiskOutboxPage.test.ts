import { mount } from "@vue/test-utils";
import { defineComponent, h, reactive, ref } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import RiskOutboxPage from "@/pages/risk/RiskOutboxPage.vue";
import type { RiskOutboxNotification } from "@/features/risk/types";

const selected = ref<RiskOutboxNotification | null>(null);
const openNotification = vi.fn(async (notificationId: string) => {
  selected.value = notification(notificationId);
});
const updateFilter = vi.fn();
const filters = reactive<{ type?: string; deliveryStatus?: string; recipient?: string; timeRange?: string; keyword?: string }>({});
const notifications = ref<RiskOutboxNotification[]>([
  notification("NO-202605-001"),
  {
    ...notification("NO-202605-002"),
    caseId: "RC-202605-2002",
    caseMerchant: "Atlas Digital",
    recipient: "Risk Reviewer",
    deliveryStatus: "delivered",
    type: "Adjudication Result",
    decision: "Approved"
  }
]);

vi.mock("@/layouts/AdminShellLayout.vue", () => ({
  default: defineComponent({
    setup(_, { slots }) {
      return () => h("main", slots.default?.());
    }
  })
}));

vi.mock("@/features/risk/useRiskOutbox", () => ({
  useRiskOutbox: () => ({
    filters,
    loading: ref(false),
    detailLoading: ref(false),
    errorMessage: ref(""),
    notifications,
    selected,
    pagination: ref({ page: 1, pageSize: 20, totalPages: 1, totalCount: 2 }),
    load: vi.fn(),
    openNotification,
    updateFilter
  })
}));

afterEach(() => {
  selected.value = null;
  openNotification.mockClear();
  updateFilter.mockClear();
  filters.type = undefined;
  filters.deliveryStatus = undefined;
  filters.recipient = undefined;
  filters.timeRange = undefined;
  filters.keyword = undefined;
});

describe("RiskOutboxPage", () => {
  it("opens notice detail in a drawer from the notification table", async () => {
    const wrapper = mount(RiskOutboxPage);

    expect(wrapper.find(".outbox-drawer").exists()).toBe(false);
    await wrapper.get("tbody tr").trigger("click");
    await wrapper.vm.$nextTick();

    expect(openNotification).toHaveBeenCalledWith("NO-202605-001");
    expect(wrapper.get(".outbox-drawer").text()).toContain("NO-202605-001");
    expect(wrapper.get(".outbox-drawer").text()).toContain("Notice Body");

    await wrapper.get(".drawer-close").trigger("click");

    expect(wrapper.find(".outbox-drawer").exists()).toBe(false);
  });

  it("sends search and reset filters to the outbox query", async () => {
    const wrapper = mount(RiskOutboxPage);

    expect(wrapper.findAll("tbody tr")).toHaveLength(2);
    await wrapper.get(".outbox-search input").setValue("Atlas");
    await wrapper.get(".outbox-search input").trigger("change");

    expect(updateFilter).toHaveBeenCalledWith({ keyword: "Atlas" });
    await wrapper.get(".outbox-reset").trigger("click");

    expect(updateFilter).toHaveBeenCalledWith({
      type: undefined,
      deliveryStatus: undefined,
      recipient: undefined,
      timeRange: undefined,
      keyword: undefined
    });
  });

  it("distinguishes empty outbox from filtered empty result", async () => {
    notifications.value = [];
    const wrapper = mount(RiskOutboxPage);

    expect(wrapper.text()).toContain("No notices yet");

    filters.keyword = "Atlas";
    await wrapper.vm.$nextTick();

    expect(wrapper.text()).toContain("No matching notices");
    expect(wrapper.text()).toContain("Adjust filters or search terms");
    notifications.value = [
      notification("NO-202605-001"),
      {
        ...notification("NO-202605-002"),
        caseId: "RC-202605-2002",
        caseMerchant: "Atlas Digital",
        recipient: "Risk Reviewer",
        deliveryStatus: "delivered",
        type: "Adjudication Result",
        decision: "Approved"
      }
    ];
  });
});

function notification(notificationId: string): RiskOutboxNotification {
  return {
    notificationId,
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
