export type TravelRuleRole = "specialist" | "supervisor";

export type TravelRuleLifecycleStatus =
  | "TRIGGERED"
  | "EXCHANGING"
  | "PENDING_REVIEW"
  | "REVIEWED"
  | "CLEARED"
  | "BLOCKED"
  | "CLOSED"
  | "EXCEPTION";

export type TravelRuleDecisionStatus = "PENDING" | "CLEARED" | "BLOCKED" | "NEED_SUPPLEMENT";
export type TravelRuleExchangeStatus = "SENDING" | "DELIVERED" | "ACKNOWLEDGED" | "EXCEPTION" | "TIMEOUT";

export interface TravelRuleProviderNeutralError {
  semanticCode: "provider_unavailable";
  httpStatus: 503;
  message: string;
}

const SPECIALIST_ROLES = new Set(["COMPLIANCE", "COMPLIANCE_REVIEWER", "COMPLIANCE_SUPERVISOR", "SYSTEM_OWNER", "ADMIN"]);
const SUPERVISOR_ROLES = new Set(["COMPLIANCE_SUPERVISOR", "SYSTEM_OWNER", "ADMIN"]);
const LIFECYCLE_STATUSES = new Set<TravelRuleLifecycleStatus>([
  "TRIGGERED",
  "EXCHANGING",
  "PENDING_REVIEW",
  "REVIEWED",
  "CLEARED",
  "BLOCKED",
  "CLOSED",
  "EXCEPTION",
]);
const DECISION_STATUSES = new Set<TravelRuleDecisionStatus>(["PENDING", "CLEARED", "BLOCKED", "NEED_SUPPLEMENT"]);
const EXCHANGE_STATUSES = new Set<TravelRuleExchangeStatus>(["SENDING", "DELIVERED", "ACKNOWLEDGED", "EXCEPTION", "TIMEOUT"]);

export function hasTravelRuleRole(roles: readonly string[] | undefined | null, requiredRole: TravelRuleRole): boolean {
  const allowedRoles = requiredRole === "supervisor" ? SUPERVISOR_ROLES : SPECIALIST_ROLES;
  return roles?.some((role) => allowedRoles.has(role)) ?? false;
}

export function isTravelRuleLifecycleStatus(value: string): value is TravelRuleLifecycleStatus {
  return LIFECYCLE_STATUSES.has(value as TravelRuleLifecycleStatus);
}

export function isTravelRuleDecisionStatus(value: string): value is TravelRuleDecisionStatus {
  return DECISION_STATUSES.has(value as TravelRuleDecisionStatus);
}

export function isTravelRuleExchangeStatus(value: string): value is TravelRuleExchangeStatus {
  return EXCHANGE_STATUSES.has(value as TravelRuleExchangeStatus);
}

export function canDecisionTriggerFundsExecution(value: TravelRuleDecisionStatus): false {
  if (!isTravelRuleDecisionStatus(value)) {
    throw new Error("validation_error: invalid Travel Rule decision_status");
  }
  return false;
}

export function providerUnavailableError(): TravelRuleProviderNeutralError {
  return {
    semanticCode: "provider_unavailable",
    httpStatus: 503,
    message: "Travel Rule provider is temporarily unavailable.",
  };
}
