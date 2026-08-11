import { createRouter, createWebHistory, type RouteRecordRaw } from "vue-router";
import {
  clearPendingAuthDestination,
  consumePendingAuthDestination,
  fetchSessionContinuity,
  peekPendingAuthDestination,
  stagePendingReturnTarget,
} from "@/api/auth";
import { mergeWorkbenchPostAuthRoute } from "@/features/workbench/workbenchEntry";
import { hasTravelRuleRole, type TravelRuleRole } from "@/features/compliance/travelRuleFoundation";
import { useAuthBootstrapStore } from "@/stores/authBootstrap";
import { useSessionStore } from "@/stores/session";
import { useUiStore } from "@/stores/ui";

const LoginPage = () => import("@/pages/auth/LoginPage.vue");
const MfaSetupPage = () => import("@/pages/auth/MfaSetupPage.vue");
const MfaChallengePage = () => import("@/pages/auth/MfaChallengePage.vue");
const StrongAuthGatePage = () => import("@/pages/auth/StrongAuthGatePage.vue");
const FirstActivationPage = () => import("@/pages/auth/FirstActivationPage.vue");
const ControlledHandoffPage = () => import("@/features/auth/ControlledHandoffPage.vue");
const SessionRegateStartBridge = () => import("@/features/auth/SessionRegateStartBridge.vue");
const HomePage = () => import("@/pages/ops/OpsHome.vue");
const MerchantListPage = () => import("@/pages/ops/OpsMerchantList.vue");
const MerchantDetailPage = () => import("@/pages/ops/OpsMerchantDetail.vue");
const MessageNotificationPage = () => import("@/pages/ops/OpsMessageNotification.vue");
const KybWorkbenchPage = () => import("@/pages/onboarding/KybWorkbenchPage.vue");
const KybCaseDetailPage = () => import("@/pages/onboarding/KybCaseDetailPage.vue");
const TicketQueuePage = () => import("@/pages/tickets/TicketQueuePage.vue");
const TicketDetailPage = () => import("@/pages/tickets/TicketDetailPage.vue");
const RiskQueuePage = () => import("@/pages/risk/RiskQueuePage.vue");
const RiskCaseDetailPage = () => import("@/pages/risk/RiskCaseDetailPage.vue");
const RiskOutboxPage = () => import("@/pages/risk/RiskOutboxPage.vue");
const RiskRuleManagementPage = () => import("@/pages/risk/RiskRuleManagementPage.vue");
const RiskEffectivenessAnalysisPage = () => import("@/pages/risk/RiskEffectivenessAnalysisPage.vue");
const RiskProfileAppetitePage = () => import("@/pages/risk/RiskProfileAppetitePage.vue");
const ComplianceQueuePage = () => import("@/pages/compliance/ComplianceQueuePage.vue");
const ComplianceCaseDetailPage = () => import("@/pages/compliance/ComplianceCaseDetailPage.vue");
const ComplianceOutboxPage = () => import("@/pages/compliance/ComplianceOutboxPage.vue");
const TravelRulePage = () => import("@/pages/compliance/TravelRulePage.vue");
const PrototypePlaceholderPage = () => import("@/pages/placeholder/PrototypePlaceholderPage.vue");
const OpsOnboardingListPage = () => import("@/pages/ops/OpsOnboardingList.vue");
const OpsOnboardingDetailPage = () => import("@/pages/ops/OpsOnboardingDetail.vue");
const GasOperationsPage = () => import("@/pages/ops/gas/GasOperationsPage.vue");
const GasAccountDetailPage = () => import("@/pages/ops/gas/GasAccountDetailPage.vue");
const FeeMonitorPage = () => import("@/pages/ops/fee/FeeMonitorPage.vue");
const MerchantFeeMonitorPage = () => import("@/pages/ops/fee/MerchantFeeMonitorPage.vue");
const PersonalCenterPage = () => import("@/pages/system/PersonalCenterPage.vue");
const EmployeeManagementPage = () => import("@/pages/system/EmployeeManagementPage.vue");
const SystemMonitorPage = () => import("@/pages/system/SystemMonitorPage.vue");
const SystemMonitorIntegrationHealthPage = () => import("@/pages/system/SystemMonitorIntegrationHealthPage.vue");
const SystemMonitorIncidentSignalsPage = () => import("@/pages/system/SystemMonitorIncidentSignalsPage.vue");
const SystemMonitorServiceJobStatusPage = () => import("@/pages/system/SystemMonitorServiceJobStatusPage.vue");

declare module "vue-router" {
  interface RouteMeta {
    requiresAuth?: boolean;
    requiresMfaVerified?: boolean;
    guestOnly?: boolean;
    skipContinuityCheck?: boolean;
    requiredEntryId?: "operations" | "risk" | "compliance" | "audit" | "system_administration";
    requiredTravelRuleRole?: TravelRuleRole;
    title?: string;
    subtitle?: string;
    description?: string;
  }
}

let continuityChecked = false;

const routes: RouteRecordRaw[] = [
  {
    path: "/",
    redirect: "/home"
  },
  {
    path: "/login",
    name: "login",
    component: LoginPage,
    meta: {
      guestOnly: true,
      title: "Sign in",
      subtitle: "Access",
      description: "Sign in to the operations workspace and continue into the Admin Portal."
    }
  },
  {
    path: "/auth/mfa/setup",
    name: "mfa-setup",
    component: MfaSetupPage,
    meta: {
      guestOnly: true,
      title: "MFA setup",
      subtitle: "Security",
      description: "Register a TOTP authenticator before entering the operations workspace."
    }
  },
  {
    path: "/auth/mfa/challenge",
    name: "mfa-challenge",
    component: MfaChallengePage,
    meta: {
      guestOnly: true,
      title: "MFA challenge",
      subtitle: "Security",
      description: "Confirm the current sign-in with a TOTP code before entering the workspace."
    }
  },
  {
    path: "/auth/strong-auth/gate",
    name: "strong-auth-gate",
    component: StrongAuthGatePage,
    meta: {
      guestOnly: true,
      title: "Strong authentication",
      subtitle: "Security",
      description: "Complete strong-auth verification with TOTP or recovery code before entering the workspace."
    }
  },
  {
    path: "/activation",
    redirect: (to) => ({
      name: "first-activation",
      query: to.query,
    }),
  },
  {
    path: "/auth/first-activation",
    name: "first-activation",
    component: FirstActivationPage,
    meta: {
      guestOnly: true,
      skipContinuityCheck: true,
      title: "First activation",
      subtitle: "Access",
      description: "Complete first password, authenticator, recovery code, and recommended passkey setup before formal sign-in."
    }
  },
  {
    path: "/auth/controlled-handoff",
    name: "controlled-handoff",
    component: ControlledHandoffPage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      title: "Controlled handoff",
      subtitle: "Access",
      description: "Review your verified access state and continue into Personal Center while default entry is unavailable."
    }
  },
  {
    path: "/auth/session-regate/start",
    name: "session-regate-start",
    component: SessionRegateStartBridge,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      skipContinuityCheck: true,
      title: "Security verification",
      subtitle: "Access",
      description: "Start a controlled strong-auth challenge before continuing a protected action."
    }
  },
  {
    path: "/home",
    name: "home",
    component: HomePage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      requiredEntryId: "operations",
      title: "Operations Home",
      subtitle: "Operations",
      description: "Review merchant lifecycle summary, priority todos, and route to onboarding or merchant management."
    }
  },
  {
    path: "/merchants",
    name: "merchant-list",
    component: MerchantListPage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      requiredEntryId: "operations",
      title: "Merchants",
      subtitle: "Operations",
      description: "Query onboarded merchants, inspect operating posture, and review merchant-level trace."
    }
  },
  {
    path: "/merchants/:merchantId",
    name: "merchant-detail",
    component: MerchantDetailPage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      requiredEntryId: "operations",
      title: "Merchant detail",
      subtitle: "Operations",
      description: "Review onboarded merchant context, operation timeline, group record, and notification history."
    }
  },
  {
    path: "/merchant-notifications",
    name: "merchant-notifications",
    component: MessageNotificationPage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      requiredEntryId: "operations",
      title: "Merchant Notifications",
      subtitle: "Operations",
      description: "Review merchant notification history produced by Merchant Management."
    }
  },
  {
    path: "/business-analytics",
    name: "business-analytics",
    component: PrototypePlaceholderPage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      requiredEntryId: "operations",
      title: "Business Analytics",
      subtitle: "Operations",
      description: "Reserved operations analytics surface from the prototype navigation."
    }
  },
  {
    path: "/service-quality",
    name: "service-quality",
    component: PrototypePlaceholderPage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      requiredEntryId: "operations",
      title: "Service Quality",
      subtitle: "Operations",
      description: "Reserved operations service quality surface from the prototype navigation."
    }
  },
  {
    path: "/gas-operations",
    name: "gas-operations",
    component: GasOperationsPage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      requiredEntryId: "operations",
      title: "Gas Operations",
      subtitle: "Operations",
      description: "Review merchant gas source readiness, health scaffolding, and configuration capability boundaries."
    }
  },
  {
    path: "/gas-operations/consumption-ledger",
    name: "gas-consumption-ledger",
    component: GasOperationsPage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      requiredEntryId: "operations",
      title: "Gas Consumption Ledger",
      subtitle: "Operations",
      description: "Review merchant gas consumption events and source-backed transaction cost evidence."
    }
  },
  {
    path: "/gas-operations/auto-top-up-records",
    name: "gas-auto-top-up-records",
    component: GasOperationsPage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      requiredEntryId: "operations",
      title: "Gas Auto Top-up Records",
      subtitle: "Operations",
      description: "Review gas fulfillment orders, fulfillment records, and stale top-up operational signals."
    }
  },
  {
    path: "/gas-operations/configuration-guardrails",
    name: "gas-configuration-guardrails",
    component: GasOperationsPage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      requiredEntryId: "operations",
      title: "Gas Configuration Guardrails",
      subtitle: "Operations",
      description: "Review and update gas threshold configuration through guarded operations controls."
    }
  },
  {
    path: "/gas-operations/accounts",
    name: "gas-account-detail",
    component: GasAccountDetailPage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      requiredEntryId: "operations",
      title: "Gas Account Detail",
      subtitle: "Operations",
      description: "Review gas account detail, consumption ledger, and auto top-up records."
    }
  },
  {
    path: "/fee-monitor",
    name: "fee-monitor",
    component: FeeMonitorPage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      requiredEntryId: "operations",
      title: "Fee Monitor",
      subtitle: "Operations",
      description: "Review platform fee collection, merchant ranking, daily breakdown, and configure gas fee parameters."
    }
  },
  {
    path: "/fee-monitor/merchant/:merchantEcode",
    name: "merchant-fee-monitor",
    component: MerchantFeeMonitorPage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      requiredEntryId: "operations",
      title: "Merchant Fee Detail",
      subtitle: "Operations",
      description: "Review merchant fee detail, daily breakdown, and native coin consumption."
    }
  },
  {
    path: "/kyb",
    name: "kyb-workbench",
    component: KybWorkbenchPage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      requiredEntryId: "operations",
      title: "Onboarding",
      subtitle: "Operations",
      description: "Process onboarding case and task queues, filter execution lanes, and move into detail."
    }
  },
  {
    path: "/kyb/cases/:caseId",
    name: "kyb-case-detail",
    component: KybCaseDetailPage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      requiredEntryId: "operations",
      title: "Onboarding",
      subtitle: "Operations",
      description: "Review the current onboarding package, decide next action, and inspect trace context."
    }
  },
  {
    path: "/tickets",
    name: "ticket-queue",
    component: TicketQueuePage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      requiredEntryId: "operations",
      title: "Ticket References",
      subtitle: "Operations",
      description: "Open TK-001 ticket references linked from onboarding and merchant operations surfaces."
    }
  },
  {
    path: "/tickets/:ticketId",
    name: "ticket-detail",
    component: TicketDetailPage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      requiredEntryId: "operations",
      title: "Ticket Detail",
      subtitle: "Operations",
      description: "Review the TK-001 ticket detail linked from an operations workflow."
    }
  },
  {
    path: "/risk",
    name: "risk-queue",
    component: RiskQueuePage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      title: "Risk Queue",
      subtitle: "Risk",
      requiredEntryId: "risk",
      description: "Review RISK_CASE_REVIEW ticket-shell cases with ML-006 risk projection context."
    }
  },
  {
    path: "/risk/cases/:ticketId",
    name: "risk-case-detail",
    component: RiskCaseDetailPage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      title: "Risk Case Detail",
      subtitle: "Risk",
      requiredEntryId: "risk",
      description: "Review TK-001 ticket shell and ML-006 risk projection detail separately."
    }
  },
  {
    path: "/risk/outbox",
    name: "risk-outbox",
    component: RiskOutboxPage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      title: "Risk Outbox",
      subtitle: "Risk",
      requiredEntryId: "risk",
      description: "Review read-only ML-006 risk adjudication and escalation notifications."
    }
  },
  {
    path: "/risk/strategy/rules",
    name: "risk-strategy-rules",
    component: RiskRuleManagementPage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      title: "Rule Governance",
      subtitle: "Risk",
      requiredEntryId: "risk",
      description: "Draft, test, and prepare ML-006 P1 strategy rules for review."
    }
  },
  {
    path: "/risk/strategy/effectiveness",
    name: "risk-strategy-effectiveness",
    component: RiskEffectivenessAnalysisPage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      title: "Risk Effectiveness Analysis",
      subtitle: "Risk",
      requiredEntryId: "risk",
      description: "Review ML-006 P1 rule effectiveness and threshold simulation."
    }
  },
  {
    path: "/risk/strategy/reviews",
    name: "risk-strategy-reviews",
    component: RiskRuleManagementPage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      title: "Rule Governance - Review Tickets",
      subtitle: "Risk",
      requiredEntryId: "risk",
      description: "Review ML-006 P1 strategy changes and track compliance/go-live readiness."
    }
  },
  {
    path: "/risk/strategy/appetite",
    name: "risk-strategy-appetite",
    component: RiskProfileAppetitePage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      title: "Risk Profile & Appetite",
      subtitle: "Risk",
      requiredEntryId: "risk",
      description: "Review merchant risk profiles and manage risk appetite dual confirmation."
    }
  },
  {
    path: "/compliance",
    name: "compliance-queue",
    component: ComplianceQueuePage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      title: "Compliance Queue",
      subtitle: "Compliance",
      requiredEntryId: "compliance",
      description: "Review COMPLIANCE_RULE_REVIEW and COMPLIANCE_RISK_ESCALATION ticket-shell cases with ML-007 compliance projections."
    }
  },
  {
    path: "/compliance/cases/:ticketId",
    name: "compliance-case-detail",
    component: ComplianceCaseDetailPage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      title: "Compliance Case Detail",
      subtitle: "Compliance",
      requiredEntryId: "compliance",
      description: "Review TK-001 ticket shell and ML-007 compliance projection detail separately."
    }
  },
  {
    path: "/compliance/outbox",
    name: "compliance-outbox",
    component: ComplianceOutboxPage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      title: "Compliance Outbox",
      subtitle: "Compliance",
      requiredEntryId: "compliance",
      description: "Review read-only ML-007 compliance final decision and execution notifications."
    }
  },
  {
    path: "/compliance/travel-rule/workbench",
    name: "travel-rule-workbench",
    component: TravelRulePage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      title: "Travel Rule Workbench",
      subtitle: "Compliance",
      requiredEntryId: "compliance",
      requiredTravelRuleRole: "specialist",
      description: "Review Travel Rule exception cases backed by the ML-007 P1 read-only facade."
    }
  },
  {
    path: "/compliance/travel-rule/exchange-status",
    name: "travel-rule-exchange-status",
    component: TravelRulePage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      title: "Travel Rule Exchange & Evidence",
      subtitle: "Compliance",
      requiredEntryId: "compliance",
      requiredTravelRuleRole: "specialist",
      description: "Review Travel Rule exchange and evidence ledger backed by the ML-007 P1 read-only facade."
    }
  },
  {
    path: "/compliance/travel-rule/configuration",
    name: "travel-rule-configuration",
    component: TravelRulePage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      title: "Travel Rule Configuration",
      subtitle: "Compliance",
      requiredEntryId: "compliance",
      requiredTravelRuleRole: "supervisor",
      description: "Review Travel Rule configuration backed by the ML-007 P1 read-only facade."
    }
  },
  {
    path: "/audit/trail-query",
    name: "audit-trail-query",
    component: PrototypePlaceholderPage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      requiredEntryId: "audit",
      title: "Audit Trail Query",
      subtitle: "Audit",
      description: "Reserved audit trail query surface from the prototype navigation."
    }
  },
  {
    path: "/audit/supervision-dashboard",
    name: "audit-supervision-dashboard",
    component: PrototypePlaceholderPage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      requiredEntryId: "audit",
      title: "Supervision Dashboard",
      subtitle: "Audit",
      description: "Reserved audit supervision dashboard from the prototype navigation."
    }
  },
  {
    path: "/audit/export",
    name: "audit-log-export",
    component: PrototypePlaceholderPage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      requiredEntryId: "audit",
      title: "Export",
      subtitle: "Audit",
      description: "Reserved audit export surface from the prototype navigation."
    }
  },
  {
    path: "/audit/plan-management",
    name: "audit-plan-management",
    component: PrototypePlaceholderPage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      requiredEntryId: "audit",
      title: "Audit Plan",
      subtitle: "Audit",
      description: "Reserved audit plan surface from the prototype navigation."
    }
  },
  {
    path: "/audit/finding-remediation",
    name: "audit-finding-remediation",
    component: PrototypePlaceholderPage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      requiredEntryId: "audit",
      title: "Audit Finding",
      subtitle: "Audit",
      description: "Reserved audit finding surface from the prototype navigation."
    }
  },
  {
    path: "/audit/regulatory-report",
    name: "audit-regulatory-report",
    component: PrototypePlaceholderPage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      requiredEntryId: "audit",
      title: "Regulatory Report",
      subtitle: "Audit",
      description: "Reserved regulatory report surface from the prototype navigation."
    }
  },
  {
    path: "/onboarding",
    name: "ops-onboarding-list",
    component: OpsOnboardingListPage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      requiredEntryId: "operations",
      title: "Merchant Onboarding",
      subtitle: "Operations",
      description: "Review merchant onboarding applications, blockers, supplement follow-up, and ticket context."
    }
  },
  {
    path: "/onboarding/:applicationId",
    name: "ops-onboarding-detail",
    component: OpsOnboardingDetailPage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      requiredEntryId: "operations",
      title: "Onboarding Detail",
      subtitle: "Operations",
      description: "Review onboarding workflow state, blocker signal, ticket context, communication timeline, and handoff trace."
    }
  },
  {
    path: "/personal-center",
    name: "personal-center",
    component: PersonalCenterPage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      title: "Personal Center",
      subtitle: "Account",
      description: "Manage your personal security posture, fallback credentials, and active sessions."
    }
  },
  {
    path: "/security",
    redirect: "/personal-center",
  },
  {
    path: "/system/employees",
    name: "employee-management",
    component: EmployeeManagementPage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      requiredEntryId: "system_administration",
      title: "Employee Management",
      subtitle: "System Administration",
      description: "Create employees, reissue first activation, enable or disable accounts, and submit initial access review."
    }
  },
  {
    path: "/system/monitor",
    name: "system-monitor",
    component: SystemMonitorPage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      requiredEntryId: "system_administration",
      title: "System Monitor",
      subtitle: "System Administration",
      description: "Review read-only System Monitor source availability, runtime posture, and investigation routing."
    }
  },
  {
    path: "/system/monitor/service-jobs",
    name: "system-monitor-service-jobs",
    component: SystemMonitorServiceJobStatusPage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      requiredEntryId: "system_administration",
      title: "Service And Job Status",
      subtitle: "System Administration",
      description: "Review read-only service, scheduled job, and background task posture."
    }
  },
  {
    path: "/system/monitor/integrations",
    name: "system-monitor-integrations",
    component: SystemMonitorIntegrationHealthPage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      requiredEntryId: "system_administration",
      title: "Integration Health",
      subtitle: "System Administration",
      description: "Review read-only integration and dependency posture."
    }
  },
  {
    path: "/system/monitor/signals",
    name: "system-monitor-signals",
    component: SystemMonitorIncidentSignalsPage,
    meta: {
      requiresAuth: true,
      requiresMfaVerified: true,
      requiredEntryId: "system_administration",
      title: "Incident Signals",
      subtitle: "System Administration",
      description: "Review read-only degraded, stale, unknown, and unavailable operating signals."
    }
  }
];

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes
});

router.beforeEach((to) => {
  const sessionStore = useSessionStore();
  const bootstrapStore = useAuthBootstrapStore();
  const uiStore = useUiStore();
  sessionStore.rehydrate();
  bootstrapStore.rehydrate();

  const isLegacyMfaRoute = to.name === "mfa-setup" || to.name === "mfa-challenge";
  const isStrongAuthRoute = to.name === "strong-auth-gate";
  const pendingDestination = peekPendingAuthDestination();

  if (sessionStore.isAuthenticated && pendingDestination && to.name === "home") {
    continuityChecked = true;
    consumePendingAuthDestination();
    if (!hasRequiredEntryAccess(to.meta.requiredEntryId, pendingDestination.postAuthRoute)) {
      return { name: "controlled-handoff" };
    }
    return resolvePendingDestination(pendingDestination);
  }

  if (sessionStore.isAuthenticated) {
    if (bootstrapStore.postAuthRoute && !hasRequiredEntryAccess(to.meta.requiredEntryId, bootstrapStore.postAuthRoute)) {
      return { name: "controlled-handoff" };
    }
    if (!hasRequiredTravelRuleRole(to.meta.requiredTravelRuleRole, sessionStore.session?.user.roles)) {
      return { name: "controlled-handoff" };
    }

    if (bootstrapStore.hasStrongAuth && !isStrongAuthRoute) {
      return { path: bootstrapStore.strongAuthRouteTarget };
    }

    if (
      to.meta.requiresAuth
      && !to.meta.skipContinuityCheck
      && !continuityChecked
      && !pendingDestination
    ) {
      continuityChecked = true;
      return fetchSessionContinuity(to.fullPath === "/home" ? null : to.fullPath)
        .then((result) => {
          switch (result.continuityState) {
            case "restorable_session":
              {
                const mergedPostAuthRoute = mergeWorkbenchPostAuthRoute(
                  result.postAuthRoute ?? null,
                  sessionStore.session?.user.roles ?? [],
                );
                bootstrapStore.setPostAuthRoute(mergedPostAuthRoute);
                if (mergedPostAuthRoute.routeTarget === "controlled_handoff") {
                  return { name: "controlled-handoff" };
                }
                if (!hasRequiredEntryAccess(to.meta.requiredEntryId, mergedPostAuthRoute)) {
                  return { name: "controlled-handoff" };
                }
                if (!hasRequiredTravelRuleRole(to.meta.requiredTravelRuleRole, sessionStore.session?.user.roles)) {
                  return { name: "controlled-handoff" };
                }
              }
              if (result.returnTargetState === "target_invalid" || result.returnTargetState === "target_permission_lost") {
                return { name: "controlled-handoff" };
              }
              return true;
            case "expired_reauth_required":
            case "no_active_session":
              sessionStore.clearSession();
              bootstrapStore.clearStrongAuth();
              bootstrapStore.clearPending();
              clearPendingAuthDestination();
              uiStore.showToast("info", "Sign in required", result.reentryReason?.message || "Sign in again to continue.");
              return { name: "login" };
            case "regate_required":
              if (result.returnTargetState === "target_still_authorized" && to.fullPath !== "/home") {
                stagePendingReturnTarget(to.fullPath);
              } else if (result.returnTargetState === "target_invalid" || result.returnTargetState === "target_permission_lost") {
                stagePendingReturnTarget("/auth/controlled-handoff");
              } else {
                stagePendingReturnTarget(null);
              }
              bootstrapStore.setStrongAuth({
                clearanceToken: result.clearanceToken || "",
                clearanceState: "strong_auth_challenge_required",
                displayNameOrEmail: sessionStore.session?.user.username || sessionStore.session?.user.email || "Internal employee",
                identifiedEmail: sessionStore.session?.user.email || "",
                primaryFactorMode: "passkey_preferred",
                fallbackFactorMode: "password_then_totp_or_recovery",
                challengePlan: {
                  primaryChallenge: "totp",
                  recoveryAllowed: true,
                },
                verificationReason: result.verificationReason,
                inlineErrorMessage: "",
                totpChallengeState: "ready",
                recoveryModeState: "totp_primary",
              });
              uiStore.showToast("info", "Verification required", result.verificationReason?.message || "Complete strong authentication to continue.");
              return { name: "strong-auth-gate" };
            default:
              return true;
          }
        })
        .catch(() => {
          sessionStore.clearSession();
          bootstrapStore.clearStrongAuth();
          bootstrapStore.clearPending();
          clearPendingAuthDestination();
          uiStore.showToast("error", "Session unavailable", "Sign in again to continue.");
          return { name: "login" };
        });
    }

    if (to.meta.guestOnly) {
      if (isStrongAuthRoute && bootstrapStore.hasStrongAuth) {
        return true;
      }
      return { name: "home" };
    }
    return true;
  }

  if (bootstrapStore.hasStrongAuth) {
    if (isLegacyMfaRoute) {
      return { path: bootstrapStore.strongAuthRouteTarget };
    }
    if (!isStrongAuthRoute) {
      return { path: bootstrapStore.strongAuthRouteTarget };
    }
    return true;
  }

  if (bootstrapStore.hasPendingMfa) {
    bootstrapStore.clearPending();
    return to.meta.requiresAuth || isLegacyMfaRoute || isStrongAuthRoute
      ? { name: "login" }
      : true;
  }

  if (isLegacyMfaRoute || isStrongAuthRoute) {
    return { name: "login" };
  }

  if (to.meta.requiresAuth) {
    return { name: "login" };
  }

  return true;
});

router.afterEach((to) => {
  document.title = `${to.meta.title || "Admin"} - Cregis Custody Admin Portal`;
});

export default router;

function resolvePendingDestination(pendingDestination: NonNullable<ReturnType<typeof peekPendingAuthDestination>>) {
  if (pendingDestination.postAuthRoute.routeTarget === "controlled_handoff") {
    return { name: "controlled-handoff" };
  }
  if (pendingDestination.returnTarget && pendingDestination.returnTarget !== "/home") {
    return pendingDestination.returnTarget;
  }
  return true;
}

export function __resetRouterGuardStateForTests(): void {
  continuityChecked = false;
}

type MaybePostAuthRoute = ReturnType<typeof useAuthBootstrapStore>["postAuthRoute"];

function hasRequiredEntryAccess(requiredEntryId: string | undefined, postAuthRoute: MaybePostAuthRoute): boolean {
  if (!requiredEntryId) {
    return true;
  }
  return Array.isArray(postAuthRoute?.authorizedEntryIds)
    && postAuthRoute.authorizedEntryIds.includes(requiredEntryId);
}

function hasRequiredTravelRuleRole(requiredRole: TravelRuleRole | undefined, roles: readonly string[] | undefined): boolean {
  if (!requiredRole) {
    return true;
  }
  return hasTravelRuleRole(roles, requiredRole);
}
