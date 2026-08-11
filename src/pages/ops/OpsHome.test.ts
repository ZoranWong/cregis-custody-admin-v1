import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import OpsHome from "@/pages/ops/OpsHome.vue";
import { fetchOpsHomeSurface } from "@/api/operations";

vi.mock("@/api/operations", () => ({
  fetchOpsHomeSurface: vi.fn()
}));

const mockedFetchOpsHomeSurface = vi.mocked(fetchOpsHomeSurface);

async function mountPage() {
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/home", name: "home", component: OpsHome },
      { path: "/onboarding", name: "ops-onboarding-list", component: { template: "<div />" } },
      { path: "/onboarding/:applicationId", name: "ops-onboarding-detail", component: { template: "<div />" } },
      { path: "/merchants", name: "merchant-list", component: { template: "<div />" } },
      { path: "/merchants/:merchantId", name: "merchant-detail", component: { template: "<div />" } },
      { path: "/tickets", name: "ticket-queue", component: { template: "<div />" } },
      { path: "/tickets/:ticketId", name: "ticket-detail", component: { template: "<div />" } },
    ]
  });
  await router.push("/home");
  await router.isReady();
  const wrapper = mount(OpsHome, { global: { plugins: [pinia, router] } });
  await flushPromises();
  return { wrapper, router };
}

describe("OpsHome", () => {
  beforeEach(() => {
    mockedFetchOpsHomeSurface.mockReset();
    mockedFetchOpsHomeSurface.mockResolvedValue({
      summaryCards: {
        onboardingCount: 3,
        supplementPendingCount: 1,
        slaWarningCount: 2,
        expiryCount: 2
      },
      todoList: {
        totalCount: 2,
        items: [
          {
            title: "Atlas Digital · Supplement requested",
            sourceModule: "onboarding",
            priority: "P0",
            viewAction: "/onboarding/APP-1001",
            processAction: "/onboarding/APP-1001",
            context: "Missing documents"
          },
          {
            title: "Lumen Pay · Inactive merchant",
            sourceModule: "merchant",
            priority: "P1",
            viewAction: "/merchants/M-2002",
            processAction: "/merchants/M-2002",
            context: "Merchant status inactive"
          }
        ]
      },
      quickActions: {
        modules: [
          { moduleId: "merchant_onboarding", label: "Merchant Onboarding", target: "/onboarding" },
          { moduleId: "merchant_management", label: "Merchant Management", target: "/merchants" }
        ]
      },
      dataSourceStatus: [
        { name: "merchant_onboarding", label: "Merchant Onboarding", state: "ok" },
        { name: "onboarding_ticket_context", label: "Onboarding Ticket Context", state: "degraded" },
        { name: "collaboration_tickets", label: "Non-onboarding Collaboration Tickets", state: "deferred" },
        { name: "business_analytics", label: "Business Analytics", state: "deferred" },
        { name: "service_quality", label: "Service Quality", state: "deferred" }
      ]
    });
  });

  it("renders merchant lifecycle summary and does not render full analytics workspaces", async () => {
    const { wrapper, router } = await mountPage();

    expect(wrapper.get('[data-testid="ops-home-page"]').text()).toContain("Merchant Lifecycle");
    expect(wrapper.find(".sidebar").exists()).toBe(true);
    expect(wrapper.text()).toContain("Onboarding Ticket Context");
    expect(wrapper.text()).toContain("Onboarding pending");
    expect(wrapper.text()).toContain("Supplement follow-up");
    expect(wrapper.text()).toContain("SLA warnings");
    expect(wrapper.text()).toContain("Inactive merchants");
    expect(wrapper.text()).toContain("Atlas Digital · Supplement requested");
    expect(wrapper.text()).toContain("Merchant Onboarding · ok");
    expect(wrapper.text()).toContain("Non-onboarding Collaboration Tickets · deferred");
    expect(wrapper.text()).toContain("Business Analytics · deferred");
    expect(wrapper.text()).toContain("Service Quality · deferred");

    await wrapper.get(".todo-item .btn-primary").trigger("click");
    await flushPromises();
    expect(router.currentRoute.value.fullPath).toBe("/onboarding/APP-1001");
  });

  it("routes merchant todos to merchant management", async () => {
    const { wrapper, router } = await mountPage();
    const todoButtons = wrapper.findAll(".todo-item .btn-primary");

    await todoButtons[1].trigger("click");
    await flushPromises();

    expect(router.currentRoute.value.fullPath).toBe("/merchants/M-2002");
  });

  it("renders quick actions when todo list is empty", async () => {
    mockedFetchOpsHomeSurface.mockResolvedValueOnce({
      summaryCards: {
        onboardingCount: 0,
        supplementPendingCount: 0,
        slaWarningCount: 0,
        expiryCount: 0
      },
      todoList: { totalCount: 0, items: [] },
      quickActions: {
        modules: [
          { moduleId: "merchant_onboarding", label: "Merchant Onboarding", target: "/onboarding" },
          { moduleId: "merchant_management", label: "Merchant Management", target: "/merchants" }
        ]
      },
      dataSourceStatus: [
        { name: "merchant_onboarding", label: "Merchant Onboarding", state: "ok" }
      ]
    });

    const { wrapper } = await mountPage();

    expect(wrapper.find(".summary-strip").exists()).toBe(false);
    expect(wrapper.text()).toContain("Current merchant lifecycle queue is clear.");
    expect(wrapper.text()).toContain("Merchant Onboarding");
    expect(wrapper.text()).toContain("Merchant Management");
    expect(wrapper.text()).not.toContain("Non-onboarding Collaboration Tickets");
    expect(wrapper.text()).not.toContain("Business Analytics");
    expect(wrapper.text()).not.toContain("Service Quality");
  });
});
