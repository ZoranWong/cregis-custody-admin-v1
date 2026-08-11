import { nextTick } from "vue";
import { createPinia, setActivePinia } from "pinia";
import { mount } from "@vue/test-utils";
import { createMemoryHistory, createRouter } from "vue-router";
import { defineComponent, h } from "vue";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/api/request";
import { useStrongAuthGate } from "@/features/strongauth/useStrongAuthGate";
import { useAuthBootstrapStore } from "@/stores/authBootstrap";
import { useSessionStore } from "@/stores/session";
import { useUiStore } from "@/stores/ui";
import * as authApi from "@/api/auth";

vi.mock("@/api/auth", () => ({
  fetchTotpBootstrap: vi.fn(),
  completeTotpSetup: vi.fn(),
  verifyTotpChallenge: vi.fn(),
  verifyRecoveryCode: vi.fn(),
}));

const mockedCompleteTotpSetup = vi.mocked(authApi.completeTotpSetup);
const mockedVerifyTotpChallenge = vi.mocked(authApi.verifyTotpChallenge);
const mockedVerifyRecoveryCode = vi.mocked(authApi.verifyRecoveryCode);

function flushPromises(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 0));
}

function seedStrongAuth(partial: Record<string, unknown> = {}) {
  return {
    clearanceToken: "tok-abc",
    clearanceState: "strong_auth_setup_required" as const,
    displayNameOrEmail: "Ops User",
    identifiedEmail: "ops@cregis.com",
    primaryFactorMode: "passkey_preferred" as const,
    fallbackFactorMode: "password_then_totp_or_recovery" as const,
    ...partial,
  };
}

async function mountSubject(
  strongAuthState?: Record<string, unknown>
) {
  const pinia = createPinia();
  setActivePinia(pinia);

  let api: ReturnType<typeof useStrongAuthGate> | null = null;
  const Harness = defineComponent({
    setup() {
      api = useStrongAuthGate();
      return () => h("div");
    }
  });
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/auth/strong-auth/gate", name: "strong-auth-gate", component: Harness },
      { path: "/login", name: "login", component: { render: () => h("div") } },
      { path: "/home", name: "home", component: { render: () => h("div") } }
    ]
  });
  await router.push("/auth/strong-auth/gate");
  await router.isReady();

  if (strongAuthState) {
    const authBootstrapStore = useAuthBootstrapStore();
    authBootstrapStore.setStrongAuth(strongAuthState as any);
  }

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

describe("useStrongAuthGate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("detects setup mode when clearanceState is strong_auth_setup_required", async () => {
    const { api } = await mountSubject(seedStrongAuth({
      clearanceState: "strong_auth_setup_required",
    }));
    await nextTick();

    expect(api.isSetupMode.value).toBe(true);
    expect(api.displayName.value).toBe("Ops User");
    expect(api.email.value).toBe("ops@cregis.com");
  });

  it("detects challenge mode when clearanceState is strong_auth_challenge_required", async () => {
    const { api } = await mountSubject(seedStrongAuth({
      clearanceState: "strong_auth_challenge_required",
    }));

    expect(api.isSetupMode.value).toBe(false);
    expect(api.isChallengeMode.value).toBe(true);
  });

  it("computes avatar initials from two-part display name", async () => {
    const { api } = await mountSubject(seedStrongAuth({
      displayNameOrEmail: "Ops User",
      identifiedEmail: "ops@cregis.com",
    }));

    expect(api.avatarInitials.value).toBe("OU");
  });

  it("computes avatar initials from email when display name is empty", async () => {
    const { api } = await mountSubject(seedStrongAuth({
      displayNameOrEmail: "",
      identifiedEmail: "ops@cregis.com",
    }));

    expect(api.avatarInitials.value).toBe("OC");
  });

  it("switches to recovery mode", async () => {
    const { api } = await mountSubject(seedStrongAuth({
      clearanceState: "strong_auth_challenge_required",
    }));

    expect(api.isRecoveryMode.value).toBe(false);
    api.switchToRecovery();
    expect(api.isRecoveryMode.value).toBe(true);
  });

  it("restarts sign-in by clearing strongAuth and navigating to login", async () => {
    const { api, router, authBootstrapStore } = await mountSubject(seedStrongAuth({
      clearanceState: "strong_auth_challenge_required",
    }));

    expect(authBootstrapStore.hasStrongAuth).toBe(true);
    await api.restartSignIn();
    await flushPromises();

    expect(authBootstrapStore.hasStrongAuth).toBe(false);
    expect(router.currentRoute.value.name).toBe("login");
  });

  it("acknowledges recovery code saving", async () => {
    const { api, authBootstrapStore } = await mountSubject(seedStrongAuth({
      clearanceState: "strong_auth_setup_required",
      recoveryCodes: ["CODE-1", "CODE-2"],
    }));

    expect(authBootstrapStore.strongAuth?.recoveryAcknowledged).toBeFalsy();
    api.acknowledgeRecovery(true);
    expect(authBootstrapStore.strongAuth?.recoveryAcknowledged).toBe(true);
  });

  it("continues to home after recovery acknowledgement when session is staged", async () => {
    const { api, router, sessionStore, authBootstrapStore } = await mountSubject(seedStrongAuth({
      recoveryCodes: ["CODE-1"],
      recoveryAcknowledged: true,
      issuedSession: {
        token: "token-1",
        refreshToken: "refresh-1",
        tokenTimeout: 3600,
        refreshTokenTimeout: 7200,
        user: {
          id: 1,
          username: "ops",
          email: "ops@cregis.com",
          roles: ["OPERATIONS"],
        },
        mfa: {
          totp: true,
          passkey: false,
          verified: true,
        },
      },
    }));

    await api.continueToChallenge();
    await flushPromises();

    expect(sessionStore.session?.token).toBe("token-1");
    expect(authBootstrapStore.hasStrongAuth).toBe(false);
    expect(router.currentRoute.value.name).toBe("home");
  });

  it("maps recovery rate limiting to too_many_attempts and preserves the lock message", async () => {
    mockedVerifyRecoveryCode.mockRejectedValue(new ApiError(
      "Too many attempts. Wait briefly before trying again.",
      429,
      undefined,
      {
        semantic_code: "rate_limited",
        message: "Too many attempts. Wait briefly before trying again.",
      },
    ));
    const { api, authBootstrapStore, uiStore } = await mountSubject(seedStrongAuth({
      clearanceState: "strong_auth_challenge_required",
      recoveryModeState: "recovery_substep",
    }));

    api.code.value = "RECOVERY-1";
    await api.submitRecoveryCode();
    await flushPromises();

    expect(authBootstrapStore.strongAuth?.totpChallengeState).toBe("too_many_attempts");
    expect(authBootstrapStore.strongAuth?.inlineErrorMessage).toBe("Too many attempts. Wait briefly before trying again.");
    expect(uiStore.toast?.title).toBe("Verification failed");
  });

  it("does not submit TOTP or recovery verification while locked", async () => {
    const { api } = await mountSubject(seedStrongAuth({
      clearanceState: "strong_auth_challenge_required",
      totpChallengeState: "too_many_attempts",
      inlineErrorMessage: "Too many attempts. Wait briefly before trying again.",
    }));

    api.code.value = "123456";
    await api.submitTotpChallenge();
    expect(mockedVerifyTotpChallenge).not.toHaveBeenCalled();

    api.switchToRecovery();
    api.code.value = "RECOVERY-1";
    await api.submitRecoveryCode();
    expect(mockedVerifyRecoveryCode).not.toHaveBeenCalled();
  });

  it("does not submit TOTP setup while locked", async () => {
    const { api } = await mountSubject(seedStrongAuth({
      clearanceState: "strong_auth_setup_required",
      totpChallengeState: "too_many_attempts",
      totpSetupId: "setup-1",
      qrCodeBase64: "data:image/png;base64,abc",
      secretKeyMasked: "MASKED",
      accountName: "ops@cregis.com",
      inlineErrorMessage: "Too many attempts. Wait briefly before trying again.",
    }));

    api.code.value = "123456";
    await api.submitTotpSetup();

    expect(mockedCompleteTotpSetup).not.toHaveBeenCalled();
  });
});
