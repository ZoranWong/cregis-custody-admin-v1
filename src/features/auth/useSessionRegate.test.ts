import { createPinia, setActivePinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import { defineComponent, h } from "vue";
import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/api/request";
import * as authApi from "@/api/auth";
import { useSessionRegate } from "@/features/auth/useSessionRegate";
import { useAuthBootstrapStore } from "@/stores/authBootstrap";
import { useSessionStore } from "@/stores/session";
import { useUiStore } from "@/stores/ui";

vi.mock("@/api/auth", () => ({
  startSessionRegate: vi.fn(),
}));

const mockedStartSessionRegate = vi.mocked(authApi.startSessionRegate);

function seedSession() {
  const sessionStore = useSessionStore();
  sessionStore.setSession({
    token: "token-1",
    refreshToken: "refresh-1",
    tokenTimeout: 3600,
    refreshTokenTimeout: 7200,
    user: {
      id: 1,
      username: "Ops User",
      email: "ops@cregis.com",
      roles: ["OPERATIONS"],
    },
    mfa: {
      totp: true,
      passkey: true,
      verified: true,
    },
  });
}

async function mountSubject() {
  const pinia = createPinia();
  setActivePinia(pinia);
  seedSession();

  let api: ReturnType<typeof useSessionRegate> | null = null;
  const Harness = defineComponent({
    setup() {
      api = useSessionRegate();
      return () => h("div");
    },
  });
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/personal-center", name: "personal-center", component: { render: () => h("div") } },
      { path: "/auth/strong-auth/gate", name: "strong-auth-gate", component: { render: () => h("div") } },
      { path: "/login", name: "login", component: { render: () => h("div") } },
    ],
  });
  await router.push("/personal-center");
  await router.isReady();

  mount(Harness, {
    global: {
      plugins: [pinia, router],
    },
  });

  return {
    api: api!,
    router,
    authBootstrapStore: useAuthBootstrapStore(),
    sessionStore: useSessionStore(),
    uiStore: useUiStore(),
  };
}

describe("useSessionRegate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("starts regate and routes to strong-auth gate", async () => {
    mockedStartSessionRegate.mockResolvedValue({
      clearanceToken: "clearance-1",
      verificationReason: {
        code: "high_risk_action",
        label: "High-risk action",
        message: "Verify this action before continuing.",
      },
      routeTarget: "strong_auth_gate",
      returnTargetState: "target_still_authorized",
    });

    const { api, router, authBootstrapStore } = await mountSubject();

    const started = await api.beginSessionRegate({
      reasonCode: "high_risk_action",
      returnTarget: "/personal-center",
    });

    expect(started).toBe(true);
    expect(authBootstrapStore.strongAuth?.clearanceToken).toBe("clearance-1");
    expect(authBootstrapStore.strongAuth?.verificationReason?.code).toBe("high_risk_action");
    expect(router.currentRoute.value.name).toBe("strong-auth-gate");
  });

  it("clears session and routes to login when regate start reports session_expired_or_missing", async () => {
    mockedStartSessionRegate.mockRejectedValue(new ApiError(
      "Session expired.",
      401,
      undefined,
      { semantic_code: "session_expired_or_missing" },
    ));

    const { api, router, sessionStore, authBootstrapStore, uiStore } = await mountSubject();

    const started = await api.beginSessionRegate({
      reasonCode: "security_step_up",
      returnTarget: "/personal-center",
    });

    expect(started).toBe(false);
    expect(sessionStore.session).toBeNull();
    expect(authBootstrapStore.strongAuth).toBeNull();
    expect(router.currentRoute.value.name).toBe("login");
    expect(uiStore.toast?.title).toBe("Session expired");
  });
});
