import { describe, expect, it } from "vitest";
import { ApiError } from "@/api/request";
import {
  normalizeOnboardingListItem,
  readOnboardingSemanticError,
  readOnboardingSemanticCode
} from "@/features/onboarding";

describe("onboarding provider-neutral foundation", () => {
  it("reads semantic code from standard payloads and legacy message envelopes", () => {
    expect(readOnboardingSemanticCode("state_conflict: stale")).toBe("state_conflict");
    expect(readOnboardingSemanticCode({ semanticCode: "rate_limited" })).toBe("rate_limited");
    expect(readOnboardingSemanticCode({ semantic_code: "state_conflict" })).toBe("state_conflict");
    expect(readOnboardingSemanticCode({ code: 404, message: "not_found: case" })).toBe("not_found");
    expect(readOnboardingSemanticCode({ code: 409, message: "state_conflict: stale" })).toBe("state_conflict");
    expect(readOnboardingSemanticCode({ data: { semanticCode: "provider_sync_unavailable" } })).toBe("provider_sync_unavailable");
  });

  it("normalizes ApiError without requiring provider-specific payloads", () => {
    expect(readOnboardingSemanticError(new ApiError("state_conflict: stale", 409, 409), "fallback")).toEqual({
      semanticCode: "state_conflict",
      message: "state_conflict: stale"
    });
    expect(readOnboardingSemanticError(new ApiError("sync unavailable", 424, "provider_sync_unavailable"), "fallback").semanticCode)
      .toBe("provider_sync_unavailable");
    expect(readOnboardingSemanticError(new ApiError("state_conflict: stale", 409), "fallback")).toEqual({
      semanticCode: "state_conflict",
      message: "state_conflict: stale"
    });
    expect(readOnboardingSemanticError(new ApiError("Request failed with status 409", 409), "fallback")).toEqual({
      semanticCode: "state_conflict",
      message: "Request failed with status 409"
    });
  });

  it("normalizes display-safe onboarding list rows", () => {
    const item = normalizeOnboardingListItem({
      applicationId: "APP-1",
      merchantName: "",
      merchantType: "VASP",
      currentStage: "supplement_requested",
      currentStageLabel: "",
      submittedAt: "2026-05-19 10:00:00"
    });

    expect(item.merchantName).toBe("Unknown merchant");
    expect(item.currentStageLabel).toBe("supplement_requested");
  });
});
