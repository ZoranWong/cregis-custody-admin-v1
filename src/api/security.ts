import { apiRequest } from "@/api/request";
import type {
  PasskeyStatusState,
  PersonalCenterActionEntry,
  PersonalCenterContactSupportEntry,
  PersonalCenterPasskeyRegistrationOptions,
  PersonalCenterPasswordChangeResult,
  PersonalCenterSessionSummary,
  PersonalCenterSessionsView,
  PersonalCenterSummary,
  PersonalCenterTotpSetupMaterial,
  PersonalCenterTotpSetupResult,
  RecoveryCodesDeliveryBundle,
  RecoveryCodesRefreshResult,
  RecoveryCodesState,
  SecuritySessionRevokeResult,
  SessionRiskStatus,
  SessionRiskTone,
  PasskeyStatus,
  FallbackSecurityStatus,
  PasswordFallbackState,
  TotpStatusState,
} from "@/types/models";

const REVOKE_ALL_OTHERS_SENTINEL = "__all_others__";

export async function fetchPersonalCenterSummary(): Promise<PersonalCenterSummary> {
  const raw = await apiRequest<Record<string, unknown>>("/v1/auth/security/summary");
  return normalizePersonalCenterSummary(raw);
}

export async function fetchPersonalCenterSessions(): Promise<PersonalCenterSessionsView> {
  const raw = await apiRequest<Record<string, unknown>>("/v1/auth/security/sessions");
  return normalizePersonalCenterSessions(raw);
}

export async function fetchPasskeyRegistrationOptions(): Promise<PersonalCenterPasskeyRegistrationOptions> {
  const raw = await apiRequest<Record<string, unknown>>("/v1/auth/security/passkey/registration/options", {
    method: "POST",
    body: {},
  });
  return {
    passkeyRegistrationAttemptId: readString(raw, "passkey_registration_attempt_id"),
    creationOptions: readRecord(raw, "creation_options"),
  };
}

export async function completePasskeyRegistration(
  passkeyRegistrationAttemptId: string,
  credential: Record<string, unknown>,
): Promise<PasskeyStatus> {
  const raw = await apiRequest<Record<string, unknown>>("/v1/auth/security/passkey/registration/complete", {
    method: "POST",
    body: {
      passkey_registration_attempt_id: passkeyRegistrationAttemptId,
      credential,
    },
  });
  return normalizePasskeyStatus(raw);
}

export async function bootstrapPersonalCenterTotp(): Promise<PersonalCenterTotpSetupMaterial> {
  const raw = await apiRequest<Record<string, unknown>>("/v1/auth/security/totp/setup/bootstrap", {
    method: "POST",
    body: {},
  });
  return {
    totpSetupId: readString(raw, "totp_setup_id"),
    qrCodeBase64: readString(raw, "qr_code_base64"),
    manualKey: readString(raw, "manual_key"),
    accountName: readString(raw, "account_name"),
  };
}

export async function completePersonalCenterTotp(
  totpSetupId: string,
  code: string,
): Promise<PersonalCenterTotpSetupResult> {
  const raw = await apiRequest<Record<string, unknown>>("/v1/auth/security/totp/setup/complete", {
    method: "POST",
    body: {
      totp_setup_id: totpSetupId,
      code,
    },
  });
  return {
    totpState: "active",
    recoveryCodesDeliveryBundle: normalizeRecoveryCodesDeliveryBundle(readRecord(raw, "recovery_codes_delivery_bundle")),
    recoveryCodesState: "available",
  };
}

export async function refreshRecoveryCodes(): Promise<RecoveryCodesRefreshResult> {
  const raw = await apiRequest<Record<string, unknown>>("/v1/auth/security/recovery-codes/refresh", {
    method: "POST",
    body: {},
  });
  return {
    recoveryCodesDeliveryBundle: normalizeRecoveryCodesDeliveryBundle(readRecord(raw, "recovery_codes_delivery_bundle")),
    recoveryCodesState: "available",
  };
}

export async function changePersonalCenterPassword(
  currentPassword: string,
  nextPassword: string,
): Promise<PersonalCenterPasswordChangeResult> {
  const raw = await apiRequest<Record<string, unknown>>("/v1/auth/security/password/change", {
    method: "POST",
    body: {
      current_password: currentPassword,
      next_password: nextPassword,
    },
  });
  return {
    passwordFallbackState: normalizePasswordFallbackState(readString(raw, "password_fallback_state")),
    summaryLabel: readString(raw, "summary_label"),
  };
}

export async function revokeSecuritySession(sessionId: string): Promise<SecuritySessionRevokeResult> {
  const raw = await apiRequest<Record<string, unknown>>(`/v1/auth/security/sessions/${encodeURIComponent(sessionId)}/revoke`, {
    method: "POST",
    body: {},
  });
  return {
    revokedSessionId: readString(raw, "revoked_session_id"),
    remainingOtherSessionCount: readNumber(raw, "remaining_other_session_count"),
    sessionRiskStatus: normalizeSessionRiskStatus(readRecord(raw, "session_risk_status")),
  };
}

export async function revokeAllOtherSecuritySessions(): Promise<SecuritySessionRevokeResult> {
  return revokeSecuritySession(REVOKE_ALL_OTHERS_SENTINEL);
}

function normalizePersonalCenterSummary(raw: Record<string, unknown>): PersonalCenterSummary {
  return {
    accountSummary: {
      displayName: readString(readRecord(raw, "account_summary"), "display_name"),
      email: readString(readRecord(raw, "account_summary"), "email"),
      roleLabel: readString(readRecord(raw, "account_summary"), "role_label"),
    },
    passkeyStatus: normalizePasskeyStatus(readRecord(raw, "passkey_status")),
    fallbackSecurityStatus: normalizeFallbackSecurityStatus(readRecord(raw, "fallback_security_status")),
    sessionRiskStatus: normalizeSessionRiskStatus(readRecord(raw, "session_risk_status")),
    currentSessionSummary: normalizeSessionSummary(readRecord(raw, "current_session_summary")),
    otherSessionSummaries: readRecordArray(raw, "other_session_summaries").map(normalizeSessionSummary),
    managePasskeyEntry: normalizeActionEntry(readRecord(raw, "manage_passkey_entry")),
    manageRecoveryCodesEntry: normalizeActionEntry(readRecord(raw, "manage_recovery_codes_entry")),
    manageSessionsEntry: normalizeActionEntry(readRecord(raw, "manage_sessions_entry")),
    manageTotpEntry: normalizeActionEntry(readRecord(raw, "manage_totp_entry")),
    changePasswordEntry: normalizeActionEntry(readRecord(raw, "change_password_entry")),
    contactSupportEntry: normalizeContactSupportEntry(raw.contact_support_entry),
  };
}

function normalizePersonalCenterSessions(raw: Record<string, unknown>): PersonalCenterSessionsView {
  return {
    currentSessionSummary: normalizeSessionSummary(readRecord(raw, "current_session_summary")),
    otherSessionSummaries: readRecordArray(raw, "other_session_summaries").map(normalizeSessionSummary),
    sessionRiskStatus: normalizeSessionRiskStatus(readRecord(raw, "session_risk_status")),
  };
}

function normalizePasskeyStatus(raw: Record<string, unknown>): PasskeyStatus {
  return {
    state: normalizePasskeyStatusState(readString(raw, "state")),
    summaryLabel: readString(raw, "summary_label"),
  };
}

function normalizeFallbackSecurityStatus(raw: Record<string, unknown>): FallbackSecurityStatus {
  return {
    totpState: normalizeTotpStatusState(readString(raw, "totp_state")),
    recoveryCodesState: normalizeRecoveryCodesState(readString(raw, "recovery_codes_state")),
    passwordFallbackState: normalizePasswordFallbackState(readString(raw, "password_fallback_state")),
    summaryLabel: readString(raw, "summary_label"),
  };
}

function normalizeSessionRiskStatus(raw: Record<string, unknown>): SessionRiskStatus {
  return {
    summaryLabel: readString(raw, "summary_label"),
    tone: normalizeSessionRiskTone(readString(raw, "tone")),
  };
}

function normalizeSessionSummary(raw: Record<string, unknown>): PersonalCenterSessionSummary {
  return {
    sessionId: readString(raw, "session_id"),
    deviceLabel: readString(raw, "device_label"),
    lastActiveAt: readString(raw, "last_active_at"),
    locationHint: readString(raw, "location_hint"),
  };
}

function normalizeRecoveryCodesDeliveryBundle(raw: Record<string, unknown>): RecoveryCodesDeliveryBundle {
  return {
    deliveryMode: "display_once",
    recoveryCodes: readStringArray(raw, "recovery_codes"),
    mustAcknowledgeSaved: true,
    bundleVersion: readString(raw, "bundle_version"),
  };
}

function normalizeActionEntry(raw: Record<string, unknown>): PersonalCenterActionEntry {
  return {
    destinationOrIntent: readString(raw, "destination_or_intent"),
  };
}

function normalizeContactSupportEntry(raw: unknown): PersonalCenterContactSupportEntry | null {
  if (!raw || typeof raw !== "object") {
    return null;
  }
  const record = raw as Record<string, unknown>;
  return {
    destinationOrChannel: readString(record, "destination_or_channel"),
  };
}

function normalizePasskeyStatusState(value: string): PasskeyStatusState {
  return value === "active" || value === "requires_attention" ? value : "not_configured";
}

function normalizeTotpStatusState(value: string): TotpStatusState {
  return value === "active" || value === "requires_attention" ? value : "not_configured";
}

function normalizeRecoveryCodesState(value: string): RecoveryCodesState {
  return value === "available" || value === "needs_refresh" ? value : "unavailable";
}

function normalizePasswordFallbackState(value: string): PasswordFallbackState {
  return value === "requires_attention" ? "requires_attention" : "available";
}

function normalizeSessionRiskTone(value: string): SessionRiskTone {
  return value === "warning" ? "warning" : "neutral";
}

function readRecord(source: Record<string, unknown>, key: string): Record<string, unknown> {
  const value = source[key];
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function readRecordArray(source: Record<string, unknown>, key: string): Record<string, unknown>[] {
  const value = source[key];
  return Array.isArray(value)
    ? value.filter((item): item is Record<string, unknown> => !!item && typeof item === "object" && !Array.isArray(item))
    : [];
}

function readStringArray(source: Record<string, unknown>, key: string): string[] {
  const value = source[key];
  return Array.isArray(value) ? value.map((item) => String(item)).filter(Boolean) : [];
}

function readString(source: Record<string, unknown>, key: string): string {
  const value = source[key];
  return typeof value === "string" ? value : "";
}

function readNumber(source: Record<string, unknown>, key: string): number {
  const value = source[key];
  return typeof value === "number" ? value : Number(value || 0);
}
