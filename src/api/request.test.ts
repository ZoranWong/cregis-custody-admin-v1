import { AUTH_STORAGE_KEY, MFA_STORAGE_KEY } from "@/stores/keys";
import { ApiError, apiRequest } from "@/api/request";
import { beforeEach, describe, expect, it, vi } from "vitest";

describe("apiRequest auth persistence", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ token: "token-admin" }));
    localStorage.setItem(MFA_STORAGE_KEY, JSON.stringify({ verified: true }));
  });

  it("keeps auth state when a business 403 reports permission_denied", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(response(403, {
      code: 403,
      data: {
        semanticCode: "permission_denied",
        message: "Gas Operations requires gas_operations_read_permission."
      },
      message: "permission_denied"
    }));

    await expect(apiRequest("/v1/ops/gas/overview")).rejects.toBeInstanceOf(ApiError);

    expect(localStorage.getItem(AUTH_STORAGE_KEY)).toContain("token-admin");
    expect(localStorage.getItem(MFA_STORAGE_KEY)).toContain("verified");
  });

  it("clears auth state when 403 explicitly reports expired session", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(response(403, {
      semantic_code: "session_expired_or_missing",
      message: "Session is expired or missing."
    }));

    await expect(apiRequest("/v1/system/session")).rejects.toBeInstanceOf(ApiError);

    expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();
    expect(localStorage.getItem(MFA_STORAGE_KEY)).toBeNull();
  });
});

function response(status: number, payload: unknown): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" }
  });
}
