import { mount } from "@vue/test-utils";
import { defineComponent, h, reactive, ref } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import ComplianceOutboxPage from "@/pages/compliance/ComplianceOutboxPage.vue";
import type { ComplianceOutboxNotification } from "@/features/compliance/types";

const selected = ref<ComplianceOutboxNotification | null>(null);
const openNotification = vi.fn(async (notificationId: string) => {
  selected.value = notification(notificationId);
});
const closeNotification = vi.fn(() => {
  selected.value = null;
});
const updateFilter = vi.fn();
const toggleSort = vi.fn();
const filters = reactive<{ type?: string; deliveryStatus?: string }>({});
const notifications = ref<ComplianceOutboxNotification[]>([
  notification("CO-202605-001"),
  {
    ...notification("CO-202605-002"),
    caseId: "CC-202605-1008",
    caseSubject: "Atlas Digital",
    recipient: "Risk Team",
    deliveryStatus: "delivered",
    type: "Rule Review Result",
    decision: "approve"
  }
]);

vi.mock("@/layouts/AdminShellLayout.vue", () => ({
  default: defineComponent({
    setup(_, { slots }) {
      return () => h("main", slots.default?.());
    }
  })
}));

vi.mock("@/features/compliance/useComplianceOutbox", () => ({
  useComplianceOutbox: () => ({
    filters,
    loading: ref(false),
    detailLoading: ref(false),
    errorMessage: ref(""),
    notifications,
    selected,
    pagination: ref({ page: 1, pageSize: 20, totalPages: 1, totalCount: 2 }),
    load: vi.fn(),
    openNotification,
    closeNotification,
    updateFilter,
    toggleSort
  })
}));

afterEach(() => {
  selected.value = null;
  openNotification.mockClear();
  closeNotification.mockClear();
  updateFilter.mockClear();
  toggleSort.mockClear();
  filters.type = undefined;
  filters.deliveryStatus = undefined;
});

describe("ComplianceOutboxPage", () => {
  it("opens notice detail in the shared outbox drawer", async () => {
    const wrapper = mount(ComplianceOutboxPage);

    expect(wrapper.find(".outbox-drawer").exists()).toBe(false);
    await wrapper.get("tbody tr").trigger("click");
    await wrapper.vm.$nextTick();

    expect(openNotification).toHaveBeenCalledWith("CO-202605-001");
    expect(wrapper.get(".outbox-drawer").text()).toContain("CO-202605-001");
    expect(wrapper.get(".outbox-drawer").text()).toContain("Notice Body");

    await wrapper.get(".drawer-close").trigger("click");

    expect(closeNotification).toHaveBeenCalled();
  });

  it("updates filters and resets the compliance outbox query", async () => {
    const wrapper = mount(ComplianceOutboxPage);

    await wrapper.findAll(".filter-bar select")[0]!.setValue("pending");
    await wrapper.findAll(".filter-bar select")[0]!.trigger("change");
    expect(updateFilter).toHaveBeenCalledWith({ deliveryStatus: "pending" });

    await wrapper.get(".outbox-reset").trigger("click");
    expect(updateFilter).toHaveBeenCalledWith({ type: undefined, deliveryStatus: undefined });

    await wrapper.get(".table-sort").trigger("click");
    expect(toggleSort).toHaveBeenCalled();
  });
});

function notification(notificationId: string): ComplianceOutboxNotification {
  return {
    notificationId,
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
