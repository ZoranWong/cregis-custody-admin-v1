import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import { defineComponent, h, ref } from "vue";
import { mount } from "@vue/test-utils";
import { ApiError } from "@/api/request";
import { usePersonalCenter } from "@/features/personal-center/usePersonalCenter";
import { useUiStore } from "@/stores/ui";
import { useSessionStore } from "@/stores/session";
import * as securityApi from "@/api/security";
import * as regateModule from "@/features/auth/useSessionRegate";

vi.mock("@/api/security", () => ({
  fetchPersonalCenterSummary: vi.fn(),
  fetchPersonalCenterSessions: vi.fn(),
  fetchPasskeyRegistrationOptions: vi.fn(),
  completePasskeyRegistration: vi.fn(),
  bootstrapPersonalCenterTotp: vi.fn(),
  completePersonalCenterTotp: vi.fn(),
  changePersonalCenterPassword: vi.fn(),
  refreshRecoveryCodes: vi.fn(),
  revokeAllOtherSecuritySessions: vi.fn(),
  revokeSecuritySession: vi.fn(),
}));

vi.mock("@/features/auth/useSessionRegate", () => ({
  useSessionRegate: vi.fn(),
}));

vi.mock("@/utils/webauthn", () => ({
  runPasskeyRegistration: vi.fn().mockResolvedValue({
    id: "cred-1",
    rawId: "raw-1",
    type: "public-key",
    response: {
      clientDataJSON: "client-1",
      attestationObject: "attestation-1",
    },
    deviceName: "Chrome",
  }),
}));

const mockedFetchSummary = vi.mocked(securityApi.fetchPersonalCenterSummary);
const mockedRefreshRecoveryCodes = vi.mocked(securityApi.refreshRecoveryCodes);
const mockedRevokeSecuritySession = vi.mocked(securityApi.revokeSecuritySession);
const mockedRevokeAllOtherSecuritySessions = vi.mocked(securityApi.revokeAllOtherSecuritySessions);
const mockedUseSessionRegate = vi.mocked(regateModule.useSessionRegate);

const SUMMARY_FIXTURE = {
  accountSummary: {
    displayName: "Ops User",
    email: "ops@cregis.com",
    roleLabel: "OPERATIONS",
  },
  passkeyStatus: {
    state: "active" as const,
    summaryLabel: "Ready on this account",
  },
  fallbackSecurityStatus: {
    totpState: "active" as const,
    recoveryCodesState: "available" as const,
    passwordFallbackState: "available" as const,
    summaryLabel: "TOTP and recovery codes are available",
  },
  sessionRiskStatus: {
    summaryLabel: "1 other active session(s)",
    tone: "warning" as const,
  },
  currentSessionSummary: {
    sessionId: "pcs_current",
    deviceLabel: "Chrome on macOS",
    lastActiveAt: "2026-04-24T08:00:00Z",
    locationHint: "Current network",
  },
  otherSessionSummaries: [
    {
      sessionId: "pcs_other",
      deviceLabel: "Safari on iPhone",
      lastActiveAt: "2026-04-24T07:00:00Z",
      locationHint: "Current network",
    },
  ],
  managePasskeyEntry: { destinationOrIntent: "manage_passkey" },
  manageRecoveryCodesEntry: { destinationOrIntent: "refresh_recovery_codes" },
  manageSessionsEntry: { destinationOrIntent: "manage_sessions" },
  manageTotpEntry: { destinationOrIntent: "manage_totp" },
  changePasswordEntry: { destinationOrIntent: "change_password_unavailable" },
  contactSupportEntry: { destinationOrChannel: "mailto:admin-access@cregis.local" },
};

async function mountHarness() {
  const pinia = createPinia();
  setActivePinia(pinia);
  useSessionStore().setSession({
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

  let api: ReturnType<typeof usePersonalCenter> | null = null;
  const Harness = defineComponent({
    setup() {
      api = usePersonalCenter();
      return () => h("div");
    },
  });

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/personal-center", name: "personal-center", component: { render: () => h("div") } },
      { path: "/auth/strong-auth/gate", name: "strong-auth-gate", component: { render: () => h("div") } },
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
    uiStore: useUiStore(),
  };
}

describe("usePersonalCenter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedUseSessionRegate.mockReturnValue({
      busy: ref(false),
      beginSessionRegate: vi.fn().mockResolvedValue(true),
    });
    mockedFetchSummary.mockResolvedValue(structuredClone(SUMMARY_FIXTURE));
  });

  it("loads summary on mount", async () => {
    const { api } = await mountHarness();

    expect(mockedFetchSummary).toHaveBeenCalled();
    expect(api.summary.value?.accountSummary.email).toBe("ops@cregis.com");
  });

  it("refreshes recovery codes and stores one-time bundle", async () => {
    mockedRefreshRecoveryCodes.mockResolvedValue({
      recoveryCodesDeliveryBundle: {
        deliveryMode: "display_once",
        recoveryCodes: ["RC-1", "RC-2"],
        mustAcknowledgeSaved: true,
        bundleVersion: "v1",
      },
      recoveryCodesState: "available",
    });

    const { api, uiStore } = await mountHarness();
    await api.manageRecoveryCodes();

    expect(api.recoveryBundle.value?.recoveryCodes).toEqual(["RC-1", "RC-2"]);
    expect(uiStore.toast?.title).toBe("Recovery codes refreshed");
  });

  it("starts session regate when recovery refresh requires fresh verification", async () => {
    const beginSessionRegate = vi.fn().mockResolvedValue(true);
    mockedUseSessionRegate.mockReturnValue({
      busy: ref(false),
      beginSessionRegate,
    });
    mockedRefreshRecoveryCodes.mockRejectedValue(new ApiError(
      "Fresh verification required",
      409,
      undefined,
      { semantic_code: "fresh_verification_required" },
    ));

    const { api } = await mountHarness();
    await api.manageRecoveryCodes();

    expect(beginSessionRegate).toHaveBeenCalledWith({
      reasonCode: "security_step_up",
      returnTarget: "/personal-center",
    });
  });

  it("starts session regate when session revoke requires fresh verification", async () => {
    const beginSessionRegate = vi.fn().mockResolvedValue(true);
    mockedUseSessionRegate.mockReturnValue({
      busy: ref(false),
      beginSessionRegate,
    });
    mockedRevokeSecuritySession.mockRejectedValue(new ApiError(
      "Fresh verification required",
      409,
      undefined,
      { semantic_code: "fresh_verification_required" },
    ));

    const { api } = await mountHarness();
    await api.revokeSession(SUMMARY_FIXTURE.otherSessionSummaries[0]);

    expect(beginSessionRegate).toHaveBeenCalledWith({
      reasonCode: "security_step_up",
      returnTarget: "/personal-center",
    });
  });

  it("removes revoked session from local summary", async () => {
    mockedRevokeSecuritySession.mockResolvedValue({
      revokedSessionId: "pcs_other",
      remainingOtherSessionCount: 0,
      sessionRiskStatus: {
        summaryLabel: "Only current session is active",
        tone: "neutral",
      },
    });

    const { api, uiStore } = await mountHarness();
    await api.revokeSession(SUMMARY_FIXTURE.otherSessionSummaries[0]);

    expect(api.otherSessions.value).toHaveLength(0);
    expect(api.sessionRiskStatus.value?.summaryLabel).toBe("Only current session is active");
    expect(uiStore.toast?.title).toBe("Session revoked");
  });

  it("restores revoke-all dialog after regate return", async () => {
    sessionStorage.setItem("PERSONAL_CENTER_PENDING_ACTION", JSON.stringify({ kind: "revoke_all_others" }));

    const { api } = await mountHarness();

    expect(api.activeDialog.value).toBe("revoke-all");
    expect(sessionStorage.getItem("PERSONAL_CENTER_PENDING_ACTION")).toBeNull();
  });

  it("revokes all other sessions and clears local list", async () => {
    mockedRevokeAllOtherSecuritySessions.mockResolvedValue({
      revokedSessionId: "__all_others__",
      remainingOtherSessionCount: 0,
      sessionRiskStatus: {
        summaryLabel: "Only current session is active",
        tone: "neutral",
      },
    });

    const { api, uiStore } = await mountHarness();
    const result = await api.revokeAllOthers();

    expect(result).toBe(true);
    expect(api.otherSessions.value).toHaveLength(0);
    expect(api.sessionRiskStatus.value?.summaryLabel).toBe("Only current session is active");
    expect(uiStore.toast?.title).toBe("Other sessions revoked");
  });
});
