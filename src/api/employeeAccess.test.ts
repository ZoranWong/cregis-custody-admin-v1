import { beforeEach, describe, expect, it, vi } from "vitest";
import { applyAccessReview, completeActivationPassword, fetchActivationContext, fetchEmployeePage } from "@/api/employeeAccess";
import * as requestModule from "@/api/request";

vi.mock("@/api/request", () => ({
  apiRequest: vi.fn(),
}));

const mockedApiRequest = vi.mocked(requestModule).apiRequest as ReturnType<typeof vi.fn>;

describe("employeeAccess activation adapter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("normalizes activation password response from root-level snake_case fields", async () => {
    mockedApiRequest.mockResolvedValue({
      activation_clearance_token: "b58218b7401d40198cb9319eb1f11ec4",
      current_step_index: 3,
    });

    const result = await completeActivationPassword("activation-token", "Frontend123A");

    expect(result).toEqual({
      activationClearanceToken: "b58218b7401d40198cb9319eb1f11ec4",
      currentStepIndex: 3,
    });
    expect(mockedApiRequest).toHaveBeenCalledWith("/v1/auth/activation/password", {
      method: "POST",
      auth: false,
      body: {
        activation_token: "activation-token",
        password: "Frontend123A",
      },
    });
  });

  it("submits access review with role and binding fields", async () => {
    mockedApiRequest.mockResolvedValue({
      review_request_id: 91,
      review_state: "pending_confirmation",
    });

    const result = await applyAccessReview({
      accountId: 66,
      displayName: "System Admin",
      email: "system.admin@cregis.com",
      roleCode: "SYSTEM_ADMIN",
      authorizedDomainIds: ["system_administration"],
      defaultEntryId: "system_administration",
    });

    expect(result).toEqual({
      reviewRequestId: 91,
      reviewState: "pending_confirmation",
    });
    expect(mockedApiRequest).toHaveBeenCalledWith("/system/permission-change/apply", {
      method: "POST",
      body: {
        changeType: "USER_ROLE",
        userEmail: "system.admin@cregis.com",
        roleCode: "SYSTEM_ADMIN",
        authorizedDomainIds: ["system_administration"],
        defaultEntryId: "system_administration",
      },
    });
  });

  it("normalizes activation context with resumed clearance token", async () => {
    mockedApiRequest.mockResolvedValue({
      display_name: "Aaron Activation",
      email: "aaron.first.activation@cregis.com",
      activation_link_status: "valid",
      current_step_index: 3,
      activation_clearance_token: "resume-clearance-1",
      password_rule_set: ["min_length_8"],
      support_contact_entry: "support@cregis.com",
    });

    const result = await fetchActivationContext("resume-token");

    expect(result).toEqual({
      displayName: "Aaron Activation",
      email: "aaron.first.activation@cregis.com",
      activationLinkStatus: "valid",
      currentStepIndex: 3,
      activationClearanceToken: "resume-clearance-1",
      passwordRuleSet: ["min_length_8"],
      supportContactEntry: "support@cregis.com",
    });
  });

  it("keeps staff pagination 1-based and normalizes MyBatis page fields", async () => {
    mockedApiRequest.mockResolvedValue({
      records: [
        {
          id: 72,
          display_name: "Ops E2E",
          email: "ops.e2e@cregis.com",
          activation_status: "activated",
          account_status: "enabled",
          role_code: "SYSTEM_ADMIN",
          authorized_domain_ids: ["system_administration"],
          available_actions: ["review_access"],
        },
      ],
      total: 18,
      current: 2,
      size: 8,
      pages: 3,
    });

    const result = await fetchEmployeePage({
      pageNum: 2,
      pageSize: 8,
      status: "all",
      searchQuery: "",
    });

    expect(mockedApiRequest).toHaveBeenCalledWith("/system/staff/page", {
      method: "POST",
      body: {
        pageIndex: 2,
        pageSize: 8,
        queryList: [],
      },
    });
    expect(result.pageNum).toBe(2);
    expect(result.pageSize).toBe(8);
    expect(result.pages).toBe(3);
    expect(result.records[0]?.displayName).toBe("Ops E2E");
  });
});
