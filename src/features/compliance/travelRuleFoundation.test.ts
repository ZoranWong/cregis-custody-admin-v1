import { describe, expect, it } from "vitest";
import {
  canDecisionTriggerFundsExecution,
  hasTravelRuleRole,
  isTravelRuleDecisionStatus,
  isTravelRuleExchangeStatus,
  isTravelRuleLifecycleStatus,
  providerUnavailableError,
} from "@/features/compliance/travelRuleFoundation";

describe("travelRuleFoundation", () => {
  it("separates specialist and supervisor permissions", () => {
    expect(hasTravelRuleRole(["COMPLIANCE_REVIEWER"], "specialist")).toBe(true);
    expect(hasTravelRuleRole(["COMPLIANCE_REVIEWER"], "supervisor")).toBe(false);
    expect(hasTravelRuleRole(["COMPLIANCE"], "specialist")).toBe(true);
    expect(hasTravelRuleRole(["COMPLIANCE"], "supervisor")).toBe(false);
    expect(hasTravelRuleRole(["COMPLIANCE_SUPERVISOR"], "specialist")).toBe(true);
    expect(hasTravelRuleRole(["COMPLIANCE_SUPERVISOR"], "supervisor")).toBe(true);
    expect(hasTravelRuleRole(["OPERATIONS"], "specialist")).toBe(false);
  });

  it("keeps lifecycle decision and exchange vocabularies separate", () => {
    expect(isTravelRuleLifecycleStatus("PENDING_REVIEW")).toBe(true);
    expect(isTravelRuleDecisionStatus("PENDING_REVIEW")).toBe(false);
    expect(isTravelRuleDecisionStatus("NEED_SUPPLEMENT")).toBe(true);
    expect(isTravelRuleExchangeStatus("NEED_SUPPLEMENT")).toBe(false);
    expect(isTravelRuleExchangeStatus("TIMEOUT")).toBe(true);
    expect(isTravelRuleLifecycleStatus("TIMEOUT")).toBe(false);
    expect(canDecisionTriggerFundsExecution("CLEARED")).toBe(false);
  });

  it("maps provider unavailable to provider-neutral frontend error", () => {
    const error = providerUnavailableError();

    expect(error.semanticCode).toBe("provider_unavailable");
    expect(error.httpStatus).toBe(503);
    expect(error.message).not.toContain("raw");
    expect(error.message).not.toContain("provider_code");
  });
});
