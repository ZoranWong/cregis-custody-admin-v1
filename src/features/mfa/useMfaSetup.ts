import { computed, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { enableTotp, fetchTotpSetup } from "@/api/auth";
import { isPendingMfaExpiredError, restartPendingMfaSignIn } from "@/features/mfa/pendingMfaRecovery";
import { useAuthBootstrapStore } from "@/stores/authBootstrap";
import { useUiStore } from "@/stores/ui";

export function useMfaSetup() {
  const router = useRouter();
  const authBootstrapStore = useAuthBootstrapStore();
  const uiStore = useUiStore();
  const code = ref("");
  const loading = ref(false);
  const submitting = ref(false);

  const pending = computed(() => authBootstrapStore.pending);
  const setup = computed(() => pending.value?.setup || null);
  const recoveryCode = computed(() => pending.value?.recoveryCode || "");
  const recoveryAcknowledged = computed(() => !!pending.value?.recoveryAcknowledged);

  async function loadSetup(force = false): Promise<void> {
    if (!pending.value?.token) {
      return;
    }
    if (!force && setup.value?.qrCodeBase64) {
      return;
    }
    loading.value = true;
    try {
      const result = await fetchTotpSetup(pending.value.token, pending.value.email);
      authBootstrapStore.updateSetup(result);
    } catch (caught) {
      if (isPendingMfaExpiredError(caught)) {
        await restartPendingMfaSignIn(authBootstrapStore, uiStore, router);
        return;
      }
      uiStore.showToast("error", "Security setup unavailable", caught instanceof Error ? caught.message : "Unable to prepare the MFA setup.");
    } finally {
      loading.value = false;
    }
  }

  async function submit(): Promise<void> {
    if (!pending.value?.token) {
      return;
    }
    submitting.value = true;
    try {
      const response = await enableTotp(pending.value.token, code.value.trim());
      authBootstrapStore.markRecoveryCode(response.recoveryCode || "");
      uiStore.showToast("success", "TOTP enabled", "Save the recovery codes before continuing to the verification step.");
      code.value = "";
    } catch (caught) {
      if (isPendingMfaExpiredError(caught)) {
        await restartPendingMfaSignIn(authBootstrapStore, uiStore, router);
        return;
      }
      uiStore.showToast("error", "Activation failed", caught instanceof Error ? caught.message : "Unable to activate TOTP.");
    } finally {
      submitting.value = false;
    }
  }

  async function continueToChallenge(): Promise<void> {
    await router.push({ name: "mfa-challenge" });
  }

  function acknowledgeRecovery(checked: boolean): void {
    authBootstrapStore.acknowledgeRecovery(checked);
  }

  async function restartSignIn(): Promise<void> {
    await restartPendingMfaSignIn(
      authBootstrapStore,
      uiStore,
      router,
      "The current MFA setup was discarded. Sign in again to continue."
    );
  }

  onMounted(() => {
    void loadSetup();
  });

  return {
    code,
    loading,
    submitting,
    setup,
    recoveryCode,
    recoveryAcknowledged,
    acknowledgeRecovery,
    continueToChallenge,
    restartSignIn,
    submit
  };
}
