import { computed, ref } from "vue";
import { defineStore } from "pinia";
import type { PendingMfaSetup, PendingMfaState, PostAuthRoute, StrongAuthState } from "@/types/models";
import { MFA_STORAGE_KEY } from "@/stores/keys";

const STRONG_AUTH_STORAGE_KEY = "STRONG_AUTH_STATE";
const POST_AUTH_ROUTE_STORAGE_KEY = "POST_AUTH_ROUTE_STATE";

function loadPersistedPendingMfa(): PendingMfaState | null {
  try {
    const raw = localStorage.getItem(MFA_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as PendingMfaState) : null;
  } catch {
    return null;
  }
}

function loadPersistedStrongAuth(): StrongAuthState | null {
  try {
    const raw = localStorage.getItem(STRONG_AUTH_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StrongAuthState) : null;
  } catch {
    return null;
  }
}

function loadPersistedPostAuthRoute(): PostAuthRoute | null {
  try {
    const raw = localStorage.getItem(POST_AUTH_ROUTE_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as PostAuthRoute) : null;
  } catch {
    return null;
  }
}

export const useAuthBootstrapStore = defineStore("authBootstrap", () => {
  const pending = ref<PendingMfaState | null>(loadPersistedPendingMfa());
  const strongAuth = ref<StrongAuthState | null>(loadPersistedStrongAuth());
  const postAuthRoute = ref<PostAuthRoute | null>(loadPersistedPostAuthRoute());

  const hasPendingMfa = computed(() => !!pending.value?.token);
  const hasStrongAuth = computed(() => !!strongAuth.value?.clearanceToken);
  const pendingRouteName = computed(() => {
    if (!pending.value) {
      return "login";
    }
    if (!pending.value.totp) {
      return "mfa-setup";
    }
    return "mfa-challenge";
  });
  const strongAuthRouteTarget = computed(() => {
    return "/auth/strong-auth/gate";
  });

  function persistPending(value: PendingMfaState | null): void {
    pending.value = value;
    if (value) {
      localStorage.setItem(MFA_STORAGE_KEY, JSON.stringify(value));
      return;
    }
    localStorage.removeItem(MFA_STORAGE_KEY);
  }

  function persistStrongAuth(value: StrongAuthState | null): void {
    strongAuth.value = value;
    if (value) {
      localStorage.setItem(STRONG_AUTH_STORAGE_KEY, JSON.stringify(value));
      return;
    }
    localStorage.removeItem(STRONG_AUTH_STORAGE_KEY);
  }

  function persistPostAuthRoute(value: PostAuthRoute | null): void {
    postAuthRoute.value = value;
    if (value) {
      localStorage.setItem(POST_AUTH_ROUTE_STORAGE_KEY, JSON.stringify(value));
      return;
    }
    localStorage.removeItem(POST_AUTH_ROUTE_STORAGE_KEY);
  }

  function setPending(value: PendingMfaState): void {
    persistPending(value);
  }

  function clearPending(): void {
    persistPending(null);
  }

  function updateSetup(setup: PendingMfaSetup): void {
    if (!pending.value) {
      return;
    }
    persistPending({
      ...pending.value,
      setup
    });
  }

  function markRecoveryCode(recoveryCode: string): void {
    if (!pending.value) {
      return;
    }
    persistPending({
      ...pending.value,
      totp: true,
      recoveryCode,
      recoveryAcknowledged: false
    });
  }

  function acknowledgeRecovery(checked: boolean): void {
    if (!pending.value) {
      return;
    }
    persistPending({
      ...pending.value,
      recoveryAcknowledged: checked
    });
  }

  function rehydrate(): void {
    pending.value = loadPersistedPendingMfa();
    strongAuth.value = loadPersistedStrongAuth();
    postAuthRoute.value = loadPersistedPostAuthRoute();
    if (strongAuth.value && pending.value) {
      persistPending(null);
    }
  }

  // Strong auth state management
  function setStrongAuth(state: StrongAuthState): void {
    persistPending(null);
    persistStrongAuth(state);
  }

  function clearStrongAuth(): void {
    persistStrongAuth(null);
  }

  function setPostAuthRoute(route: PostAuthRoute | null | undefined): void {
    persistPostAuthRoute(route ?? null);
  }

  function clearPostAuthRoute(): void {
    persistPostAuthRoute(null);
  }

  function updateStrongAuthSetup(partial: Partial<StrongAuthState>): void {
    if (!strongAuth.value) {
      return;
    }
    persistStrongAuth({ ...strongAuth.value, ...partial });
  }

  function markStrongAuthRecoveryCodes(codes: string[]): void {
    if (!strongAuth.value) {
      return;
    }
    persistStrongAuth({
      ...strongAuth.value,
      recoveryCodes: codes,
      recoveryAcknowledged: false,
    });
  }

  function acknowledgeStrongAuthRecovery(checked: boolean): void {
    if (!strongAuth.value) {
      return;
    }
    persistStrongAuth({
      ...strongAuth.value,
      recoveryAcknowledged: checked,
    });
  }

  function setStrongAuthTotpChallengeState(state: StrongAuthState["totpChallengeState"]): void {
    if (!strongAuth.value) {
      return;
    }
    persistStrongAuth({ ...strongAuth.value, totpChallengeState: state });
  }

  function switchStrongAuthRecoveryMode(): void {
    if (!strongAuth.value) {
      return;
    }
    const next = strongAuth.value.recoveryModeState === "recovery_substep"
      ? "totp_primary"
      : "recovery_substep";
    persistStrongAuth({ ...strongAuth.value, recoveryModeState: next });
  }

  function setStrongAuthRecoveryMode(state: StrongAuthState["recoveryModeState"]): void {
    if (!strongAuth.value) {
      return;
    }
    persistStrongAuth({ ...strongAuth.value, recoveryModeState: state });
  }

  function setStrongAuthInlineError(message: string): void {
    if (!strongAuth.value) {
      return;
    }
    persistStrongAuth({ ...strongAuth.value, inlineErrorMessage: message });
  }

  return {
    pending,
    strongAuth,
    postAuthRoute,
    hasPendingMfa,
    hasStrongAuth,
    pendingRouteName,
    strongAuthRouteTarget,
    setPending,
    clearPending,
    updateSetup,
    markRecoveryCode,
    acknowledgeRecovery,
    rehydrate,
    setStrongAuth,
    clearStrongAuth,
    setPostAuthRoute,
    clearPostAuthRoute,
    updateStrongAuthSetup,
    markStrongAuthRecoveryCodes,
    acknowledgeStrongAuthRecovery,
    setStrongAuthTotpChallengeState,
    switchStrongAuthRecoveryMode,
    setStrongAuthRecoveryMode,
    setStrongAuthInlineError,
  };
});
