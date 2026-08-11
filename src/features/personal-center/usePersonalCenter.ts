import { computed, onMounted, ref } from "vue";
import { ApiError } from "@/api/request";
import {
  bootstrapPersonalCenterTotp,
  changePersonalCenterPassword,
  completePasskeyRegistration,
  completePersonalCenterTotp,
  fetchPasskeyRegistrationOptions,
  fetchPersonalCenterSessions,
  fetchPersonalCenterSummary,
  refreshRecoveryCodes,
  revokeAllOtherSecuritySessions,
  revokeSecuritySession,
} from "@/api/security";
import type {
  PersonalCenterPendingAction,
  PersonalCenterSessionSummary,
  PersonalCenterSummary,
  PersonalCenterTotpSetupMaterial,
  PersonalCenterTotpSetupResult,
  RecoveryCodesDeliveryBundle,
} from "@/types/models";
import { useSessionStore } from "@/stores/session";
import { useUiStore } from "@/stores/ui";
import { useSessionRegate } from "@/features/auth/useSessionRegate";
import { runPasskeyRegistration } from "@/utils/webauthn";

const PERSONAL_CENTER_PENDING_ACTION_KEY = "PERSONAL_CENTER_PENDING_ACTION";

export function usePersonalCenter() {
  const sessionStore = useSessionStore();
  const uiStore = useUiStore();
  const { beginSessionRegate, busy: regateBusy } = useSessionRegate();

  const loading = ref(false);
  const refreshingRecoveryCodes = ref(false);
  const registeringPasskey = ref(false);
  const refreshingSessions = ref(false);
  const revokingSessionId = ref("");
  const summary = ref<PersonalCenterSummary | null>(null);
  const recoveryBundle = ref<RecoveryCodesDeliveryBundle | null>(null);
  const totpSetup = ref<PersonalCenterTotpSetupMaterial | null>(null);
  const loadError = ref("");
  const passwordChangeSummary = ref("");
  const activeDialog = ref<"passkey" | "totp" | "recovery" | "password" | "revoke-single" | "revoke-all" | null>(null);
  const revokeTargetSessionId = ref("");
  const pendingAction = ref<PersonalCenterPendingAction | null>(readPendingAction());
  const passkeySupported = typeof window !== "undefined" && !!window.PublicKeyCredential && !!navigator.credentials;

  const currentSession = computed(() => summary.value?.currentSessionSummary ?? null);
  const otherSessions = computed(() => summary.value?.otherSessionSummaries ?? []);
  const sessionRiskStatus = computed(() => summary.value?.sessionRiskStatus ?? null);

  async function load(force = false): Promise<void> {
    if (loading.value && !force) {
      return;
    }
    loading.value = true;
    loadError.value = "";
    try {
      summary.value = await fetchPersonalCenterSummary();
    } catch (caught) {
      loadError.value = readMessage(caught, "Unable to load Personal Center.");
      uiStore.showToast("error", "Unable to load Personal Center", loadError.value);
    } finally {
      loading.value = false;
    }
  }

  async function refreshSessions(): Promise<void> {
    if (!summary.value || refreshingSessions.value) {
      return;
    }
    refreshingSessions.value = true;
    try {
      const sessions = await fetchPersonalCenterSessions();
      summary.value = {
        ...summary.value,
        currentSessionSummary: sessions.currentSessionSummary,
        otherSessionSummaries: sessions.otherSessionSummaries,
        sessionRiskStatus: sessions.sessionRiskStatus,
      };
    } catch (caught) {
      uiStore.showToast("error", "Unable to refresh sessions", readMessage(caught, "Unable to refresh active sessions."));
    } finally {
      refreshingSessions.value = false;
    }
  }

  function openPasskeyDialog(): void {
    activeDialog.value = "passkey";
  }

  async function managePasskey(): Promise<void> {
    const email = summary.value?.accountSummary.email || sessionStore.session?.user.email || "";
    if (!email) {
      uiStore.showToast("error", "Passkey unavailable", "A work email is required before passkey registration can start.");
      return;
    }
    if (!passkeySupported) {
      uiStore.showToast("error", "Passkey unsupported", "This browser does not support passkey registration.");
      return;
    }
    if (registeringPasskey.value) {
      return;
    }
    registeringPasskey.value = true;
    try {
      const options = await fetchPasskeyRegistrationOptions();
      const credential = await runPasskeyRegistration(options.creationOptions, email);
      const passkeyStatus = await completePasskeyRegistration(options.passkeyRegistrationAttemptId, credential);
      if (summary.value) {
        summary.value = {
          ...summary.value,
          passkeyStatus,
        };
      }
      activeDialog.value = null;
      uiStore.showToast("success", "Passkey updated", passkeyStatus.summaryLabel || "This account can now use passkey as the preferred credential.");
    } catch (caught) {
      if (await maybeStartRegate(caught, { kind: "manage_passkey" })) {
        return;
      }
      uiStore.showToast("error", "Passkey registration failed", readMessage(caught, "Unable to register a passkey."));
    } finally {
      registeringPasskey.value = false;
    }
  }

  function openRecoveryDialog(): void {
    activeDialog.value = "recovery";
  }

  async function manageRecoveryCodes(): Promise<void> {
    activeDialog.value = "recovery";
    if (refreshingRecoveryCodes.value) {
      return;
    }
    refreshingRecoveryCodes.value = true;
    try {
      const result = await refreshRecoveryCodes();
      recoveryBundle.value = result.recoveryCodesDeliveryBundle;
      if (summary.value) {
        summary.value = {
          ...summary.value,
          fallbackSecurityStatus: {
            ...summary.value.fallbackSecurityStatus,
            recoveryCodesState: result.recoveryCodesState,
            summaryLabel: "TOTP and recovery codes are available",
          },
        };
      }
      uiStore.showToast("success", "Recovery codes refreshed", "Store the new recovery codes securely. Previous codes should be treated as replaced.");
    } catch (caught) {
      if (await maybeStartRegate(caught, { kind: "refresh_recovery_codes" })) {
        return;
      }
      uiStore.showToast("error", "Recovery refresh failed", readMessage(caught, "Unable to refresh recovery codes."));
    } finally {
      refreshingRecoveryCodes.value = false;
    }
  }

  function openRevokeSessionDialog(sessionId: string): void {
    revokeTargetSessionId.value = sessionId;
    activeDialog.value = "revoke-single";
  }

  async function revokeSession(session: PersonalCenterSessionSummary): Promise<boolean> {
    if (!summary.value || !session.sessionId || revokingSessionId.value) {
      return false;
    }
    revokingSessionId.value = session.sessionId;
    try {
      const result = await revokeSecuritySession(session.sessionId);
      summary.value = {
        ...summary.value,
        otherSessionSummaries: summary.value.otherSessionSummaries.filter((item) => item.sessionId !== result.revokedSessionId),
        sessionRiskStatus: result.sessionRiskStatus,
      };
      activeDialog.value = null;
      revokeTargetSessionId.value = "";
      uiStore.showToast("success", "Session revoked", "The selected active session was revoked.");
      return true;
    } catch (caught) {
      if (await maybeStartRegate(caught, { kind: "revoke_session", sessionId: session.sessionId })) {
        return false;
      }
      uiStore.showToast("error", "Session revoke failed", readMessage(caught, "Unable to revoke the selected session."));
      return false;
    } finally {
      revokingSessionId.value = "";
    }
  }

  async function confirmRevokeSession(): Promise<boolean> {
    const session = summary.value?.otherSessionSummaries.find((item) => item.sessionId === revokeTargetSessionId.value);
    if (!session) {
      uiStore.showToast("error", "Session unavailable", "The selected session is no longer available.");
      revokeTargetSessionId.value = "";
      activeDialog.value = null;
      return false;
    }
    return revokeSession(session);
  }

  function openPasswordDialog(): void {
    activeDialog.value = "password";
  }

  function openRevokeAllDialog(): void {
    activeDialog.value = "revoke-all";
  }

  async function bootstrapTotpDialog(): Promise<void> {
    activeDialog.value = "totp";
    try {
      totpSetup.value = await bootstrapPersonalCenterTotp();
    } catch (caught) {
      if (await maybeStartRegate(caught, { kind: "manage_totp" })) {
        return;
      }
      uiStore.showToast("error", "TOTP setup unavailable", readMessage(caught, "Unable to prepare TOTP setup."));
    }
  }

  async function completeTotpDialog(code: string): Promise<PersonalCenterTotpSetupResult | null> {
    if (!totpSetup.value?.totpSetupId) {
      return null;
    }
    try {
      const result = await completePersonalCenterTotp(totpSetup.value.totpSetupId, code);
      recoveryBundle.value = result.recoveryCodesDeliveryBundle;
      if (summary.value) {
        summary.value = {
          ...summary.value,
          fallbackSecurityStatus: {
            ...summary.value.fallbackSecurityStatus,
            totpState: result.totpState,
            recoveryCodesState: result.recoveryCodesState,
            summaryLabel: "TOTP and recovery codes are available",
          },
        };
      }
      activeDialog.value = "recovery";
      uiStore.showToast("success", "TOTP updated", "Save the new recovery codes before leaving this drawer.");
      return result;
    } catch (caught) {
      if (await maybeStartRegate(caught, { kind: "manage_totp" })) {
        return null;
      }
      uiStore.showToast("error", "TOTP verification failed", readMessage(caught, "Unable to verify the TOTP code."));
      return null;
    }
  }

  async function submitPasswordChange(currentPassword: string, nextPassword: string): Promise<boolean> {
    activeDialog.value = "password";
    try {
      const result = await changePersonalCenterPassword(currentPassword, nextPassword);
      passwordChangeSummary.value = result.summaryLabel;
      if (summary.value) {
        summary.value = {
          ...summary.value,
          fallbackSecurityStatus: {
            ...summary.value.fallbackSecurityStatus,
            passwordFallbackState: result.passwordFallbackState,
            summaryLabel: "TOTP, recovery codes, and password fallback are available",
          },
        };
      }
      activeDialog.value = null;
      uiStore.showToast("success", "Password updated", result.summaryLabel);
      return true;
    } catch (caught) {
      if (await maybeStartRegate(caught, { kind: "change_password" })) {
        return false;
      }
      uiStore.showToast("error", "Password change failed", readMessage(caught, "Unable to change the current password."));
      return false;
    }
  }

  async function revokeAllOthers(): Promise<boolean> {
    activeDialog.value = "revoke-all";
    try {
      const result = await revokeAllOtherSecuritySessions();
      if (summary.value) {
        summary.value = {
          ...summary.value,
          otherSessionSummaries: [],
          sessionRiskStatus: result.sessionRiskStatus,
        };
      }
      activeDialog.value = null;
      uiStore.showToast("success", "Other sessions revoked", "All other active sessions were terminated.");
      return true;
    } catch (caught) {
      if (await maybeStartRegate(caught, { kind: "revoke_all_others" })) {
        return false;
      }
      uiStore.showToast("error", "Bulk revoke failed", readMessage(caught, "Unable to revoke all other active sessions."));
      return false;
    }
  }

  function clearDialogState(): void {
    const closingDialog = activeDialog.value;
    activeDialog.value = null;
    totpSetup.value = null;
    revokeTargetSessionId.value = "";
    passwordChangeSummary.value = "";
    if (closingDialog === "recovery") {
      recoveryBundle.value = null;
    }
  }

  function restorePendingAction(): void {
    if (!pendingAction.value) {
      return;
    }
    const action = pendingAction.value;
    pendingAction.value = null;
    persistPendingAction(null);
    if (action.kind === "manage_passkey") {
      activeDialog.value = "passkey";
      return;
    }
    if (action.kind === "manage_totp") {
      void bootstrapTotpDialog();
      return;
    }
    if (action.kind === "refresh_recovery_codes") {
      activeDialog.value = "recovery";
      return;
    }
    if (action.kind === "change_password") {
      activeDialog.value = "password";
      return;
    }
    if (action.kind === "revoke_all_others") {
      activeDialog.value = "revoke-all";
      return;
    }
    if (action.kind === "revoke_session" && action.sessionId) {
      revokeTargetSessionId.value = action.sessionId;
      activeDialog.value = "revoke-single";
    }
  }

  async function maybeStartRegate(caught: unknown, action: PersonalCenterPendingAction): Promise<boolean> {
    if (!isFreshVerificationRequired(caught)) {
      return false;
    }
    pendingAction.value = action;
    persistPendingAction(action);
    uiStore.showToast("info", "Verification required", "Please re-authenticate to confirm this security action.");
    await beginSessionRegate({
      reasonCode: "security_step_up",
      returnTarget: "/personal-center",
    });
    return true;
  }

  onMounted(() => {
    void load();
    restorePendingAction();
  });

  return {
    loading,
    refreshingRecoveryCodes,
    registeringPasskey,
    refreshingSessions,
    revokingSessionId,
    regateBusy,
    summary,
    currentSession,
    otherSessions,
    sessionRiskStatus,
    recoveryBundle,
    totpSetup,
    loadError,
    passkeySupported,
    passwordChangeSummary,
    activeDialog,
    revokeTargetSessionId,
    pendingAction,
    load,
    refreshSessions,
    openPasskeyDialog,
    managePasskey,
    openRecoveryDialog,
    manageRecoveryCodes,
    openRevokeSessionDialog,
    revokeSession,
    confirmRevokeSession,
    bootstrapTotpDialog,
    completeTotpDialog,
    openPasswordDialog,
    submitPasswordChange,
    openRevokeAllDialog,
    revokeAllOthers,
    clearDialogState,
  };
}

function isFreshVerificationRequired(caught: unknown): boolean {
  return caught instanceof ApiError && readSemanticCode(caught.payload) === "fresh_verification_required";
}

function persistPendingAction(action: PersonalCenterPendingAction | null): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    if (!action) {
      window.sessionStorage.removeItem(PERSONAL_CENTER_PENDING_ACTION_KEY);
      return;
    }
    window.sessionStorage.setItem(PERSONAL_CENTER_PENDING_ACTION_KEY, JSON.stringify(action));
  } catch {
    // ignore storage errors
  }
}

function readPendingAction(): PersonalCenterPendingAction | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = window.sessionStorage.getItem(PERSONAL_CENTER_PENDING_ACTION_KEY);
    if (!raw) {
      return null;
    }
    const value = JSON.parse(raw) as PersonalCenterPendingAction;
    return value?.kind ? value : null;
  } catch {
    return null;
  }
}

function readSemanticCode(payload: unknown): string {
  if (!payload || typeof payload !== "object") {
    return "";
  }
  const value = (payload as Record<string, unknown>).semantic_code;
  return typeof value === "string" ? value : "";
}

function readMessage(caught: unknown, fallback: string): string {
  return caught instanceof Error && caught.message ? caught.message : fallback;
}
