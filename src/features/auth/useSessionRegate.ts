import { ref } from "vue";
import { useRouter } from "vue-router";
import { ApiError } from "@/api/request";
import { startSessionRegate } from "@/api/auth";
import { useAuthBootstrapStore } from "@/stores/authBootstrap";
import { useSessionStore } from "@/stores/session";
import { useUiStore } from "@/stores/ui";

export type SessionRegateReasonCode =
  | "high_risk_action"
  | "security_step_up"
  | "explicit_reauth";

interface StartSessionRegateInput {
  reasonCode: SessionRegateReasonCode;
  returnTarget?: string | null;
}

const DEFAULT_CHALLENGE_PLAN = {
  primaryChallenge: "totp" as const,
  recoveryAllowed: true as const,
};

export function useSessionRegate() {
  const router = useRouter();
  const authBootstrapStore = useAuthBootstrapStore();
  const sessionStore = useSessionStore();
  const uiStore = useUiStore();
  const busy = ref(false);

  async function beginSessionRegate(input: StartSessionRegateInput): Promise<boolean> {
    busy.value = true;
    try {
      const result = await startSessionRegate(input.reasonCode, input.returnTarget ?? null);
      const user = sessionStore.session?.user;
      authBootstrapStore.setStrongAuth({
        clearanceToken: result.clearanceToken,
        clearanceState: "strong_auth_challenge_required",
        displayNameOrEmail: user?.username || user?.email || "Internal employee",
        identifiedEmail: user?.email || "",
        primaryFactorMode: "passkey_preferred",
        fallbackFactorMode: "password_then_totp_or_recovery",
        challengePlan: DEFAULT_CHALLENGE_PLAN,
        verificationReason: result.verificationReason,
        inlineErrorMessage: "",
        totpChallengeState: "ready",
        recoveryModeState: "totp_primary",
      });
      uiStore.showToast("info", "Verification required", result.verificationReason.message);
      await router.push({ name: "strong-auth-gate" });
      return true;
    } catch (caught) {
      return handleRegateError(caught);
    } finally {
      busy.value = false;
    }
  }

  async function handleRegateError(caught: unknown): Promise<boolean> {
    const semanticCode = readSemanticCode(caught);
    if (semanticCode === "session_expired_or_missing") {
      sessionStore.clearSession();
      authBootstrapStore.clearStrongAuth();
      authBootstrapStore.clearPending();
      uiStore.showToast("error", "Session expired", "Sign in again to continue.");
      await router.replace({ name: "login" });
      return false;
    }
    if (semanticCode === "state_conflict") {
      uiStore.showToast("error", "Verification unavailable", "The requested security step is no longer valid. Refresh the current page and try again.");
      return false;
    }
    if (semanticCode === "rate_limited") {
      uiStore.showToast("error", "Too many attempts", "Wait briefly before requesting another verification step.");
      return false;
    }
    uiStore.showToast(
      "error",
      "Verification unavailable",
      caught instanceof Error ? caught.message : "Unable to start the verification step.",
    );
    return false;
  }

  return {
    busy,
    beginSessionRegate,
  };
}

function readSemanticCode(caught: unknown): string {
  if (caught instanceof ApiError && caught.payload && typeof caught.payload === "object") {
    const payload = caught.payload as Record<string, unknown>;
    return typeof payload.semantic_code === "string" ? payload.semantic_code : "";
  }
  return "";
}
