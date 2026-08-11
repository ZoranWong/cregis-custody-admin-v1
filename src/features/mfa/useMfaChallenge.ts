import { computed, ref } from "vue";
import { useRouter } from "vue-router";
import { fetchPendingPasskeyOptions, verifyPasskey, verifyTotp } from "@/api/auth";
import { isPendingMfaExpiredError, restartPendingMfaSignIn } from "@/features/mfa/pendingMfaRecovery";
import { useAuthBootstrapStore } from "@/stores/authBootstrap";
import { useSessionStore } from "@/stores/session";
import { useUiStore } from "@/stores/ui";
import type { AuthenticatedSession } from "@/types/models";
import { runPasskeyAuthentication } from "@/utils/webauthn";

export function useMfaChallenge() {
  const router = useRouter();
  const authBootstrapStore = useAuthBootstrapStore();
  const sessionStore = useSessionStore();
  const uiStore = useUiStore();
  const code = ref("");
  const busy = ref(false);
  const pending = computed(() => authBootstrapStore.pending);

  async function finishWithSession(action: Promise<AuthenticatedSession>): Promise<void> {
    const session = await action;
    sessionStore.setSession(session);
    authBootstrapStore.clearPending();
    uiStore.showToast("success", "Admin session ready", "Multi-factor verification completed.");
    await router.push({ name: "home" });
  }

  async function submitTotp(): Promise<void> {
    if (!pending.value?.token || !code.value.trim()) {
      return;
    }
    busy.value = true;
    try {
      await finishWithSession(verifyTotp(pending.value.token, code.value.trim(), pending.value));
    } catch (caught) {
      if (isPendingMfaExpiredError(caught)) {
        await restartPendingMfaSignIn(authBootstrapStore, uiStore, router);
        return;
      }
      uiStore.showToast("error", "Verification failed", caught instanceof Error ? caught.message : "Unable to verify MFA code.");
    } finally {
      busy.value = false;
    }
  }

  async function submitPasskey(): Promise<void> {
    if (!pending.value?.token || !pending.value.passkey) {
      uiStore.showToast("error", "Passkey unavailable", "No registered passkey is available for this account.");
      return;
    }
    busy.value = true;
    try {
      const options = await fetchPendingPasskeyOptions(pending.value.token);
      const credential = await runPasskeyAuthentication(options);
      await finishWithSession(verifyPasskey(pending.value.token, credential, pending.value));
    } catch (caught) {
      if (isPendingMfaExpiredError(caught)) {
        await restartPendingMfaSignIn(authBootstrapStore, uiStore, router);
        return;
      }
      uiStore.showToast("error", "Passkey verification failed", caught instanceof Error ? caught.message : "Unable to verify passkey challenge.");
    } finally {
      busy.value = false;
    }
  }

  async function restartSignIn(): Promise<void> {
    await restartPendingMfaSignIn(
      authBootstrapStore,
      uiStore,
      router,
      "The current MFA verification session expired. Sign in again to continue."
    );
  }

  return {
    code,
    busy,
    pending,
    restartSignIn,
    submitTotp,
    submitPasskey
  };
}
