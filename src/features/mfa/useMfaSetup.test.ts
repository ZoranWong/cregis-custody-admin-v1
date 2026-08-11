import { createPinia, setActivePinia } from "pinia";
import { mount } from "@vue/test-utils";
import { createMemoryHistory, createRouter } from "vue-router";
import { defineComponent, h } from "vue";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { enableTotp, fetchTotpSetup } from "@/api/auth";
import { ApiError } from "@/api/request";
import { useMfaSetup } from "@/features/mfa/useMfaSetup";
import { useAuthBootstrapStore } from "@/stores/authBootstrap";
import { useUiStore } from "@/stores/ui";
import type { PendingMfaState } from "@/types/models";

vi.mock("@/api/auth", () => ({
  enableTotp: vi.fn(),
  fetchTotpSetup: vi.fn()
}));

const mockedEnableTotp = vi.mocked(enableTotp);
const mockedFetchTotpSetup = vi.mocked(fetchTotpSetup);

function flushPromises(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 0));
}

function buildPending(partial: Partial<PendingMfaState> = {}): PendingMfaState {
  return {
    token: "pending-token",
    totp: false,
    passkey: false,
    email: "ops@cregis.com",
    setup: null,
    recoveryCode: "",
    recoveryAcknowledged: false,
    ...partial
  };
}

async function mountSubject(pending = buildPending()) {
  const pinia = createPinia();
  setActivePinia(pinia);
  const authBootstrapStore = useAuthBootstrapStore();
  authBootstrapStore.setPending(pending);

  let api: ReturnType<typeof useMfaSetup> | null = null;
  const Harness = defineComponent({
    setup() {
      api = useMfaSetup();
      return () => h("div");
    }
  });
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/login", name: "login", component: { render: () => h("div") } },
      { path: "/auth/mfa/setup", name: "mfa-setup", component: Harness },
      { path: "/auth/mfa/challenge", name: "mfa-challenge", component: { render: () => h("div") } }
    ]
  });
  await router.push("/auth/mfa/setup");
  await router.isReady();
  mount(Harness, {
    global: {
      plugins: [pinia, router]
    }
  });
  await flushPromises();
  return {
    api: api!,
    router,
    authBootstrapStore,
    uiStore: useUiStore()
  };
}

describe("useMfaSetup", () => {
  beforeEach(() => {
    mockedEnableTotp.mockReset();
    mockedFetchTotpSetup.mockReset();
  });

  it("loads the TOTP setup payload on mount", async () => {
    mockedFetchTotpSetup.mockResolvedValue({
      qrCodeBase64: "base64-qr",
      secretKey: "SECRET",
      accountName: "ops@cregis.com"
    });

    const { authBootstrapStore } = await mountSubject();

    expect(mockedFetchTotpSetup).toHaveBeenCalledWith("pending-token", "ops@cregis.com");
    expect(authBootstrapStore.pending?.setup?.secretKey).toBe("SECRET");
  });

  it("recovers to login when the temporary MFA token is expired", async () => {
    mockedFetchTotpSetup.mockRejectedValue(new ApiError("TEMPORARY_TOKEN_EXPIRED", 400));

    const { router, authBootstrapStore, uiStore } = await mountSubject();

    expect(authBootstrapStore.pending).toBeNull();
    expect(router.currentRoute.value.name).toBe("login");
    expect(uiStore.toast?.title).toBe("Security session expired");
  });

  it("moves into recovery-code state after successful activation", async () => {
    mockedFetchTotpSetup.mockResolvedValue({
      qrCodeBase64: "base64-qr",
      secretKey: "SECRET",
      accountName: "ops@cregis.com"
    });
    mockedEnableTotp.mockResolvedValue({
      recoveryCode: "RC-001"
    });

    const { api, authBootstrapStore, uiStore } = await mountSubject(buildPending({
      setup: {
        qrCodeBase64: "existing-qr",
        secretKey: "SECRET",
        accountName: "ops@cregis.com"
      }
    }));
    api.code.value = "123456";
    await api.submit();

    expect(authBootstrapStore.pending?.recoveryCode).toBe("RC-001");
    expect(authBootstrapStore.pending?.totp).toBe(true);
    expect(uiStore.toast?.title).toBe("TOTP enabled");
  });
});
