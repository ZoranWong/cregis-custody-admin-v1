import { computed, reactive, ref } from "vue";
import { mount } from "@vue/test-utils";
import { createMemoryHistory, createRouter } from "vue-router";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PersonalCenterPage from "@/pages/system/PersonalCenterPage.vue";
import * as personalCenterModule from "@/features/personal-center/usePersonalCenter";

vi.mock("@/features/personal-center/usePersonalCenter", () => ({
  usePersonalCenter: vi.fn(),
}));

const mockedUsePersonalCenter = vi.mocked(personalCenterModule.usePersonalCenter);

function buildComposableState() {
  const summary = ref({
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
  });
  const recoveryBundle = ref({
    deliveryMode: "display_once" as const,
    recoveryCodes: ["RC-1", "RC-2"],
    mustAcknowledgeSaved: true as const,
    bundleVersion: "v1",
  });
  const activeDialog = ref<"passkey" | "totp" | "recovery" | "password" | "revoke-single" | "revoke-all" | null>(null);

  return {
    loading: ref(false),
    refreshingRecoveryCodes: ref(false),
    registeringPasskey: ref(false),
    refreshingSessions: ref(false),
    revokingSessionId: ref(""),
    regateBusy: ref(false),
    summary,
    currentSession: computed(() => summary.value.currentSessionSummary),
    otherSessions: computed(() => summary.value.otherSessionSummaries),
    sessionRiskStatus: computed(() => summary.value.sessionRiskStatus),
    recoveryBundle,
    totpSetup: ref({
      totpSetupId: "totp-1",
      qrCodeBase64: "data:image/png;base64,abc",
      manualKey: "JBSWY3DPEHPK3PXP",
      accountName: "ops@cregis.com",
    }),
    loadError: ref(""),
    passkeySupported: true,
    passwordChangeSummary: ref(""),
    activeDialog,
    revokeTargetSessionId: ref("pcs_other"),
    pendingAction: ref(null),
    load: vi.fn(),
    refreshSessions: vi.fn(),
    openPasskeyDialog: vi.fn(() => {
      activeDialog.value = "passkey";
    }),
    openRecoveryDialog: vi.fn(() => {
      activeDialog.value = "recovery";
    }),
    openPasswordDialog: vi.fn(() => {
      activeDialog.value = "password";
    }),
    openRevokeAllDialog: vi.fn(() => {
      activeDialog.value = "revoke-all";
    }),
    openRevokeSessionDialog: vi.fn((sessionId: string) => {
      activeDialog.value = "revoke-single";
      return sessionId;
    }),
    managePasskey: vi.fn(),
    manageRecoveryCodes: vi.fn(),
    revokeSession: vi.fn(),
    confirmRevokeSession: vi.fn(),
    bootstrapTotpDialog: vi.fn(async () => {
      activeDialog.value = "totp";
    }),
    completeTotpDialog: vi.fn(),
    submitPasswordChange: vi.fn(),
    revokeAllOthers: vi.fn(),
    clearDialogState: vi.fn(() => {
      activeDialog.value = null;
    }),
  };
}

async function mountPage() {
  const pinia = createPinia();
  setActivePinia(pinia);
  mockedUsePersonalCenter.mockReturnValue(buildComposableState());

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/personal-center", name: "personal-center", component: PersonalCenterPage },
      { path: "/merchants", name: "merchant-list", component: { template: "<div />" } },
      { path: "/onboarding", name: "ops-onboarding-list", component: { template: "<div />" } },
      { path: "/tickets", name: "ticket-queue", component: { template: "<div />" } },
      { path: "/system/employees", name: "employee-management", component: { template: "<div />" } },
      { path: "/home", name: "home", component: { template: "<div />" } },
    ],
  });
  await router.push("/personal-center");
  await router.isReady();

  return mount(PersonalCenterPage, {
    global: {
      plugins: [pinia, router],
    },
  });
}

describe("PersonalCenterPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders personal center as the prototype drawer hierarchy", async () => {
    const wrapper = await mountPage();

    expect(wrapper.get('[data-testid="personal-center-page"]').text()).toContain("Personal Center");
    expect(wrapper.text()).toContain("Manage Passkey");
    expect(wrapper.text()).toContain("Backup Credentials");
    expect(wrapper.text()).toContain("Refresh Codes");
    expect(wrapper.text()).toContain("Passkey Active");
    expect(wrapper.text()).toContain("TOTP Enabled");
    expect(wrapper.text()).toContain("2 Sessions");
    expect(wrapper.text()).toContain("Change Password");
    expect(wrapper.text()).toContain("Active Sessions");
  });

  it("renders one-time recovery bundle after refresh result is available", async () => {
    const wrapper = await mountPage();

    await wrapper.get('[data-testid="personal-center-refresh-recovery"]').trigger("click");

    expect(wrapper.get('[data-testid="personal-center-recovery-bundle"]').text()).toContain("RC-1");
    expect(wrapper.text()).toContain("This bundle is displayed once.");
  });

  it("opens passkey dialog from primary action", async () => {
    const wrapper = await mountPage();

    await wrapper.get('[data-testid="personal-center-manage-passkey"]').trigger("click");

    expect(wrapper.text()).toContain("Manage Passkey");
    expect(wrapper.find('[data-testid="personal-center-passkey-confirm"]').exists()).toBe(true);
  });
});
