import { computed, onMounted, reactive, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { ApiError } from "@/api/request";
import {
  acknowledgeActivationRecoveryCodes,
  bootstrapActivationTotp,
  completeActivation,
  completeActivationPasskey,
  completeActivationPassword,
  completeActivationTotp,
  fetchActivationContext,
  fetchActivationPasskeyOptions,
} from "@/api/employeeAccess";
import type {
  ActivationCompleteResult,
  ActivationContextView,
  PasskeyRegistrationState,
  PasswordValidationState,
  TotpVerificationInputState,
} from "@/types/models";
import { useUiStore } from "@/stores/ui";
import { useFirstActivationStore } from "@/stores/firstActivation";
import { runPasskeyRegistration } from "@/utils/webauthn";

const RULE_PATTERNS: Record<string, RegExp> = {
  min_length_8: /^.{8,}$/,
  require_uppercase: /[A-Z]/,
  require_lowercase: /[a-z]/,
  require_number: /[0-9]/,
};

export function useFirstActivationFlow() {
  const route = useRoute();
  const router = useRouter();
  const uiStore = useUiStore();
  const firstActivationStore = useFirstActivationStore();

  const loading = ref(false);
  const submitting = ref(false);
  const context = ref<ActivationContextView | null>(null);
  const activationClearanceToken = ref(firstActivationStore.activationClearanceToken);
  const password = ref("");
  const confirmPassword = ref("");
  const passwordValidationState = ref<PasswordValidationState>("idle");
  const passwordError = ref("");
  const totpMaterial = reactive({
    qrCodeUri: "",
    manualKey: "",
    manualKeyVisible: false,
  });
  const totpCode = ref("");
  const totpDigits = ref(["", "", "", "", "", ""]);
  const totpInputState = ref<TotpVerificationInputState>("idle");
  const recoveryCodes = ref<string[]>([]);
  const recoveryAcknowledged = ref(false);
  const passkeyState = ref<PasskeyRegistrationState>("idle");
  const passkeyAvailable = ref(false);
  const passkeyAttemptId = ref("");
  const passkeyRegistrationOptions = ref<Record<string, unknown> | null>(null);
  const passkeyHint = ref("");
  const passkeyHintTone = ref<"neutral" | "warning">("neutral");
  const completion = ref<ActivationCompleteResult | null>(null);
  const inlineError = ref("");
  const localStepIndex = ref(1);

  const activationToken = computed(() => {
    const fromQuery = typeof route.query.token === "string" ? route.query.token : "";
    if (fromQuery) {
      firstActivationStore.setActivationToken(fromQuery);
      return fromQuery;
    }
    firstActivationStore.rehydrate();
    return firstActivationStore.activationToken;
  });

  const isErrorState = computed(() => {
    return context.value != null && context.value.activationLinkStatus !== "valid";
  });

  const currentStepIndex = computed(() => {
    if (isErrorState.value) {
      return 0;
    }
    if (completion.value?.activationCompleted) {
      return 6;
    }
    if (recoveryAcknowledged.value && passkeyState.value === "registered") {
      return 5;
    }
    return Math.max(context.value?.currentStepIndex || 1, localStepIndex.value);
  });

  const ruleChecklist = computed(() => {
    return (context.value?.passwordRuleSet || []).map((rule) => ({
      rule,
      met: RULE_PATTERNS[rule]?.test(password.value) ?? false,
    }));
  });

  async function load(): Promise<void> {
    firstActivationStore.rehydrate();
    activationClearanceToken.value = firstActivationStore.activationClearanceToken;
    if (!activationToken.value) {
      context.value = buildActivationErrorContext("invalid_token");
      return;
    }
    loading.value = true;
    inlineError.value = "";
    try {
      context.value = await fetchActivationContext(activationToken.value);
      if (context.value.activationClearanceToken) {
        activationClearanceToken.value = context.value.activationClearanceToken;
        firstActivationStore.setActivationClearanceToken(context.value.activationClearanceToken);
      }
      localStepIndex.value = context.value.activationLinkStatus === "valid"
        ? Math.max(context.value.currentStepIndex, 2)
        : context.value.currentStepIndex;
      if (context.value.activationLinkStatus === "valid" && activationClearanceToken.value) {
        const effectiveStepIndex = Math.max(context.value.currentStepIndex, 3);
        if (effectiveStepIndex >= 5) {
          await loadPasskeyOptions();
        } else if (effectiveStepIndex === 3) {
          await bootstrapTotp();
        }
      }
    } catch (caught) {
      const errorStatus = readActivationLinkStatus(caught);
      if (errorStatus) {
        context.value = buildActivationErrorContext(errorStatus);
        inlineError.value = "";
      } else {
        inlineError.value = readMessage(caught, "Unable to load the activation context.");
      }
    } finally {
      loading.value = false;
    }
  }

  async function submitPassword(): Promise<void> {
    passwordValidationState.value = validatePassword() ? "valid" : "invalid";
    if (passwordValidationState.value !== "valid") {
      return;
    }
    submitting.value = true;
    inlineError.value = "";
    try {
      const result = await completeActivationPassword(activationToken.value, password.value);
      activationClearanceToken.value = result.activationClearanceToken;
      firstActivationStore.setActivationClearanceToken(result.activationClearanceToken);
      context.value = context.value ? { ...context.value, currentStepIndex: 3 } : context.value;
      localStepIndex.value = 3;
      await bootstrapTotp();
    } catch (caught) {
      inlineError.value = readMessage(caught, "Unable to complete first password setup.");
    } finally {
      submitting.value = false;
    }
  }

  function continueToPasswordSetup(): void {
    if (context.value?.activationLinkStatus !== "valid") {
      return;
    }
    localStepIndex.value = Math.max(localStepIndex.value, 2);
  }

  async function bootstrapTotp(): Promise<void> {
    if (!activationClearanceToken.value) {
      return;
    }
    try {
      const material = await bootstrapActivationTotp(activationClearanceToken.value);
      totpMaterial.qrCodeUri = material.qrCodeUri;
      totpMaterial.manualKey = material.manualKey;
      if (context.value) {
        context.value = { ...context.value, currentStepIndex: material.currentStepIndex };
        localStepIndex.value = material.currentStepIndex;
      }
    } catch (caught) {
      if (isExpiredActivationClearance(caught)) {
        await recoverFromExpiredActivationClearance();
        return;
      }
      inlineError.value = readMessage(caught, "Unable to prepare authenticator setup.");
    }
  }

  async function submitTotp(): Promise<void> {
    if (!activationClearanceToken.value) {
      return;
    }
    submitting.value = true;
    totpInputState.value = "verifying";
    inlineError.value = "";
    try {
      const result = await completeActivationTotp(activationClearanceToken.value, totpCode.value);
      recoveryCodes.value = result.recoveryCodesPayload.codes;
      recoveryAcknowledged.value = result.recoveryCodesPayload.acknowledged;
      totpInputState.value = "verified";
      if (context.value) {
        context.value = { ...context.value, currentStepIndex: result.currentStepIndex };
        localStepIndex.value = result.currentStepIndex;
      }
    } catch (caught) {
      totpInputState.value = "invalid";
      inlineError.value = readMessage(caught, "Unable to verify the authenticator code.");
    } finally {
      submitting.value = false;
    }
  }

  async function acknowledgeRecovery(): Promise<void> {
    if (!activationClearanceToken.value || !recoveryAcknowledged.value) {
      return;
    }
    submitting.value = true;
    inlineError.value = "";
    try {
      const result = await acknowledgeActivationRecoveryCodes(activationClearanceToken.value);
      if (context.value) {
        context.value = { ...context.value, currentStepIndex: result.currentStepIndex };
        localStepIndex.value = result.currentStepIndex;
      }
      await loadPasskeyOptions();
    } catch (caught) {
      inlineError.value = readMessage(caught, "Unable to confirm recovery codes.");
    } finally {
      submitting.value = false;
    }
  }

  async function loadPasskeyOptions(): Promise<void> {
    if (!activationClearanceToken.value) {
      return;
    }
    try {
      const result = await fetchActivationPasskeyOptions(activationClearanceToken.value);
      passkeyAvailable.value = result.passkeyCapabilityHint.available;
      passkeyAttemptId.value = result.passkeyRegistrationAttemptId || "";
      passkeyRegistrationOptions.value = result.registrationOptions;
      passkeyHint.value = readPasskeyHint(result.registrationOptions);
      passkeyHintTone.value = readPasskeyHintTone(result.registrationOptions);
      if (context.value) {
        context.value = { ...context.value, currentStepIndex: result.currentStepIndex };
        localStepIndex.value = result.currentStepIndex;
      }
    } catch (caught) {
      inlineError.value = readMessage(caught, "Unable to prepare passkey setup.");
    }
  }

  async function registerPasskey(): Promise<void> {
    if (!activationClearanceToken.value || !passkeyAttemptId.value || !passkeyAvailable.value) {
      return;
    }
    if (!passkeyRegistrationOptions.value || !context.value) {
      passkeyState.value = "failed";
      inlineError.value = "Passkey registration options are unavailable. Try reloading the page.";
      return;
    }
    passkeyState.value = "registering";
    inlineError.value = "";
    try {
      const credential = await runPasskeyRegistration(
        passkeyRegistrationOptions.value,
        context.value.email,
      );
      const result = await completeActivationPasskey(
        activationClearanceToken.value,
        passkeyAttemptId.value,
        credential,
      );
      passkeyState.value = "registered";
      passkeyHint.value = "";
      if (context.value) {
        context.value = { ...context.value, currentStepIndex: result.currentStepIndex };
      }
      localStepIndex.value = Math.max(localStepIndex.value, result.currentStepIndex);
      await finalizeActivation();
    } catch (caught) {
      passkeyState.value = "failed";
      inlineError.value = readPasskeyRegistrationMessage(caught);
    }
  }

  async function skipPasskey(): Promise<void> {
    await finalizeActivation();
  }

  async function finalizeActivation(): Promise<void> {
    if (!activationClearanceToken.value) {
      return;
    }
    submitting.value = true;
    inlineError.value = "";
    try {
      completion.value = await completeActivation(activationClearanceToken.value);
      firstActivationStore.clearActivationToken();
      passkeyState.value = completion.value.passkeySetupState === "configured" ? "registered" : "idle";
      inlineError.value = "";
      localStepIndex.value = 6;
    } catch (caught) {
      if (caught instanceof ApiError) {
        inlineError.value = caught.message;
      } else {
        inlineError.value = "Unable to complete activation.";
      }
    } finally {
      submitting.value = false;
    }
  }

  async function goToLogin(): Promise<void> {
    await router.push({ name: "login" });
  }

  function toggleManualKey(): void {
    totpMaterial.manualKeyVisible = !totpMaterial.manualKeyVisible;
  }

  function syncTotpCode(): void {
    totpCode.value = totpDigits.value.join("");
  }

  function setTotpDigit(index: number, value: string): void {
    totpDigits.value[index] = value.replace(/\D+/g, "").slice(-1);
    syncTotpCode();
  }

  function fillTotpDigits(value: string): void {
    const normalized = value.replace(/\D+/g, "").slice(0, 6);
    totpDigits.value = Array.from({ length: 6 }, (_, index) => normalized[index] ?? "");
    syncTotpCode();
  }

  function copyRecoveryCodes(): Promise<void> {
    return navigator.clipboard.writeText(recoveryCodes.value.join("\n"));
  }

  async function recoverFromExpiredActivationClearance(): Promise<void> {
    activationClearanceToken.value = "";
    firstActivationStore.clearActivationClearanceToken();
    totpMaterial.qrCodeUri = "";
    totpMaterial.manualKey = "";
    totpMaterial.manualKeyVisible = false;
    totpDigits.value = ["", "", "", "", "", ""];
    totpCode.value = "";
    totpInputState.value = "idle";
    recoveryCodes.value = [];
    recoveryAcknowledged.value = false;
    passkeyAvailable.value = false;
    passkeyAttemptId.value = "";
    passkeyRegistrationOptions.value = null;
    passkeyState.value = "idle";
    passkeyHint.value = "";
    passkeyHintTone.value = "neutral";
    completion.value = null;
    inlineError.value = "";
    localStepIndex.value = 1;
    await load();
  }

  function validatePassword(): boolean {
    if (!context.value) {
      passwordError.value = "Activation context is unavailable.";
      return false;
    }
    if (password.value !== confirmPassword.value) {
      passwordError.value = "Passwords do not match.";
      return false;
    }
    const unmetRule = context.value.passwordRuleSet.find((rule) => !(RULE_PATTERNS[rule]?.test(password.value) ?? false));
    if (unmetRule) {
      passwordError.value = "Password does not satisfy the required rules.";
      return false;
    }
    passwordError.value = "";
    return true;
  }

  onMounted(() => {
    void load();
  });

  return {
    loading,
    submitting,
    context,
    currentStepIndex,
    isErrorState,
    password,
    confirmPassword,
    passwordValidationState,
    passwordError,
    ruleChecklist,
    totpMaterial,
    totpCode,
    totpDigits,
    totpInputState,
    recoveryCodes,
    recoveryAcknowledged,
    passkeyState,
    passkeyAvailable,
    passkeyAttemptId,
    passkeyRegistrationOptions,
    passkeyHint,
    passkeyHintTone,
    completion,
    inlineError,
    continueToPasswordSetup,
    submitPassword,
    submitTotp,
    acknowledgeRecovery,
    registerPasskey,
    skipPasskey,
    finalizeActivation,
    goToLogin,
    toggleManualKey,
    copyRecoveryCodes,
    setTotpDigit,
    fillTotpDigits,
  };
}

function buildActivationErrorContext(
  activationLinkStatus: ActivationContextView["activationLinkStatus"],
): ActivationContextView {
  return {
    displayName: "Internal employee",
    email: "",
    activationLinkStatus,
    currentStepIndex: 0,
    activationClearanceToken: null,
    passwordRuleSet: [],
    supportContactEntry: null,
  };
}

function readActivationLinkStatus(caught: unknown): ActivationContextView["activationLinkStatus"] | null {
  if (!(caught instanceof ApiError) || !caught.payload || typeof caught.payload !== "object") {
    return null;
  }
  const payload = caught.payload as Record<string, unknown>;
  const semanticCode = typeof payload.semantic_code === "string" ? payload.semantic_code : "";
  if (semanticCode === "activation_token_invalid_or_expired") {
    return "invalid_token";
  }
  return null;
}

function isExpiredActivationClearance(caught: unknown): boolean {
  if (!(caught instanceof ApiError) || !caught.payload || typeof caught.payload !== "object") {
    return false;
  }
  const payload = caught.payload as Record<string, unknown>;
  return typeof payload.semantic_code === "string"
    && payload.semantic_code === "activation_token_invalid_or_expired"
    && caught.message === "Activation clearance token is invalid or expired.";
}

function readMessage(caught: unknown, fallback: string): string {
  return caught instanceof Error ? caught.message : fallback;
}

function readNestedPublicKey(options: Record<string, unknown>): Record<string, unknown> {
  const publicKey = options.publicKey;
  if (publicKey && typeof publicKey === "object" && !Array.isArray(publicKey)) {
    return publicKey as Record<string, unknown>;
  }
  return options;
}

function readPasskeyHint(options: Record<string, unknown> | null): string {
  if (!options) {
    return "";
  }
  const source = readNestedPublicKey(options);
  const rp = readRecordField(source, "rp");
  const rpId = readStringField(rp, "id") || readStringField(source, "rpId");
  if (rpId === "localhost" && window.location.hostname === "127.0.0.1") {
    return "Passkey setup requires a localhost origin. Open this activation page on localhost instead of 127.0.0.1.";
  }
  return "";
}

function readPasskeyHintTone(options: Record<string, unknown> | null): "neutral" | "warning" {
  return readPasskeyHint(options) ? "warning" : "neutral";
}

function readPasskeyRegistrationMessage(caught: unknown): string {
  const fallback = readMessage(caught, "Unable to complete passkey registration.");
  if (!(caught instanceof Error)) {
    return fallback;
  }
  const message = caught.message.toLowerCase();
  if (caught instanceof ApiError && caught.status === 422) {
    const payload = caught.payload && typeof caught.payload === "object" ? caught.payload as Record<string, unknown> : null;
    const semanticCode = typeof payload?.semantic_code === "string" ? payload.semantic_code : "";
    if (semanticCode === "passkey_service_unavailable") {
      return caught.message || "The passkey service is temporarily unavailable. Try again later, or skip for now.";
    }
    if (semanticCode === "passkey_attempt_mismatch") {
      return caught.message || "The passkey registration session has expired. Refresh the page and try again, or skip for now.";
    }
    if (semanticCode === "passkey_credential_invalid") {
      return caught.message || "The passkey credential data is incomplete. Retry on this device, or skip for now.";
    }
    if (semanticCode === "passkey_already_registered") {
      return caught.message || "This passkey is already registered. Remove it first or skip for now.";
    }
    if (semanticCode === "passkey_verification_failed") {
      return caught.message || "Passkey verification failed. The device may not be supported. Try a different device, or skip.";
    }
    if (semanticCode === "passkey_registration_error") {
      return caught.message || "An unexpected error occurred during passkey registration. Try again, or skip for now.";
    }
    if (semanticCode === "passkey_registration_failed") {
      const detail = caught.message || "Passkey registration could not be completed.";
      return `${detail} Retry on this device, or skip for now and configure it later from Personal Center.`;
    }
    if (semanticCode === "state_conflict") {
      return "The passkey registration step is no longer valid. Retry on this device, or skip for now.";
    }
    return "Passkey registration could not be verified. Retry on this device, or skip for now and configure it later from Personal Center.";
  }
  if (message.includes("passkey_verification_failed")) {
    return "Passkey registration could not be verified. Retry on this device, or skip for now and configure it later from Personal Center.";
  }
  if (message.includes("invalid domain") || message.includes("securityerror")) {
    return "Passkey setup is blocked by the current browser origin. Use localhost for this activation step, or continue with Skip for now.";
  }
  return fallback;
}

function readRecordField(source: Record<string, unknown>, key: string): Record<string, unknown> | null {
  const value = source[key];
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function readStringField(source: Record<string, unknown> | null, key: string): string {
  if (!source) {
    return "";
  }
  const value = source[key];
  return typeof value === "string" ? value : "";
}
