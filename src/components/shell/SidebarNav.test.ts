import { createPinia, setActivePinia } from "pinia";
import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import SidebarNav from "@/components/shell/SidebarNav.vue";
import { useAuthBootstrapStore } from "@/stores/authBootstrap";

function buildRouter(initialPath = "/risk/strategy/rules") {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/home", name: "home", component: { template: "<div />" } },
      { path: "/merchants", name: "merchant-list", component: { template: "<div />" } },
      { path: "/onboarding", name: "ops-onboarding-list", component: { template: "<div />" } },
      { path: "/tickets", name: "ticket-queue", component: { template: "<div />" } },
      { path: "/gas-operations", name: "gas-operations", component: { template: "<div />" } },
      { path: "/merchant-notifications", name: "merchant-notifications", component: { template: "<div />" } },
      { path: "/business-analytics", name: "business-analytics", component: { template: "<div />" } },
      { path: "/service-quality", name: "service-quality", component: { template: "<div />" } },
      { path: "/risk", name: "risk-queue", component: { template: "<div />" } },
      { path: "/risk/outbox", name: "risk-outbox", component: { template: "<div />" } },
      { path: "/risk/strategy/rules", name: "risk-strategy-rules", component: { template: "<div />" } },
      { path: "/risk/strategy/effectiveness", name: "risk-strategy-effectiveness", component: { template: "<div />" } },
      { path: "/risk/strategy/reviews", name: "risk-strategy-reviews", component: { template: "<div />" } },
      { path: "/risk/strategy/appetite", name: "risk-strategy-appetite", component: { template: "<div />" } },
      { path: "/compliance", name: "compliance-queue", component: { template: "<div />" } },
      { path: "/compliance/outbox", name: "compliance-outbox", component: { template: "<div />" } },
      { path: "/compliance/travel-rule/workbench", name: "travel-rule-workbench", component: { template: "<div />" } },
      { path: "/compliance/travel-rule/exchange-status", name: "travel-rule-exchange-status", component: { template: "<div />" } },
      { path: "/compliance/travel-rule/configuration", name: "travel-rule-configuration", component: { template: "<div />" } },
      { path: "/audit/trail-query", name: "audit-trail-query", component: { template: "<div />" } },
      { path: "/audit/supervision-dashboard", name: "audit-supervision-dashboard", component: { template: "<div />" } },
      { path: "/audit/export", name: "audit-log-export", component: { template: "<div />" } },
      { path: "/audit/plan-management", name: "audit-plan-management", component: { template: "<div />" } },
      { path: "/audit/finding-remediation", name: "audit-finding-remediation", component: { template: "<div />" } },
      { path: "/audit/regulatory-report", name: "audit-regulatory-report", component: { template: "<div />" } },
      { path: "/system/employees", name: "employee-management", component: { template: "<div />" } },
      { path: "/system/monitor", name: "system-monitor", component: { template: "<div />" } },
    ],
  });
}

describe("SidebarNav", () => {
  beforeEach(() => {
    localStorage.clear();
    setActivePinia(createPinia());
  });

  it("matches the prototype Compliance navigation for authorized Compliance users", async () => {
    const authBootstrapStore = useAuthBootstrapStore();
    authBootstrapStore.setPostAuthRoute({
      routeTarget: "workbench_entry",
      authorizedEntryIds: ["compliance"],
      currentEntryId: "compliance",
      handoffReasonSummary: null,
    });
    const router = buildRouter("/compliance/travel-rule/workbench");
    await router.push("/compliance/travel-rule/workbench");
    await router.isReady();

    const wrapper = mount(SidebarNav, {
      global: {
        plugins: [router],
      },
    });

    const labels = wrapper.findAll(".nav-item").map((item) => item.text());
    expect(labels).toEqual(expect.arrayContaining([
      "Compliance Queue",
      "Outbox",
      "Travel Rule Workbench",
      "Exchange & Evidence",
      "Travel Rule Configuration",
    ]));
  });

  it("matches the prototype Risk navigation for authorized Risk users", async () => {
    const authBootstrapStore = useAuthBootstrapStore();
    authBootstrapStore.setPostAuthRoute({
      routeTarget: "workbench_entry",
      authorizedEntryIds: ["operations", "risk"],
      currentEntryId: "risk",
      handoffReasonSummary: null,
    });
    const router = buildRouter();
    await router.push("/risk/strategy/rules");
    await router.isReady();

    const wrapper = mount(SidebarNav, {
      global: {
        plugins: [router],
      },
    });

    const labels = wrapper.findAll(".nav-item").map((item) => item.text());
    expect(labels).toEqual(expect.arrayContaining([
      "Risk Queue",
      "Outbox",
      "Rule Governance",
      "Effectiveness Analysis",
      "Risk Profile & Appetite",
    ]));
    expect(labels).not.toEqual(expect.arrayContaining(["Rule Review"]));
    expect(wrapper.get('a[href="/risk/strategy/rules"]').classes()).toContain("active");
    expect(wrapper.get('a[href="/risk/strategy/rules"]').classes()).not.toContain("disabled");
  });

  it("keeps review tickets under the Rule Governance navigation state", async () => {
    const authBootstrapStore = useAuthBootstrapStore();
    authBootstrapStore.setPostAuthRoute({
      routeTarget: "workbench_entry",
      authorizedEntryIds: ["risk"],
      currentEntryId: "risk",
      handoffReasonSummary: null,
    });
    const router = buildRouter();
    await router.push("/risk/strategy/reviews");
    await router.isReady();

    const wrapper = mount(SidebarNav, {
      global: {
        plugins: [router],
      },
    });

    expect(wrapper.find('a[href="/risk/strategy/reviews"]').exists()).toBe(false);
    expect(wrapper.get('a[href="/risk/strategy/rules"]').text()).toContain("Rule Governance");
    expect(wrapper.get('a[href="/risk/strategy/rules"]').classes()).toContain("active");
  });

  it("shows only the risk module for a risk-only user", async () => {
    const authBootstrapStore = useAuthBootstrapStore();
    authBootstrapStore.setPostAuthRoute({
      routeTarget: "workbench_entry",
      authorizedEntryIds: ["risk"],
      currentEntryId: "risk",
      handoffReasonSummary: null,
    });
    const router = buildRouter();
    await router.push("/risk");
    await router.isReady();

    const wrapper = mount(SidebarNav, {
      global: {
        plugins: [router],
      },
    });

    const sectionLabels = wrapper.findAll(".nav-section-title").map((section) => section.text());
    const itemLabels = wrapper.findAll(".nav-item").map((item) => item.text());
    expect(sectionLabels).toEqual(["Risk"]);
    expect(itemLabels).toEqual(expect.arrayContaining(["Risk Queue", "Rule Governance"]));
    expect(itemLabels).not.toEqual(expect.arrayContaining(["Overview", "Compliance Queue", "Employee Management"]));
    expect(wrapper.find(".lock").exists()).toBe(false);
  });

  it("shows every prototype module section for an administrator", async () => {
    const authBootstrapStore = useAuthBootstrapStore();
    authBootstrapStore.setPostAuthRoute({
      routeTarget: "workbench_entry",
      authorizedEntryIds: ["operations", "risk", "compliance", "audit", "system_administration"],
      currentEntryId: "operations",
      handoffReasonSummary: null,
    });
    const router = buildRouter();
    await router.push("/home");
    await router.isReady();

    const wrapper = mount(SidebarNav, {
      global: {
        plugins: [router],
      },
    });

    expect(wrapper.findAll(".nav-section-title").map((section) => section.text())).toEqual([
      "Operations",
      "Risk",
      "Compliance",
      "Audit",
      "System Admin",
    ]);
  });

  it("shows System Monitor under System Admin and marks it active", async () => {
    const authBootstrapStore = useAuthBootstrapStore();
    authBootstrapStore.setPostAuthRoute({
      routeTarget: "workbench_entry",
      authorizedEntryIds: ["system_administration"],
      currentEntryId: "system_administration",
      handoffReasonSummary: null,
    });
    const router = buildRouter("/system/monitor");
    await router.push("/system/monitor");
    await router.isReady();

    const wrapper = mount(SidebarNav, {
      global: {
        plugins: [router],
      },
    });

    const labels = wrapper.findAll(".nav-item").map((item) => item.text());
    expect(labels).toEqual(expect.arrayContaining(["Employee Management", "System Monitor"]));
    expect(wrapper.get('a[href="/system/monitor"]').classes()).toContain("active");
  });

  it("keeps previously opened sections open until the user closes them", async () => {
    const authBootstrapStore = useAuthBootstrapStore();
    authBootstrapStore.setPostAuthRoute({
      routeTarget: "workbench_entry",
      authorizedEntryIds: ["operations", "risk", "compliance", "system_administration"],
      currentEntryId: "operations",
      handoffReasonSummary: null,
    });
    const router = buildRouter("/home");
    await router.push("/home");
    await router.isReady();

    const wrapper = mount(SidebarNav, {
      global: {
        plugins: [router],
      },
    });

    const sections = () => wrapper.findAll(".nav-section-title");
    expect(sections()[0].classes()).toContain("expanded");
    expect(sections()[1].classes()).not.toContain("expanded");

    await sections()[1].trigger("click");

    expect(sections()[0].classes()).toContain("expanded");
    expect(sections()[1].classes()).toContain("expanded");

    await sections()[0].trigger("click");

    expect(sections()[0].classes()).not.toContain("expanded");
    expect(sections()[1].classes()).toContain("expanded");
  });

  it("persists expanded sections across shell remounts", async () => {
    const authBootstrapStore = useAuthBootstrapStore();
    authBootstrapStore.setPostAuthRoute({
      routeTarget: "workbench_entry",
      authorizedEntryIds: ["operations", "risk", "compliance", "system_administration"],
      currentEntryId: "operations",
      handoffReasonSummary: null,
    });
    const router = buildRouter("/home");
    await router.push("/home");
    await router.isReady();

    const wrapper = mount(SidebarNav, {
      global: {
        plugins: [router],
      },
    });

    await wrapper.findAll(".nav-section-title")[1].trigger("click");
    wrapper.unmount();

    const remounted = mount(SidebarNav, {
      global: {
        plugins: [router],
      },
    });

    const sections = remounted.findAll(".nav-section-title");
    expect(sections[0].classes()).toContain("expanded");
    expect(sections[1].classes()).toContain("expanded");
  });
});
