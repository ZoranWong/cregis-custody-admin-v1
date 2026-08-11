import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { useAuthBootstrapStore } from "@/stores/authBootstrap";
import { useSessionStore } from "@/stores/session";

const mockedAuthApi = vi.hoisted(() => ({
  clearPendingAuthDestination: vi.fn(),
  consumePendingAuthDestination: vi.fn(),
  fetchSessionContinuity: vi.fn(),
  peekPendingAuthDestination: vi.fn(),
  stagePendingReturnTarget: vi.fn(),
}));

vi.mock("@/api/auth", () => mockedAuthApi);

async function loadRouterModule() {
  return import("@/router/index");
}

function seedSession(options?: { roles?: string[] }) {
  const sessionStore = useSessionStore();
  sessionStore.setSession({
    token: "token-1",
    refreshToken: "refresh-1",
    tokenTimeout: 3600,
    refreshTokenTimeout: 7200,
    user: {
      id: 1,
      username: "Ops User",
      email: "ops@cregis.com",
      roles: options?.roles ?? ["OPERATIONS"],
    },
    mfa: {
      totp: true,
      passkey: true,
      verified: true,
    },
  });
}

describe("router auth continuity", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    sessionStorage.clear();
    localStorage.clear();
    const pinia = createPinia();
    setActivePinia(pinia);
    mockedAuthApi.peekPendingAuthDestination.mockReturnValue(null);
    mockedAuthApi.consumePendingAuthDestination.mockReturnValue(null);
  });

  it("redirects protected refreshes to strong-auth gate when continuity reports regate_required", async () => {
    mockedAuthApi.fetchSessionContinuity.mockResolvedValue({
      continuityState: "regate_required",
      clearanceToken: "clearance-1",
      verificationReason: {
        code: "session_restore_reauth",
        label: "Re-auth required",
        message: "Verify again before restoring the workspace.",
      },
      returnTargetState: "target_still_authorized",
    });
    seedSession();

    const { default: router, __resetRouterGuardStateForTests } = await loadRouterModule();
    __resetRouterGuardStateForTests();

    await router.push("/merchants");

    const authBootstrapStore = useAuthBootstrapStore();
    expect(router.currentRoute.value.name).toBe("strong-auth-gate");
    expect(authBootstrapStore.strongAuth?.clearanceToken).toBe("clearance-1");
    expect(mockedAuthApi.stagePendingReturnTarget).toHaveBeenCalledWith("/merchants");
  });

  it("keeps an authorized return target when continuity reports restorable_session", async () => {
    mockedAuthApi.fetchSessionContinuity.mockResolvedValue({
      continuityState: "restorable_session",
      returnTargetState: "target_still_authorized",
      postAuthRoute: {
        routeTarget: "workbench_entry",
        authorizedEntryIds: ["operations"],
        currentEntryId: "operations",
        handoffReasonSummary: null,
      },
    });
    seedSession();

    const { default: router, __resetRouterGuardStateForTests } = await loadRouterModule();
    __resetRouterGuardStateForTests();

    await router.push("/merchants");

    expect(router.currentRoute.value.name).toBe("merchant-list");
    expect(mockedAuthApi.fetchSessionContinuity).toHaveBeenCalledWith("/merchants");
  });

  it("keeps merchant notification routes behind the authenticated continuity guard", async () => {
    mockedAuthApi.fetchSessionContinuity.mockResolvedValue({
      continuityState: "restorable_session",
      returnTargetState: "target_still_authorized",
      postAuthRoute: {
        routeTarget: "workbench_entry",
        authorizedEntryIds: ["operations"],
        currentEntryId: "operations",
        handoffReasonSummary: null,
      },
    });
    seedSession();

    const { default: router, __resetRouterGuardStateForTests } = await loadRouterModule();
    __resetRouterGuardStateForTests();

    await router.push("/merchant-notifications");

    expect(router.currentRoute.value.name).toBe("merchant-notifications");
    expect(mockedAuthApi.fetchSessionContinuity).toHaveBeenCalledWith("/merchant-notifications");
  });

  it("keeps shared ticket routes behind the authenticated continuity guard", async () => {
    mockedAuthApi.fetchSessionContinuity.mockResolvedValue({
      continuityState: "restorable_session",
      returnTargetState: "target_still_authorized",
      postAuthRoute: {
        routeTarget: "workbench_entry",
        authorizedEntryIds: ["operations"],
        currentEntryId: "operations",
        handoffReasonSummary: null,
      },
    });
    seedSession();

    const { default: router, __resetRouterGuardStateForTests } = await loadRouterModule();
    __resetRouterGuardStateForTests();

    await router.push("/tickets/TK-1");

    expect(router.currentRoute.value.name).toBe("ticket-detail");
    expect(router.currentRoute.value.params.ticketId).toBe("TK-1");
    expect(mockedAuthApi.fetchSessionContinuity).toHaveBeenCalledWith("/tickets/TK-1");
  });

  it("keeps merchant onboarding routes behind the authenticated continuity guard", async () => {
    mockedAuthApi.fetchSessionContinuity.mockResolvedValue({
      continuityState: "restorable_session",
      returnTargetState: "target_still_authorized",
      postAuthRoute: {
        routeTarget: "workbench_entry",
        authorizedEntryIds: ["operations"],
        currentEntryId: "operations",
        handoffReasonSummary: null,
      },
    });
    seedSession();

    const { default: router, __resetRouterGuardStateForTests } = await loadRouterModule();
    __resetRouterGuardStateForTests();

    await router.push("/onboarding/APP-1001");

    expect(router.currentRoute.value.name).toBe("ops-onboarding-detail");
    expect(router.currentRoute.value.params.applicationId).toBe("APP-1001");
    expect(mockedAuthApi.fetchSessionContinuity).toHaveBeenCalledWith("/onboarding/APP-1001");
  });

  it("routes to controlled handoff when continuity reports a lost return target", async () => {
    mockedAuthApi.fetchSessionContinuity.mockResolvedValue({
      continuityState: "restorable_session",
      returnTargetState: "target_permission_lost",
      postAuthRoute: {
        routeTarget: "workbench_entry",
        authorizedEntryIds: ["operations"],
        currentEntryId: "operations",
        handoffReasonSummary: null,
      },
    });
    seedSession();

    const { default: router, __resetRouterGuardStateForTests } = await loadRouterModule();
    __resetRouterGuardStateForTests();

    await router.push("/personal-center");

    expect(router.currentRoute.value.name).toBe("controlled-handoff");
  });

  it("stages controlled handoff when regate continuity target is no longer valid", async () => {
    mockedAuthApi.fetchSessionContinuity.mockResolvedValue({
      continuityState: "regate_required",
      clearanceToken: "clearance-2",
      verificationReason: {
        code: "session_restore_reauth",
        label: "Re-auth required",
        message: "Verify again before restoring the workspace.",
      },
      returnTargetState: "target_invalid",
    });
    seedSession();

    const { default: router, __resetRouterGuardStateForTests } = await loadRouterModule();
    __resetRouterGuardStateForTests();

    await router.push("/personal-center");

    expect(router.currentRoute.value.name).toBe("strong-auth-gate");
    expect(mockedAuthApi.stagePendingReturnTarget).toHaveBeenCalledWith("/auth/controlled-handoff");
  });

  it("consumes pending auth destination and returns to the staged route target", async () => {
    seedSession();
    mockedAuthApi.peekPendingAuthDestination.mockReturnValue({
      postAuthRoute: {
        routeTarget: "workbench_entry",
        authorizedEntryIds: ["operations"],
        currentEntryId: "operations",
        handoffReasonSummary: null,
      },
      returnTarget: "/personal-center",
    });
    mockedAuthApi.consumePendingAuthDestination.mockReturnValue({
      postAuthRoute: {
        routeTarget: "workbench_entry",
        authorizedEntryIds: ["operations"],
        currentEntryId: "operations",
        handoffReasonSummary: null,
      },
      returnTarget: "/personal-center",
    });

    const { default: router, __resetRouterGuardStateForTests } = await loadRouterModule();
    __resetRouterGuardStateForTests();

    await router.push("/home");

    expect(router.currentRoute.value.name).toBe("personal-center");
    expect(mockedAuthApi.consumePendingAuthDestination).toHaveBeenCalled();
    expect(mockedAuthApi.fetchSessionContinuity).not.toHaveBeenCalled();
  });

  it("bridges legacy activation links to first-activation route", async () => {
    const { default: router, __resetRouterGuardStateForTests } = await loadRouterModule();
    __resetRouterGuardStateForTests();

    await router.push("/activation?token=legacy-token");

    expect(router.currentRoute.value.name).toBe("first-activation");
    expect(router.currentRoute.value.query.token).toBe("legacy-token");
  });

  it("routes unauthorized employee-management access to controlled handoff", async () => {
    mockedAuthApi.fetchSessionContinuity.mockResolvedValue({
      continuityState: "restorable_session",
      returnTargetState: "target_still_authorized",
      postAuthRoute: {
        routeTarget: "workbench_entry",
        authorizedEntryIds: ["operations"],
        currentEntryId: "operations",
        handoffReasonSummary: null,
      },
    });
    seedSession();

    const { default: router, __resetRouterGuardStateForTests } = await loadRouterModule();
    __resetRouterGuardStateForTests();

    await router.push("/system/employees");

    expect(router.currentRoute.value.name).toBe("controlled-handoff");
  });

  it("routes unauthorized risk deep links to controlled handoff", async () => {
    mockedAuthApi.fetchSessionContinuity.mockResolvedValue({
      continuityState: "restorable_session",
      returnTargetState: "target_still_authorized",
      postAuthRoute: {
        routeTarget: "workbench_entry",
        authorizedEntryIds: ["operations"],
        currentEntryId: "operations",
        handoffReasonSummary: null,
      },
    });
    seedSession();

    const { default: router, __resetRouterGuardStateForTests } = await loadRouterModule();
    __resetRouterGuardStateForTests();

    await router.push("/risk/cases/TK-3");

    expect(router.currentRoute.value.name).toBe("controlled-handoff");
  });

  it("routes unauthorized operations deep links to controlled handoff", async () => {
    mockedAuthApi.fetchSessionContinuity.mockResolvedValue({
      continuityState: "restorable_session",
      returnTargetState: "target_still_authorized",
      postAuthRoute: {
        routeTarget: "workbench_entry",
        authorizedEntryIds: ["risk"],
        currentEntryId: "risk",
        handoffReasonSummary: null,
      },
    });
    seedSession({ roles: ["RISK"] });

    const { default: router, __resetRouterGuardStateForTests } = await loadRouterModule();
    __resetRouterGuardStateForTests();

    await router.push("/home");

    expect(router.currentRoute.value.name).toBe("controlled-handoff");
  });

  it("routes unauthorized compliance deep links to controlled handoff", async () => {
    mockedAuthApi.fetchSessionContinuity.mockResolvedValue({
      continuityState: "restorable_session",
      returnTargetState: "target_still_authorized",
      postAuthRoute: {
        routeTarget: "workbench_entry",
        authorizedEntryIds: ["operations", "risk"],
        currentEntryId: "operations",
        handoffReasonSummary: null,
      },
    });
    seedSession();

    const { default: router, __resetRouterGuardStateForTests } = await loadRouterModule();
    __resetRouterGuardStateForTests();

    await router.push("/compliance/outbox");

    expect(router.currentRoute.value.name).toBe("controlled-handoff");
  });

  it("allows risk and compliance deep links when entries are authorized", async () => {
    mockedAuthApi.fetchSessionContinuity.mockResolvedValue({
      continuityState: "restorable_session",
      returnTargetState: "target_still_authorized",
      postAuthRoute: {
        routeTarget: "workbench_entry",
        authorizedEntryIds: ["operations", "risk", "compliance"],
        currentEntryId: "operations",
        handoffReasonSummary: null,
      },
    });
    seedSession();

    const { default: router, __resetRouterGuardStateForTests } = await loadRouterModule();
    __resetRouterGuardStateForTests();

    await router.push("/risk/outbox");
    expect(router.currentRoute.value.name).toBe("risk-outbox");

    await router.push("/risk/strategy/rules");
    expect(router.currentRoute.value.name).toBe("risk-strategy-rules");

    await router.push("/risk/strategy/effectiveness");
    expect(router.currentRoute.value.name).toBe("risk-strategy-effectiveness");

    await router.push("/risk/strategy/reviews");
    expect(router.currentRoute.value.name).toBe("risk-strategy-reviews");

    await router.push("/risk/strategy/appetite");
    expect(router.currentRoute.value.name).toBe("risk-strategy-appetite");

    await router.push("/compliance/cases/TK-7");
    expect(router.currentRoute.value.name).toBe("compliance-case-detail");
  });

  it("allows Travel Rule specialist routes but blocks supervisor-only configuration", async () => {
    mockedAuthApi.fetchSessionContinuity.mockResolvedValue({
      continuityState: "restorable_session",
      returnTargetState: "target_still_authorized",
      postAuthRoute: {
        routeTarget: "workbench_entry",
        authorizedEntryIds: ["compliance"],
        currentEntryId: "compliance",
        handoffReasonSummary: null,
      },
    });
    seedSession({ roles: ["COMPLIANCE_REVIEWER"] });

    const { default: router, __resetRouterGuardStateForTests } = await loadRouterModule();
    __resetRouterGuardStateForTests();

    await router.push("/compliance/travel-rule/workbench");
    expect(router.currentRoute.value.name).toBe("travel-rule-workbench");

    await router.push("/compliance/travel-rule/exchange-status");
    expect(router.currentRoute.value.name).toBe("travel-rule-exchange-status");

    await router.push("/compliance/travel-rule/configuration");
    expect(router.currentRoute.value.name).toBe("controlled-handoff");
  });

  it("keeps existing Compliance role as Travel Rule specialist access", async () => {
    mockedAuthApi.fetchSessionContinuity.mockResolvedValue({
      continuityState: "restorable_session",
      returnTargetState: "target_still_authorized",
      postAuthRoute: {
        routeTarget: "workbench_entry",
        authorizedEntryIds: ["compliance"],
        currentEntryId: "compliance",
        handoffReasonSummary: null,
      },
    });
    seedSession({ roles: ["COMPLIANCE"] });

    const { default: router, __resetRouterGuardStateForTests } = await loadRouterModule();
    __resetRouterGuardStateForTests();

    await router.push("/compliance/travel-rule/workbench");
    expect(router.currentRoute.value.name).toBe("travel-rule-workbench");

    await router.push("/compliance/travel-rule/configuration");
    expect(router.currentRoute.value.name).toBe("controlled-handoff");
  });

  it("allows Travel Rule supervisor configuration route", async () => {
    mockedAuthApi.fetchSessionContinuity.mockResolvedValue({
      continuityState: "restorable_session",
      returnTargetState: "target_still_authorized",
      postAuthRoute: {
        routeTarget: "workbench_entry",
        authorizedEntryIds: ["compliance"],
        currentEntryId: "compliance",
        handoffReasonSummary: null,
      },
    });
    seedSession({ roles: ["COMPLIANCE_SUPERVISOR"] });

    const { default: router, __resetRouterGuardStateForTests } = await loadRouterModule();
    __resetRouterGuardStateForTests();

    await router.push("/compliance/travel-rule/configuration");

    expect(router.currentRoute.value.name).toBe("travel-rule-configuration");
  });

  it("allows employee-management access when system administration entry is authorized", async () => {
    mockedAuthApi.fetchSessionContinuity.mockResolvedValue({
      continuityState: "restorable_session",
      returnTargetState: "target_still_authorized",
      postAuthRoute: {
        routeTarget: "workbench_entry",
        authorizedEntryIds: ["operations", "system_administration"],
        currentEntryId: "operations",
        handoffReasonSummary: null,
      },
    });
    seedSession();

    const { default: router, __resetRouterGuardStateForTests } = await loadRouterModule();
    __resetRouterGuardStateForTests();

    await router.push("/system/employees");

    expect(router.currentRoute.value.name).toBe("employee-management");
  });

  it("allows system-monitor access when system administration entry is authorized", async () => {
    mockedAuthApi.fetchSessionContinuity.mockResolvedValue({
      continuityState: "restorable_session",
      returnTargetState: "target_still_authorized",
      postAuthRoute: {
        routeTarget: "workbench_entry",
        authorizedEntryIds: ["system_administration"],
        currentEntryId: "system_administration",
        handoffReasonSummary: null,
      },
    });
    seedSession();

    const { default: router, __resetRouterGuardStateForTests } = await loadRouterModule();
    __resetRouterGuardStateForTests();

    await router.push("/system/monitor");

    expect(router.currentRoute.value.name).toBe("system-monitor");
  });

  it("allows system-monitor service job deep link when system administration entry is authorized", async () => {
    mockedAuthApi.fetchSessionContinuity.mockResolvedValue({
      continuityState: "restorable_session",
      returnTargetState: "target_still_authorized",
      postAuthRoute: {
        routeTarget: "workbench_entry",
        authorizedEntryIds: ["system_administration"],
        currentEntryId: "system_administration",
        handoffReasonSummary: null,
      },
    });
    seedSession();

    const { default: router, __resetRouterGuardStateForTests } = await loadRouterModule();
    __resetRouterGuardStateForTests();

    await router.push("/system/monitor/service-jobs?tab=jobs&status=degraded&source_status=degraded");

    expect(router.currentRoute.value.name).toBe("system-monitor-service-jobs");
  });

  it("allows system-monitor integration and signal deep links when system administration entry is authorized", async () => {
    mockedAuthApi.fetchSessionContinuity.mockResolvedValue({
      continuityState: "restorable_session",
      returnTargetState: "target_still_authorized",
      postAuthRoute: {
        routeTarget: "workbench_entry",
        authorizedEntryIds: ["system_administration"],
        currentEntryId: "system_administration",
        handoffReasonSummary: null,
      },
    });
    seedSession();

    const { default: router, __resetRouterGuardStateForTests } = await loadRouterModule();
    __resetRouterGuardStateForTests();

    await router.push("/system/monitor/integrations?integration_type=provider&source_status=stale");
    expect(router.currentRoute.value.name).toBe("system-monitor-integrations");

    await router.push("/system/monitor/signals?severity=major&affected_area=integrations");
    expect(router.currentRoute.value.name).toBe("system-monitor-signals");
  });

  it("allows administrator role to keep full entry access after route merge", async () => {
    mockedAuthApi.fetchSessionContinuity.mockResolvedValue({
      continuityState: "restorable_session",
      returnTargetState: "target_still_authorized",
      postAuthRoute: {
        routeTarget: "workbench_entry",
        authorizedEntryIds: ["system_administration"],
        currentEntryId: "system_administration",
        handoffReasonSummary: null,
      },
    });
    seedSession({ roles: ["ADMIN"] });

    const { default: router, __resetRouterGuardStateForTests } = await loadRouterModule();
    __resetRouterGuardStateForTests();

    await router.push("/risk/strategy/rules");

    expect(router.currentRoute.value.name).toBe("risk-strategy-rules");
  });
});
