import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import { beforeEach, describe, expect, it } from "vitest";
import ControlledHandoffPage from "@/features/auth/ControlledHandoffPage.vue";
import { useAuthBootstrapStore } from "@/stores/authBootstrap";
import { useSessionStore } from "@/stores/session";

async function mountPage() {
  const pinia = createPinia();
  setActivePinia(pinia);

  useSessionStore().setSession({
    token: "token-1",
    refreshToken: "refresh-1",
    tokenTimeout: 3600,
    refreshTokenTimeout: 7200,
    user: {
      id: 1,
      username: "No Access User",
      email: "no-access@cregis.com",
      roles: [],
    },
    mfa: {
      totp: true,
      passkey: false,
      verified: true,
    },
  });
  useAuthBootstrapStore().setPostAuthRoute({
    routeTarget: "controlled_handoff",
    authorizedEntryIds: [],
    currentEntryId: null,
    handoffReasonSummary: "No default entry has been assigned to this account.",
  });

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/auth/controlled-handoff", name: "controlled-handoff", component: ControlledHandoffPage },
      { path: "/home", name: "home", component: { template: "<div />" } },
      { path: "/merchants", name: "merchant-list", component: { template: "<div />" } },
      { path: "/onboarding", name: "ops-onboarding-list", component: { template: "<div />" } },
      { path: "/tickets", name: "ticket-queue", component: { template: "<div />" } },
      { path: "/system/employees", name: "employee-management", component: { template: "<div />" } },
      { path: "/personal-center", name: "personal-center", component: { template: "<div />" } },
      { path: "/login", name: "login", component: { template: "<div />" } },
    ],
  });
  await router.push("/auth/controlled-handoff");
  await router.isReady();

  return mount(ControlledHandoffPage, {
    global: {
      plugins: [pinia, router],
    },
  });
}

describe("ControlledHandoffPage", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it("renders the prototype handoff layout with personal center as the only primary action", async () => {
    const wrapper = await mountPage();

    expect(wrapper.find(".topbar").exists()).toBe(true);
    expect(wrapper.find(".sidebar").exists()).toBe(true);
    expect(wrapper.text()).toContain("Authenticated");
    expect(wrapper.text()).toContain("Successfully signed in");
    expect(wrapper.text()).toContain("No workspace available");
    expect(wrapper.text()).toContain("No default entry has been assigned to this account.");
    expect(wrapper.findAll(".btn-primary")).toHaveLength(1);
    expect(wrapper.get(".btn-primary").text()).toBe("Go to Personal Center →");
    expect(wrapper.text()).toContain("Sign out securely");
  });
});
