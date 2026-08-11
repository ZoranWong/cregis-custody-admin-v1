import { describe, expect, it } from "vitest";
import { canUseRiskStrategyAction, isP0DispositionAction } from "@/features/risk/strategyPermissions";

describe("risk strategy permissions", () => {
  it("allows strategist draft work but blocks manager-only actions", () => {
    const roles = ["RISK_STRATEGIST"];

    expect(canUseRiskStrategyAction(roles, "read_strategy")).toBe(true);
    expect(canUseRiskStrategyAction(roles, "edit_rule_draft")).toBe(true);
    expect(canUseRiskStrategyAction(roles, "confirm_go_live")).toBe(false);
  });

  it("allows manager review and go-live actions but blocks strategist edits", () => {
    const roles = ["RISK_MANAGER"];

    expect(canUseRiskStrategyAction(roles, "review_strategy_change")).toBe(true);
    expect(canUseRiskStrategyAction(roles, "submit_compliance_review")).toBe(true);
    expect(canUseRiskStrategyAction(roles, "edit_rule_draft")).toBe(false);
  });

  it("allows global administrator but not system administrator to manage risk strategy", () => {
    expect(canUseRiskStrategyAction(["ADMIN"], "confirm_go_live")).toBe(true);
    expect(canUseRiskStrategyAction(["SYSTEM_OWNER"], "confirm_go_live")).toBe(true);
    expect(canUseRiskStrategyAction(["SYSTEM_ADMIN"], "read_strategy")).toBe(false);
    expect(canUseRiskStrategyAction(["SYSTEM_ADMIN"], "confirm_go_live")).toBe(false);
  });

  it("identifies P0 disposition actions as forbidden in strategy workbench", () => {
    expect(isP0DispositionAction("hold")).toBe(true);
    expect(isP0DispositionAction("escalate_to_compliance")).toBe(true);
    expect(isP0DispositionAction("submit_rule_review")).toBe(false);
  });
});
