import { beforeEach, describe, expect, it, vi } from "vitest";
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
import * as requestModule from "@/api/request";

vi.mock("@/api/request", () => ({
  apiRequest: vi.fn(),
}));

const mockedApiRequest = vi.mocked(requestModule).apiRequest as ReturnType<typeof vi.fn>;

describe("personal center security api", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("normalizes personal center summary", async () => {
    mockedApiRequest.mockResolvedValue({
      account_summary: {
        display_name: "Ops User",
        email: "ops@cregis.com",
        role_label: "OPERATIONS",
      },
      passkey_status: {
        state: "active",
        summary_label: "Ready on this account",
      },
      fallback_security_status: {
        totp_state: "active",
        recovery_codes_state: "available",
        password_fallback_state: "available",
        summary_label: "TOTP and recovery codes are available",
      },
      session_risk_status: {
        summary_label: "1 other active session(s)",
        tone: "warning",
      },
      current_session_summary: {
        session_id: "pcs_current",
        device_label: "Chrome on macOS",
        last_active_at: "2026-04-24T08:00:00Z",
        location_hint: "Current network",
      },
      other_session_summaries: [
        {
          session_id: "pcs_other",
          device_label: "Safari on iPhone",
          last_active_at: "2026-04-24T07:00:00Z",
          location_hint: "Current network",
        },
      ],
      manage_passkey_entry: { destination_or_intent: "manage_passkey" },
      manage_recovery_codes_entry: { destination_or_intent: "refresh_recovery_codes" },
      manage_sessions_entry: { destination_or_intent: "manage_sessions" },
      manage_totp_entry: { destination_or_intent: "manage_totp" },
      change_password_entry: { destination_or_intent: "change_password_unavailable" },
      contact_support_entry: { destination_or_channel: "mailto:admin-access@cregis.local" },
    });

    const result = await fetchPersonalCenterSummary();

    expect(result.accountSummary.displayName).toBe("Ops User");
    expect(result.passkeyStatus.state).toBe("active");
    expect(result.otherSessionSummaries).toHaveLength(1);
    expect(result.managePasskeyEntry.destinationOrIntent).toBe("manage_passkey");
    expect(result.contactSupportEntry?.destinationOrChannel).toBe("mailto:admin-access@cregis.local");
  });

  it("normalizes sessions inventory", async () => {
    mockedApiRequest.mockResolvedValue({
      current_session_summary: {
        session_id: "pcs_current",
        device_label: "Chrome on macOS",
        last_active_at: "2026-04-24T08:00:00Z",
        location_hint: "Current network",
      },
      other_session_summaries: [],
      session_risk_status: {
        summary_label: "Only current session is active",
        tone: "neutral",
      },
    });

    const result = await fetchPersonalCenterSessions();

    expect(result.currentSessionSummary.sessionId).toBe("pcs_current");
    expect(result.sessionRiskStatus.tone).toBe("neutral");
  });

  it("reads passkey registration options", async () => {
    mockedApiRequest.mockResolvedValue({
      passkey_registration_attempt_id: "current-session",
      creation_options: {
        publicKey: {
          challenge: "challenge-1",
          rp: {
            id: "admin.cregis.local",
            name: "Cregis Admin",
          },
        },
      },
    });

    const result = await fetchPasskeyRegistrationOptions();

    expect(result.passkeyRegistrationAttemptId).toBe("current-session");
    expect((result.creationOptions.publicKey as Record<string, unknown>).challenge).toBe("challenge-1");
  });

  it("completes passkey registration with wrapped credential payload", async () => {
    mockedApiRequest.mockResolvedValue({
      state: "active",
      summary_label: "Ready on this account",
    });

    const result = await completePasskeyRegistration("current-session", {
      id: "cred-1",
      rawId: "raw-1",
      type: "public-key",
      response: {
        clientDataJSON: "client-1",
        attestationObject: "attestation-1",
      },
      deviceName: "Chrome",
    });

    expect(result.state).toBe("active");
    expect(mockedApiRequest).toHaveBeenCalledWith("/v1/auth/security/passkey/registration/complete", {
      method: "POST",
      body: {
        passkey_registration_attempt_id: "current-session",
        credential: {
          id: "cred-1",
          rawId: "raw-1",
          type: "public-key",
          response: {
            clientDataJSON: "client-1",
            attestationObject: "attestation-1",
          },
          deviceName: "Chrome",
        },
      },
    });
  });

  it("normalizes refreshed recovery codes bundle", async () => {
    mockedApiRequest.mockResolvedValue({
      recovery_codes_delivery_bundle: {
        delivery_mode: "display_once",
        recovery_codes: ["RC-1", "RC-2"],
        must_acknowledge_saved: true,
        bundle_version: "v1",
      },
      recovery_codes_state: "available",
    });

    const result = await refreshRecoveryCodes();

    expect(result.recoveryCodesDeliveryBundle.recoveryCodes).toEqual(["RC-1", "RC-2"]);
    expect(result.recoveryCodesState).toBe("available");
  });

  it("reads personal center TOTP bootstrap payload", async () => {
    mockedApiRequest.mockResolvedValue({
      totp_setup_id: "totp-setup-1",
      qr_code_base64: "data:image/png;base64,abc",
      manual_key: "JBSWY3DPEHPK3PXP",
      account_name: "ops@cregis.com",
    });

    const result = await bootstrapPersonalCenterTotp();

    expect(result.totpSetupId).toBe("totp-setup-1");
    expect(result.manualKey).toBe("JBSWY3DPEHPK3PXP");
  });

  it("normalizes personal center TOTP completion payload", async () => {
    mockedApiRequest.mockResolvedValue({
      totp_state: "active",
      recovery_codes_delivery_bundle: {
        delivery_mode: "display_once",
        recovery_codes: ["RC-1", "RC-2"],
        must_acknowledge_saved: true,
        bundle_version: "v2",
      },
      recovery_codes_state: "available",
    });

    const result = await completePersonalCenterTotp("totp-setup-1", "123456");

    expect(result.totpState).toBe("active");
    expect(result.recoveryCodesDeliveryBundle.recoveryCodes).toEqual(["RC-1", "RC-2"]);
  });

  it("normalizes password change result", async () => {
    mockedApiRequest.mockResolvedValue({
      password_fallback_state: "available",
      summary_label: "Password updated just now",
    });

    const result = await changePersonalCenterPassword("Current123", "Next123A");

    expect(result.passwordFallbackState).toBe("available");
    expect(result.summaryLabel).toBe("Password updated just now");
  });

  it("normalizes revoke session response", async () => {
    mockedApiRequest.mockResolvedValue({
      revoked_session_id: "pcs_other",
      remaining_other_session_count: 0,
      session_risk_status: {
        summary_label: "Only current session is active",
        tone: "neutral",
      },
    });

    const result = await revokeSecuritySession("pcs_other");

    expect(result.revokedSessionId).toBe("pcs_other");
    expect(result.remainingOtherSessionCount).toBe(0);
    expect(result.sessionRiskStatus.summaryLabel).toBe("Only current session is active");
  });

  it("uses sentinel session id for revoke all others", async () => {
    mockedApiRequest.mockResolvedValue({
      revoked_session_id: "__all_others__",
      remaining_other_session_count: 0,
      session_risk_status: {
        summary_label: "Only current session is active",
        tone: "neutral",
      },
    });

    const result = await revokeAllOtherSecuritySessions();

    expect(result.revokedSessionId).toBe("__all_others__");
    expect(mockedApiRequest).toHaveBeenCalledWith("/v1/auth/security/sessions/__all_others__/revoke", {
      method: "POST",
      body: {},
    });
  });
});
