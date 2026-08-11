import type { Router } from "vue-router";
import { ApiError } from "@/api/request";
import type { useAuthBootstrapStore } from "@/stores/authBootstrap";
import type { useUiStore } from "@/stores/ui";

function errorText(error: unknown): string {
  if (error instanceof ApiError) {
    return String(error.message || "").trim().toLowerCase();
  }
  if (error instanceof Error) {
    return error.message.toLowerCase();
  }
  return String(error || "").toLowerCase();
}

export function isPendingMfaExpiredError(error: unknown): boolean {
  const text = errorText(error);
  return text.includes("temporary_token_expired")
    || text.includes("temporary token expired");
}

export async function restartPendingMfaSignIn(
  authBootstrapStore: ReturnType<typeof useAuthBootstrapStore>,
  uiStore: ReturnType<typeof useUiStore>,
  router: Router,
  message = "Start sign-in again to continue your MFA setup or verification."
): Promise<void> {
  authBootstrapStore.clearPending();
  uiStore.showToast("error", "Security session expired", message);
  await router.replace({ name: "login" });
}
