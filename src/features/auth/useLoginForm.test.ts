import { createPinia, setActivePinia } from "pinia";
import { mount } from "@vue/test-utils";
import { createMemoryHistory, createRouter } from "vue-router";
import { defineComponent, h } from "vue";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useLoginForm } from "@/features/auth/useLoginForm";
import { useAuthBootstrapStore } from "@/stores/authBootstrap";
import { useSessionStore } from "@/stores/session";
import { useUiStore } from "@/stores/ui";
import { passwordFallbackLogin } from "@/api/auth";

vi.mock("@/api/auth", () => ({
  passwordFallbackLogin: vi.fn()
}));

const mockedPasswordFallback = vi.mocked(passwordFallbackLogin);

function flushPromises(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 0));
}

async function mountSubject() {
  const pinia = createPinia();
  setActivePinia(pinia);

  let api: ReturnType<typeof useLoginForm> | null = null;
  const Harness = defineComponent({
    setup() {
      api = useLoginForm();
      return () => h("div");
    }
  });
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/login", name: "login", component: Harness },
      { path: "/auth/strong-auth/gate", name: "strong-auth-gate", component: { render: () => h("div") } },
      { path: "/home", name: "home", component: { render: () => h("div") } }
    ]
  });
  await router.push("/login");
  await router.isReady();
  mount(Harness, {
    global: {
      plugins: [pinia, router]
    }
  });
  return {
    api: api!,
    router,
    authBootstrapStore: useAuthBootstrapStore(),
    sessionStore: useSessionStore(),
    uiStore: useUiStore()
  };
}

describe("useLoginForm", () => {
  beforeEach(() => {
    mockedPasswordFallback.mockReset();
  });

  it("saves strongAuth state and routes to gate on setup-required response", async () => {
    mockedPasswordFallback.mockResolvedValue({
      clearanceToken: "tok-abc",
      clearanceState: "strong_auth_setup_required",
      identifiedAccountSummary: {
        email: "ops@cregis.com",
        displayNameOrEmail: "Ops User",
      },
      primaryFactorMode: "passkey_preferred",
      fallbackFactorMode: "password_then_totp_or_recovery",
      setupPlan: {
        recommendedFirstStep: "totp",
        totpRequiredBeforeClear: true,
        recoveryCodesIssuedAfterTotpEnable: true,
      },
    });
    const { api, router, authBootstrapStore, uiStore } = await mountSubject();

    api.form.email = "ops@cregis.com";
    api.form.password = "Password123";
    await api.submit();
    await flushPromises();

    expect(authBootstrapStore.strongAuth?.clearanceToken).toBe("tok-abc");
    expect(authBootstrapStore.strongAuth?.clearanceState).toBe("strong_auth_setup_required");
    expect(authBootstrapStore.strongAuth?.displayNameOrEmail).toBe("Ops User");
    expect(authBootstrapStore.strongAuth?.setupPlan?.recommendedFirstStep).toBe("totp");
    expect(router.currentRoute.value.name).toBe("strong-auth-gate");
    expect(uiStore.toast?.title).toBe("Security verification required");
  });

  it("saves strongAuth state and routes to gate on challenge-required response", async () => {
    mockedPasswordFallback.mockResolvedValue({
      clearanceToken: "tok-challenge",
      clearanceState: "strong_auth_challenge_required",
      identifiedAccountSummary: {
        email: "ops@cregis.com",
        displayNameOrEmail: "Ops User",
      },
      primaryFactorMode: "passkey_preferred",
      fallbackFactorMode: "password_then_totp_or_recovery",
      challengePlan: {
        primaryChallenge: "totp",
        recoveryAllowed: true,
      },
    });
    const { api, router, authBootstrapStore } = await mountSubject();

    api.form.email = "ops@cregis.com";
    api.form.password = "Password123";
    await api.submit();
    await flushPromises();

    expect(authBootstrapStore.strongAuth?.clearanceToken).toBe("tok-challenge");
    expect(authBootstrapStore.strongAuth?.clearanceState).toBe("strong_auth_challenge_required");
    expect(authBootstrapStore.strongAuth?.challengePlan?.primaryChallenge).toBe("totp");
    expect(router.currentRoute.value.name).toBe("strong-auth-gate");
  });

  it("surfaces sign-in errors for the login page", async () => {
    mockedPasswordFallback.mockRejectedValue(new Error("Bad credentials"));
    const { api, uiStore } = await mountSubject();

    api.form.email = "ops@cregis.com";
    api.form.password = "wrong";
    await api.submit();

    expect(api.error.value).toBe("Bad credentials");
    expect(uiStore.toast?.title).toBe("Sign-in failed");
  });
});
