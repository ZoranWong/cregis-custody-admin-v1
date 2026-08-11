import { createPinia, setActivePinia } from "pinia";
import { mount } from "@vue/test-utils";
import { createMemoryHistory, createRouter } from "vue-router";
import { defineComponent, h } from "vue";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/api/request";
import { verifyTotp } from "@/api/auth";
import { useMfaChallenge } from "@/features/mfa/useMfaChallenge";
import { useAuthBootstrapStore } from "@/stores/authBootstrap";
import { useSessionStore } from "@/stores/session";
import { useUiStore } from "@/stores/ui";
import type { AuthenticatedSession, PendingMfaState } from "@/types/models";

vi.mock("@/api/auth", () => ({
  fetchPendingPasskeyOptions: vi.fn(),
  verifyPasskey: vi.fn(),
  verifyTotp: vi.fn()
}));

vi.mock("@/utils/webauthn", () => ({
  runPasskeyAuthentication: vi.fn()
}));

const mockedVerifyTotp = vi.mocked(verifyTotp);

function buildPending(partial: Partial<PendingMfaState> = {}): PendingMfaState {
  return {
    token: "pending-token",
    totp: true,
    passkey: false,
    email: "ops@cregis.com",
    setup: null,
    recoveryCode: "",
    recoveryAcknowledged: false,
    ...partial
  };
}

function buildSession(): AuthenticatedSession {
  return {
    token: "session-token",
    refreshToken: "refresh-token",
    tokenTimeout: 3600,
    refreshTokenTimeout: 7200,
    user: {
      id: 1,
      username: "ops",
      email: "ops@cregis.com",
      roles: ["OPERATIONS"]
    },
    mfa: {
      totp: true,
      passkey: false,
      verified: true
    }
  };
}

async function mountSubject(pending = buildPending()) {
  const pinia = createPinia();
  setActivePinia(pinia);
  const authBootstrapStore = useAuthBootstrapStore();
  authBootstrapStore.setPending(pending);

  let api: ReturnType<typeof useMfaChallenge> | null = null;
  const Harness = defineComponent({
    setup() {
      api = useMfaChallenge();
      return () => h("div");
    }
  });
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/login", name: "login", component: { render: () => h("div") } },
      { path: "/auth/mfa/challenge", name: "mfa-challenge", component: Harness },
      { path: "/home", name: "home", component: { render: () => h("div") } }
    ]
  });
  await router.push("/auth/mfa/challenge");
  await router.isReady();
  mount(Harness, {
    global: {
      plugins: [pinia, router]
    }
  });
  return {
    api: api!,
    router,
    authBootstrapStore,
    sessionStore: useSessionStore(),
    uiStore: useUiStore()
  };
}

describe("useMfaChallenge", () => {
  beforeEach(() => {
    mockedVerifyTotp.mockReset();
  });

  it("stores the authenticated session after a successful TOTP verification", async () => {
    mockedVerifyTotp.mockResolvedValue(buildSession());
    const { api, router, authBootstrapStore, sessionStore, uiStore } = await mountSubject();

    api.code.value = "123456";
    await api.submitTotp();

    expect(sessionStore.session?.token).toBe("session-token");
    expect(authBootstrapStore.pending).toBeNull();
    expect(router.currentRoute.value.name).toBe("home");
    expect(uiStore.toast?.title).toBe("Admin session ready");
  });

  it("sends the user back to login when the MFA verification token expires", async () => {
    mockedVerifyTotp.mockRejectedValue(new ApiError("TEMPORARY_TOKEN_EXPIRED", 400));
    const { api, router, authBootstrapStore, uiStore } = await mountSubject();

    api.code.value = "123456";
    await api.submitTotp();

    expect(authBootstrapStore.pending).toBeNull();
    expect(router.currentRoute.value.name).toBe("login");
    expect(uiStore.toast?.title).toBe("Security session expired");
  });
});
