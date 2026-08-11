export type RiskStrategyAction =
  | "read_strategy"
  | "edit_rule_draft"
  | "run_rule_test"
  | "submit_rule_review"
  | "review_strategy_change"
  | "submit_compliance_review"
  | "confirm_go_live"
  | "submit_risk_appetite"
  | "confirm_risk_appetite";

const STRATEGIST_ROLES = new Set(["RISK_STRATEGIST"]);
const MANAGER_ROLES = new Set(["RISK_MANAGER", "SYSTEM_OWNER", "ADMIN"]);
const P0_DISPOSITION_ACTIONS = new Set(["hold", "release", "block", "escalate", "escalate_to_compliance"]);

export function canUseRiskStrategyAction(roles: string[], action: RiskStrategyAction): boolean {
  if (action === "read_strategy") {
    return isRiskStrategist(roles) || isRiskManager(roles);
  }
  if (["edit_rule_draft", "run_rule_test", "submit_rule_review"].includes(action)) {
    return isRiskStrategist(roles);
  }
  return isRiskManager(roles);
}

export function isP0DispositionAction(action: string): boolean {
  return P0_DISPOSITION_ACTIONS.has(action.trim().toLowerCase());
}

export function isRiskStrategist(roles: string[]): boolean {
  return normalizedRoles(roles).some((role) => STRATEGIST_ROLES.has(role));
}

export function isRiskManager(roles: string[]): boolean {
  return normalizedRoles(roles).some((role) => MANAGER_ROLES.has(role));
}

function normalizedRoles(roles: string[]): string[] {
  return roles.map((role) => role.trim().toUpperCase()).filter(Boolean);
}
