import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  clearPendingAuthDestination,
  completeTotpSetup,
  consumePendingAuthDestination,
  fetchAuthEntryContext,
  fetchPasskeyAssertionOptions,
  fetchSessionContinuity,
  fetchTotpBootstrap,
  passwordFallbackLogin,
  stagePendingReturnTarget,
  startSessionRegate,
  verifyTotpChallenge,
} from "@/api/auth";
import * as requestModule from "@/api/request";

vi.mock("@/api/request", () => ({
  apiRequest: vi.fn(),
}));

const mockedApiRequest = vi.mocked(requestModule).apiRequest as ReturnType<typeof vi.fn>;

function mockApiResponse(data: Record<string, unknown>) {
  mockedApiRequest.mockResolvedValue(data);
}

describe("API contract normalization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
  });

  it("normalizes entry context: temporarily_unavailable -> unavailable", async () => {
    mockApiResponse({
      passkey_primary_state: "temporarily_unavailable",
      password_fallback_allowed: true,
    });

    const ctx = await fetchAuthEntryContext();

    expect(ctx.passkeyState).toBe("unavailable");
    expect(ctx.allowPasswordFallback).toBe(true);
  });

  it("normalizes entry context: ready -> ready", async () => {
    mockApiResponse({
      passkey_primary_state: "ready",
      password_fallback_allowed: true,
    });

    const ctx = await fetchAuthEntryContext();

    expect(ctx.passkeyState).toBe("ready");
  });

  it("normalizes entry context: reentry_reason code+message without label", async () => {
    mockApiResponse({
      passkey_primary_state: "ready",
      password_fallback_allowed: true,
      reentry_reason: { code: "session_expired", message: "Your session expired." },
    });

    const ctx = await fetchAuthEntryContext();

    expect(ctx.reentryReason?.code).toBe("session_expired");
    expect(ctx.reentryReason?.message).toBe("Your session expired.");
    expect(ctx.reentryReason?.label).toBe("Session expired"); // derived in adapter
  });

  it("normalizes assertion options: snake_case -> camelCase", async () => {
    mockApiResponse({
      passkey_attempt_id: "attempt-1",
      assertion_options: { challenge: "abc" },
      passkey_primary_state: "retry_available",
      password_fallback_allowed: true,
    });

    const opts = await fetchPasskeyAssertionOptions();

    expect(opts.passkeyAttemptId).toBe("attempt-1");
    expect(opts.assertionOptions.challenge).toBe("abc");
    expect(opts.passkeyPrimaryState).toBe("retry_available");
    expect(opts.passwordFallbackAllowed).toBe(true);
  });

  it("normalizes TOTP bootstrap: mixed-case contract", async () => {
    mockApiResponse({
      totp_setup_id: "setup-1",
      qrCodeBase64: "data:image/png;base64,abc",
      secretKeyMasked: "ABCD****EFGH",
      accountName: "ops@cregis.com",
      recovery_delivery_mode: "bundle_after_enable",
    });

    const result = await fetchTotpBootstrap("tok-abc");

    expect(result.totpSetupId).toBe("setup-1");
    expect(result.qrCodeBase64).toBe("data:image/png;base64,abc");
    expect(result.secretKeyMasked).toBe("ABCD****EFGH");
    expect(result.accountName).toBe("ops@cregis.com");
    expect(result.recoveryDeliveryMode).toBe("bundle_after_enable");
  });

  it("passwordFallbackLogin: canonical contract fields", async () => {
    mockedApiRequest.mockResolvedValue({
      data: {
        clearance_token: "tok-canonical",
        clearance_state: "strong_auth_setup_required",
        identified_account_summary: {
          email: "ops@cregis.com",
          display_name_or_email: "Ops",
        },
        primary_factor_mode: "passkey_preferred",
        fallback_factor_mode: "password_then_totp_or_recovery",
        setup_plan: {
          recommended_first_step: "totp",
          totp_required_before_clear: true,
          recovery_codes_issued_after_totp_enable: true,
        },
      },
      headers: new Headers(),
    });

    const result = await passwordFallbackLogin("ops@cregis.com", "Password123");

    expect(result.clearanceToken).toBe("tok-canonical");
    expect(result.clearanceState).toBe("strong_auth_setup_required");
    expect(result.identifiedAccountSummary.email).toBe("ops@cregis.com");
    expect(result.identifiedAccountSummary.displayNameOrEmail).toBe("Ops");
    expect(result.primaryFactorMode).toBe("passkey_preferred");
    expect(result.fallbackFactorMode).toBe("password_then_totp_or_recovery");
    expect(result.setupPlan).toEqual({
      recommendedFirstStep: "totp",
      totpRequiredBeforeClear: true,
      recoveryCodesIssuedAfterTotpEnable: true,
    });
  });

  it("passwordFallbackLogin: legacy mfaToken alias", async () => {
    mockedApiRequest.mockResolvedValue({
      data: {
        mfaToken: "tok-legacy-camel",
        clearance_state: "strong_auth_setup_required",
        identified_account_summary: {
          email: "ops@cregis.com",
          display_name_or_email: "Ops User",
        },
        primary_factor_mode: "passkey_preferred",
        fallback_factor_mode: "password_then_totp_or_recovery",
        setup_plan: {
          recommended_first_step: "passkey",
          totp_required_before_clear: true,
          recovery_codes_issued_after_totp_enable: true,
        },
      },
      headers: new Headers(),
    });

    const result = await passwordFallbackLogin("ops@cregis.com", "Password123");

    expect(result.clearanceToken).toBe("tok-legacy-camel");
    expect(result.clearanceState).toBe("strong_auth_setup_required");
    expect(result.identifiedAccountSummary.displayNameOrEmail).toBe("Ops User");
  });

  it("passwordFallbackLogin: legacy mfa_token snake_case alias", async () => {
    mockedApiRequest.mockResolvedValue({
      data: {
        mfa_token: "tok-legacy-snake",
        clearance_state: "strong_auth_setup_required",
        identified_account_summary: {
          email: "ops@cregis.com",
          display_name_or_email: "Ops User",
        },
        primary_factor_mode: "passkey_preferred",
        fallback_factor_mode: "password_then_totp_or_recovery",
        setup_plan: {
          recommended_first_step: "totp",
          totp_required_before_clear: true,
          recovery_codes_issued_after_totp_enable: true,
        },
      },
      headers: new Headers(),
    });

    const result = await passwordFallbackLogin("ops@cregis.com", "Password123");

    expect(result.clearanceToken).toBe("tok-legacy-snake");
    expect(result.clearanceState).toBe("strong_auth_setup_required");
    expect(result.identifiedAccountSummary.displayNameOrEmail).toBe("Ops User");
  });

  it("passwordFallbackLogin: canonical clearance_token takes precedence over mfaToken", async () => {
    mockedApiRequest.mockResolvedValue({
      data: {
        clearance_token: "tok-canonical-wins",
        mfaToken: "tok-legacy-ignored",
        clearance_state: "strong_auth_challenge_required",
        identified_account_summary: {
          email: "ops@cregis.com",
          display_name_or_email: "Ops User",
        },
        primary_factor_mode: "passkey_preferred",
        fallback_factor_mode: "password_then_totp_or_recovery",
        challenge_plan: {
          primary_challenge: "totp",
          recovery_allowed: true,
        },
      },
      headers: new Headers(),
    });

    const result = await passwordFallbackLogin("ops@cregis.com", "Password123");

    expect(result.clearanceToken).toBe("tok-canonical-wins");
    expect(result.challengePlan).toEqual({
      primaryChallenge: "totp",
      recoveryAllowed: true,
    });
  });

  it("passwordFallbackLogin: rejects missing clearance_state instead of guessing", async () => {
    mockedApiRequest.mockResolvedValue({
      data: {
        clearance_token: "tok-missing-state",
      },
      headers: new Headers(),
    });

    await expect(passwordFallbackLogin("ops@cregis.com", "Password123"))
      .rejects
      .toThrow("Authentication contract error: missing clearance_state.");
  });

  it("completeTotpSetup: reads recovery bundle and post-auth route", async () => {
    mockedApiRequest.mockResolvedValue({
      data: {
        result: "authenticated_session_issued",
        totp_state: "active",
        recovery_codes_delivery_bundle: {
          delivery_mode: "display_once",
          recovery_codes: ["RC-1", "RC-2"],
          must_acknowledge_saved: true,
          bundle_version: "bundle-1",
        },
        passkey_follow_up_state: "not_configured_can_manage_later",
        session_issue_payload: {
          token: "token-1",
          refreshToken: "refresh-1",
          tokenTimeout: 3600,
          refreshTokenTimeout: 7200,
          user: {
            id: 1,
            username: "ops",
            email: "ops@cregis.com",
            roles: ["OPERATIONS"],
          },
          mfa: {
            totp: true,
            passkey: false,
            verified: true,
          },
        },
        post_auth_route: {
          route_target: "workbench_entry",
          authorized_entry_ids: ["operations"],
          current_entry_id: "operations",
          handoff_reason_summary: "Authorized admin entry is ready.",
        },
      },
      headers: new Headers(),
    });

    const result = await completeTotpSetup("tok-1", "setup-1", "123456");

    expect(result.totpState).toBe("active");
    expect(result.recoveryCodesDeliveryBundle).toEqual({
      deliveryMode: "display_once",
      recoveryCodes: ["RC-1", "RC-2"],
      mustAcknowledgeSaved: true,
      bundleVersion: "bundle-1",
    });
    expect(result.sessionIssued).toBe(true);
    expect(result.session?.token).toBe("token-1");
    expect(result.postAuthRoute.handoffReasonSummary).toBe("Authorized admin entry is ready.");
    expect(result.passkeyFollowUpState).toBe("not_configured_can_manage_later");
  });

  it("completeTotpSetup: allows null post-auth route fields from canonical contract", async () => {
    mockedApiRequest.mockResolvedValue({
      data: {
        result: "authenticated_session_issued",
        totp_state: "active",
        recovery_codes_delivery_bundle: null,
        passkey_follow_up_state: "active",
        session_issue_payload: {
          token: "token-null-route",
          refreshToken: "refresh-null-route",
          tokenTimeout: 3600,
          refreshTokenTimeout: 7200,
          user: {
            id: 1,
            username: "ops",
            email: "ops@cregis.com",
            roles: ["OPERATIONS"],
          },
          mfa: {
            totp: true,
            passkey: false,
            verified: true,
          },
        },
        post_auth_route: {
          route_target: "workbench_entry",
          authorized_entry_ids: [],
          current_entry_id: null,
          handoff_reason_summary: null,
        },
      },
      headers: new Headers(),
    });

    const result = await completeTotpSetup("tok-null-route", "setup-null-route", "123456");

    expect(result.sessionIssued).toBe(true);
    expect(result.postAuthRoute.authorizedEntryIds).toEqual([]);
    expect(result.postAuthRoute.currentEntryId).toBeNull();
    expect(result.postAuthRoute.handoffReasonSummary).toBeNull();
  });

  it("verifyTotpChallenge: reads verification reason and route", async () => {
    mockedApiRequest.mockResolvedValue({
      data: {
        result: "authenticated_session_issued",
        session_issue_payload: {
          token: "token-2",
          refreshToken: "refresh-2",
          tokenTimeout: 3600,
          refreshTokenTimeout: 7200,
          user: {
            id: 1,
            username: "ops",
            email: "ops@cregis.com",
            roles: ["OPERATIONS"],
          },
          mfa: {
            totp: true,
            passkey: true,
            verified: true,
          },
        },
        post_auth_route: {
          route_target: "workbench_entry",
          authorized_entry_ids: ["operations"],
          current_entry_id: "operations",
          handoff_reason_summary: "Authorized admin entry is ready.",
        },
        verification_reason: {
          code: "security_step_up",
          message: "Strong authentication is required.",
        },
      },
      headers: new Headers(),
    });

    const result = await verifyTotpChallenge("tok-1", "123456");

    expect(result.result).toBe("authenticated_session_issued");
    expect(result.session.token).toBe("token-2");
    expect(result.postAuthRoute.currentEntryId).toBe("operations");
    expect(result.verificationReason).toEqual({
      code: "security_step_up",
      label: "Security step-up",
      message: "Strong authentication is required.",
    });
  });

  it("fetchSessionContinuity: normalizes regate_required payload without guessing", async () => {
    mockApiResponse({
      continuity_state: "regate_required",
      verification_reason: {
        code: "session_restore_reauth",
        message: "Verify again before restoring the workspace.",
      },
      clearance_token: "clearance-1",
      return_target_state: "target_still_authorized",
    });

    const result = await fetchSessionContinuity("/personal-center");

    expect(result.continuityState).toBe("regate_required");
    expect(result.clearanceToken).toBe("clearance-1");
    expect(result.returnTargetState).toBe("target_still_authorized");
    expect(result.verificationReason).toEqual({
      code: "session_restore_reauth",
      label: "Re-auth required",
      message: "Verify again before restoring the workspace.",
    });
  });

  it("startSessionRegate: stores return target and normalizes response", async () => {
    mockApiResponse({
      clearance_token: "clearance-2",
      verification_reason: {
        code: "high_risk_action",
        message: "Verify this high-risk action before continuing.",
      },
      route_target: "strong_auth_gate",
      return_target_state: "target_still_authorized",
    });

    const result = await startSessionRegate("high_risk_action", "/personal-center");

    expect(result.clearanceToken).toBe("clearance-2");
    expect(result.routeTarget).toBe("strong_auth_gate");
    expect(result.returnTargetState).toBe("target_still_authorized");
    expect(result.verificationReason.message).toBe("Verify this high-risk action before continuing.");
  });

  it("startSessionRegate: stages controlled handoff when return target is no longer valid", async () => {
    mockedApiRequest
      .mockResolvedValueOnce({
        clearance_token: "clearance-3",
        verification_reason: {
          code: "other_legal_regate",
          message: "Verify before continuing.",
        },
        route_target: "strong_auth_gate",
        return_target_state: "target_permission_lost",
      })
      .mockResolvedValueOnce({
        data: {
          result: "authenticated_session_issued",
          session_issue_payload: {
            token: "token-4",
            refreshToken: "refresh-4",
            tokenTimeout: 3600,
            refreshTokenTimeout: 7200,
            user: {
              id: 1,
              username: "ops",
              email: "ops@cregis.com",
              roles: ["OPERATIONS"],
            },
            mfa: {
              totp: true,
              passkey: true,
              verified: true,
            },
          },
          post_auth_route: {
            route_target: "workbench_entry",
            authorized_entry_ids: ["operations"],
            current_entry_id: "operations",
            handoff_reason_summary: null,
          },
        },
        headers: new Headers(),
      });

    await startSessionRegate("explicit_reauth", "/personal-center");
    await verifyTotpChallenge("tok-3", "123456");

    expect(consumePendingAuthDestination()?.returnTarget).toBe("/auth/controlled-handoff");
  });

  it("verifyTotpChallenge: carries staged return target into pending auth destination", async () => {
    stagePendingReturnTarget("/personal-center");
    mockedApiRequest.mockResolvedValue({
      data: {
        result: "authenticated_session_issued",
        session_issue_payload: {
          token: "token-3",
          refreshToken: "refresh-3",
          tokenTimeout: 3600,
          refreshTokenTimeout: 7200,
          user: {
            id: 1,
            username: "ops",
            email: "ops@cregis.com",
            roles: ["OPERATIONS"],
          },
          mfa: {
            totp: true,
            passkey: true,
            verified: true,
          },
        },
        post_auth_route: {
          route_target: "workbench_entry",
          authorized_entry_ids: ["operations"],
          current_entry_id: "operations",
          handoff_reason_summary: null,
        },
        verification_reason: {
          code: "high_risk_action",
          message: "Verify this action before continuing.",
        },
      },
      headers: new Headers(),
    });

    await verifyTotpChallenge("tok-2", "123456");
    const pendingDestination = consumePendingAuthDestination();

    expect(pendingDestination).toEqual({
      postAuthRoute: {
        routeTarget: "workbench_entry",
        authorizedEntryIds: ["operations"],
        currentEntryId: "operations",
        handoffReasonSummary: null,
      },
      returnTarget: "/personal-center",
    });
  });

  it("clearPendingAuthDestination removes staged auth navigation state", () => {
    stagePendingReturnTarget("/personal-center");
    clearPendingAuthDestination();

    expect(consumePendingAuthDestination()).toBeNull();
  });
});
