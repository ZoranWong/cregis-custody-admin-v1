import { mount } from "@vue/test-utils";
import { defineComponent, h, reactive, ref } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import RiskQueuePage from "@/pages/risk/RiskQueuePage.vue";

const updateFilter = vi.fn();
const push = vi.fn();
const filters = reactive<{ tab: "disposition" | "approval" }>({ tab: "disposition" });

vi.mock("vue-router", () => ({
  RouterLink: defineComponent({
    props: {
      to: { type: String, required: true },
    },
    setup(props, { slots }) {
      return () => h("a", { href: props.to }, slots.default?.());
    }
  }),
  useRouter: () => ({ push })
}));

vi.mock("@/layouts/AdminShellLayout.vue", () => ({
  default: defineComponent({
    setup(_, { slots }) {
      return () => h("main", slots.default?.());
    }
  })
}));

vi.mock("@/features/risk/useRiskQueue", () => ({
  useRiskQueue: () => ({
    filters,
    loading: ref(false),
    errorMessage: ref(""),
    cases: ref([{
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
    }]),
    pagination: ref({ page: 1, pageSize: 20, totalPages: 1, totalCount: 12 }),
    load: vi.fn(),
    updateFilter
  })
}));

afterEach(() => {
  filters.tab = "disposition";
  updateFilter.mockReset();
  push.mockReset();
});

describe("RiskQueuePage", () => {
  it("uses prototype queue tabs instead of a Tab select filter", async () => {
    const wrapper = mount(RiskQueuePage);

    expect(wrapper.find("select").text()).not.toContain("Disposition");
    expect(wrapper.find(".page-tabs").text()).toContain("Disposition Queue");
    expect(wrapper.find(".page-tabs").text()).toContain("Approval Queue");
    expect(wrapper.text()).toContain("Ticket ID");
    expect(wrapper.text()).toContain("Risk Extension");
    expect(wrapper.text()).toContain("Submitted");
    expect(wrapper.text()).toContain("pending");
    expect(wrapper.text()).toContain("2026-05-08 10:00:00");
    expect(wrapper.text()).toContain("8h 00m");

    await wrapper.findAll(".page-tab")[1]!.trigger("click");

    expect(updateFilter).toHaveBeenCalledWith({ tab: "approval" });
  });

  it("shows the approval-only pending final decision control", async () => {
    filters.tab = "approval";
    const wrapper = mount(RiskQueuePage);

    expect(wrapper.text()).toContain("Pending Final Decision only");
  });
});
