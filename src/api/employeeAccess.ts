import { apiRequest } from "@/api/request";
import type {
  AccessReviewApplyResult,
  ActivationCompleteResult,
  ActivationContextView,
  ActivationPasswordResult,
  ActivationPasskeyCompleteResult,
  ActivationPasskeyOptionsResult,
  ActivationRecoveryAcknowledgeResult,
  ActivationTotpCompleteResult,
  ActivationTotpSetupMaterial,
  AuthorizedDomainId,
  EmployeeAccessBindingView,
  EmployeeActivationReissueResult,
  EmployeeCreateInput,
  EmployeeCreateResult,
  EmployeePageQuery,
  EmployeePasswordResetResult,
  EmployeeRowView,
  PageResult,
} from "@/types/models";

interface QueryParamEnvelope<T> {
  pageIndex: number;
  pageSize: number;
  sortFields?: string;
  queryList: Array<{
    key: keyof T;
    oper: ":" | "=";
    value: string;
    join: "and";
  }>;
}

interface StaffPageParams {
  email?: string;
  username?: string;
  state?: string;
}

interface ReviewAccessApplyBody {
  changeType: "USER_ROLE";
  userEmail: string;
  roleCode: string;
  authorizedDomainIds: AuthorizedDomainId[];
  defaultEntryId: AuthorizedDomainId | null;
}

export const EMPLOYEE_DOMAIN_OPTIONS: Array<{ id: AuthorizedDomainId; label: string }> = [
  { id: "operations", label: "Operations" },
  { id: "risk", label: "Risk" },
  { id: "compliance", label: "Compliance" },
  { id: "audit", label: "Audit" },
  { id: "system_administration", label: "System Administration" },
];

export const EMPLOYEE_ROLE_OPTIONS = [
  { code: "ADMIN", label: "Administrator" },
  { code: "SYSTEM_ADMIN", label: "System Admin" },
  { code: "OPERATIONS", label: "Operations" },
  { code: "RISK", label: "Risk" },
  { code: "COMPLIANCE", label: "Compliance" },
  { code: "AUDIT", label: "Audit" },
] as const;

export async function fetchEmployeePage(query: EmployeePageQuery): Promise<PageResult<EmployeeRowView>> {
  const raw = await apiRequest<PageResult<Record<string, unknown>>>("/system/staff/page", {
    method: "POST",
    body: buildStaffPageQuery(query),
  });
  const records = Array.isArray(raw.records) ? raw.records.map(normalizeEmployeeRow) : [];
  const pageSize = readNumber(raw as unknown as Record<string, unknown>, "size", query.pageSize);
  return {
    ...raw,
    records,
    total: readNumber(raw as unknown as Record<string, unknown>, "total", records.length),
    pageNum: readNumber(raw as unknown as Record<string, unknown>, "current", query.pageNum),
    pageSize,
    pages: readNumber(
      raw as unknown as Record<string, unknown>,
      "pages",
      pageSize > 0 ? Math.max(Math.ceil((raw.total || records.length) / pageSize), 1) : 1,
    ),
  };
}

export async function fetchEmployeeList(): Promise<EmployeeAccessBindingView[]> {
  const raw = await apiRequest<Array<Record<string, unknown>>>("/system/staff/list");
  return Array.isArray(raw) ? raw.map(normalizeEmployeeBinding) : [];
}

export async function createEmployee(input: EmployeeCreateInput): Promise<EmployeeCreateResult> {
  const raw = await apiRequest<Record<string, unknown>>("/system/staff/add", {
    method: "POST",
    body: {
      display_name: input.displayName,
      email: input.email,
      initial_role_code: input.initialRoleCode,
      authorized_domain_ids: input.authorizedDomainIds,
      default_entry_id: input.defaultEntryId,
    },
  });
  return {
    accountId: readPrimitive(raw, "account_id") || "",
    activationStatus: normalizeActivationStatus(readString(raw, "activation_status")),
    invitationState: readString(raw, "invitation_state"),
    issuedAt: readString(raw, "issued_at"),
    expiresAt: readString(raw, "expires_at"),
    activationToken: readString(raw, "activation_token"),
    activationLinkPath: readString(raw, "activation_link_path"),
  };
}

export async function reissueEmployeeActivation(userId: number | string): Promise<EmployeeActivationReissueResult> {
  const raw = await apiRequest<Record<string, unknown>>(`/system/staff/${userId}/activation/reissue`, {
    method: "POST",
    body: {},
  });
  return {
    accountId: readPrimitive(raw, "account_id") || "",
    invitationState: readString(raw, "invitation_state"),
    issuedAt: readString(raw, "issued_at"),
    expiresAt: readString(raw, "expires_at"),
    activationToken: readString(raw, "activation_token"),
    activationLinkPath: readString(raw, "activation_link_path"),
  };
}

export async function disableEmployee(userId: number | string): Promise<void> {
  await apiRequest(`/system/staff/${userId}/disable`, {
    method: "POST",
    body: {},
  });
}

export async function enableEmployee(userId: number | string): Promise<void> {
  await apiRequest(`/system/staff/${userId}/enable`, {
    method: "POST",
    body: {},
  });
}

export async function resetEmployeePassword(
  userId: number | string,
  temporaryPassword: string,
): Promise<EmployeePasswordResetResult> {
  const raw = await apiRequest<Record<string, unknown>>("/system/staff/set/password", {
    method: "POST",
    body: {
      user_id: userId,
      temporary_password: temporaryPassword,
    },
  });
  return {
    accountId: readPrimitive(raw, "account_id") || "",
    resetMode: readString(raw, "reset_mode"),
    temporaryResetState: readString(raw, "temporary_reset_state"),
  };
}

export async function applyAccessReview(binding: EmployeeAccessBindingView): Promise<AccessReviewApplyResult> {
  const raw = await apiRequest<Record<string, unknown>>("/system/permission-change/apply", {
    method: "POST",
    body: buildReviewAccessBody(binding),
  });
  return {
    reviewRequestId: readPrimitive(raw, "review_request_id"),
    reviewState: readString(raw, "review_state"),
  };
}

export async function fetchActivationContext(activationToken: string): Promise<ActivationContextView> {
  const raw = await apiRequest<Record<string, unknown>>(`/v1/auth/activation/context?token=${encodeURIComponent(activationToken)}`, {
    method: "GET",
    auth: false,
  });
  return normalizeActivationContext(raw);
}

export async function completeActivationPassword(
  activationToken: string,
  password: string,
): Promise<ActivationPasswordResult> {
  const raw = await apiRequest<Record<string, unknown>>("/v1/auth/activation/password", {
    method: "POST",
    auth: false,
    body: {
      activation_token: activationToken,
      password,
    },
  });
  return {
    activationClearanceToken: readRequiredString(raw, "activation_clearance_token"),
    currentStepIndex: readNumber(raw, "current_step_index", 3),
  };
}

export async function bootstrapActivationTotp(
  activationClearanceToken: string,
): Promise<ActivationTotpSetupMaterial> {
  const raw = await apiRequest<Record<string, unknown>>("/v1/auth/activation/totp/bootstrap", {
    method: "POST",
    auth: false,
    body: {
      activation_clearance_token: activationClearanceToken,
    },
  });
  return {
    qrCodeUri: readRequiredString(raw, "qr_code_uri"),
    manualKey: readRequiredString(raw, "manual_key"),
    currentStepIndex: readNumber(raw, "current_step_index", 3),
  };
}

export async function completeActivationTotp(
  activationClearanceToken: string,
  code: string,
): Promise<ActivationTotpCompleteResult> {
  const raw = await apiRequest<Record<string, unknown>>("/v1/auth/activation/totp/complete", {
    method: "POST",
    auth: false,
    body: {
      activation_clearance_token: activationClearanceToken,
      code,
    },
  });
  return {
    recoveryCodesPayload: normalizeRecoveryCodesPayload(readRecord(raw, "recovery_codes_payload")),
    currentStepIndex: readNumber(raw, "current_step_index", 4),
  };
}

export async function acknowledgeActivationRecoveryCodes(
  activationClearanceToken: string,
): Promise<ActivationRecoveryAcknowledgeResult> {
  const raw = await apiRequest<Record<string, unknown>>("/v1/auth/activation/recovery-codes/acknowledge", {
    method: "POST",
    auth: false,
    body: {
      activation_clearance_token: activationClearanceToken,
    },
  });
  return {
    acknowledged: !!raw.acknowledged,
    currentStepIndex: readNumber(raw, "current_step_index", 5),
  };
}

export async function fetchActivationPasskeyOptions(
  activationClearanceToken: string,
): Promise<ActivationPasskeyOptionsResult> {
  const raw = await apiRequest<Record<string, unknown>>("/v1/auth/activation/passkey/options", {
    method: "POST",
    auth: false,
    body: {
      activation_clearance_token: activationClearanceToken,
    },
  });
  return {
    passkeyRegistrationAttemptId: readString(raw, "passkey_registration_attempt_id"),
    registrationOptions: readRecordOrNull(raw, "registration_options"),
    passkeyCapabilityHint: {
      available: !!readRecord(raw, "passkey_capability_hint").available,
    },
    currentStepIndex: readNumber(raw, "current_step_index", 5),
  };
}

export async function completeActivationPasskey(
  activationClearanceToken: string,
  passkeyRegistrationAttemptId: string,
  credential: Record<string, unknown>,
): Promise<ActivationPasskeyCompleteResult> {
  const raw = await apiRequest<Record<string, unknown>>("/v1/auth/activation/passkey/complete", {
    method: "POST",
    auth: false,
    body: {
      activation_clearance_token: activationClearanceToken,
      passkey_registration_attempt_id: passkeyRegistrationAttemptId,
      credential,
    },
  });
  return {
    passkeySetupState: "configured",
    currentStepIndex: readNumber(raw, "current_step_index", 5),
  };
}

export async function completeActivation(
  activationClearanceToken: string,
): Promise<ActivationCompleteResult> {
  const raw = await apiRequest<Record<string, unknown>>("/v1/auth/activation/complete", {
    method: "POST",
    auth: false,
    body: {
      activation_clearance_token: activationClearanceToken,
    },
  });
  return {
    activationCompleted: !!raw.activation_completed,
    passkeySetupState: readString(raw, "passkey_setup_state") === "configured" ? "configured" : "skipped",
    nextRoute: "internal_auth_entry",
    signInHint: readString(raw, "sign_in_hint"),
  };
}

function buildStaffPageQuery(query: EmployeePageQuery): QueryParamEnvelope<StaffPageParams> {
  const queryList: QueryParamEnvelope<StaffPageParams>["queryList"] = [];
  if (query.searchQuery.trim()) {
    const keyword = query.searchQuery.trim();
    queryList.push(
      { key: "username", oper: ":", value: keyword, join: "and" },
      { key: "email", oper: ":", value: keyword, join: "and" },
    );
  }
  const mappedState = mapToolbarStatusToBackendState(query.status);
  if (mappedState) {
    queryList.push({ key: "state", oper: "=", value: mappedState, join: "and" });
  }
  return {
    pageIndex: query.pageNum,
    pageSize: query.pageSize,
    queryList,
  };
}

function buildReviewAccessBody(binding: EmployeeAccessBindingView): ReviewAccessApplyBody {
  return {
    changeType: "USER_ROLE",
    userEmail: binding.email,
    roleCode: binding.roleCode || "SYSTEM_STAFF",
    authorizedDomainIds: binding.authorizedDomainIds,
    defaultEntryId: binding.defaultEntryId,
  };
}

function normalizeEmployeeRow(raw: Record<string, unknown>): EmployeeRowView {
  return {
    accountId: readPrimitive(raw, "account_id") || readPrimitive(raw, "id") || "",
    displayName: readString(raw, "display_name") || readString(raw, "name") || readString(raw, "username") || "Internal employee",
    email: readRequiredString(raw, "email"),
    activationStatus: normalizeActivationStatus(readString(raw, "activation_status")),
    accountStatus: normalizeAccountStatus(readString(raw, "account_status")),
    initialRole: readString(raw, "initial_role") || readString(raw, "role"),
    roleCode: readString(raw, "role_code") || readString(raw, "initial_role"),
    authorizedDomainIds: readDomainIds(raw, "authorized_domain_ids"),
    defaultEntryId: normalizeDomainId(readString(raw, "default_entry_id")),
    lastSignIn: readString(raw, "last_sign_in"),
    availableActions: readStringArray(raw, "available_actions"),
  };
}

function normalizeEmployeeBinding(raw: Record<string, unknown>): EmployeeAccessBindingView {
  return {
    accountId: readPrimitive(raw, "account_id") || readPrimitive(raw, "id") || "",
    displayName: readString(raw, "display_name") || readString(raw, "name") || readString(raw, "username") || "Internal employee",
    email: readRequiredString(raw, "email"),
    roleCode: readString(raw, "role_code"),
    authorizedDomainIds: readDomainIds(raw, "authorized_domain_ids"),
    defaultEntryId: normalizeDomainId(readString(raw, "default_entry_id")),
  };
}

function normalizeActivationContext(raw: Record<string, unknown>): ActivationContextView {
  return {
    displayName: readRequiredString(raw, "display_name"),
    email: readRequiredString(raw, "email"),
    activationLinkStatus: normalizeActivationLinkStatus(readString(raw, "activation_link_status")),
    currentStepIndex: readNumber(raw, "current_step_index", 1),
    activationClearanceToken: readNullableString(raw, "activation_clearance_token"),
    passwordRuleSet: readStringArray(raw, "password_rule_set"),
    supportContactEntry: readString(raw, "support_contact_entry"),
  };
}

function normalizeRecoveryCodesPayload(raw: Record<string, unknown>): ActivationTotpCompleteResult["recoveryCodesPayload"] {
  return {
    codes: readStringArray(raw, "codes"),
    acknowledged: !!raw.acknowledged,
  };
}

function mapToolbarStatusToBackendState(
  status: EmployeePageQuery["status"],
): string | undefined {
  switch (status) {
    case "pending_activation":
      return "PENDING_FIRST_ACTIVATION";
    case "active":
      return "LOGIN_ENABLED";
    case "disabled":
      return "LOGIN_DISABLED";
    default:
      return undefined;
  }
}

function normalizeActivationStatus(value?: string | null): EmployeeRowView["activationStatus"] {
  if (value === "pending_activation" || value === "expired_activation") {
    return value;
  }
  return "activated";
}

function normalizeAccountStatus(value?: string | null): EmployeeRowView["accountStatus"] {
  return value === "disabled" ? "disabled" : "enabled";
}

function normalizeActivationLinkStatus(value?: string | null): ActivationContextView["activationLinkStatus"] {
  if (value === "valid" || value === "already_activated") {
    return value;
  }
  if (value === "expired") {
    return "expired";
  }
  return "invalid_token";
}

function readNullableString(source: Record<string, unknown>, key: string): string | null {
  const value = source[key];
  return typeof value === "string" && value.trim() ? value : null;
}

function readDomainIds(raw: Record<string, unknown>, key: string): AuthorizedDomainId[] {
  const values = raw[key];
  if (!Array.isArray(values)) {
    return [];
  }
  return values.map((value) => normalizeDomainId(typeof value === "string" ? value : null)).filter(Boolean) as AuthorizedDomainId[];
}

function normalizeDomainId(value?: string | null): AuthorizedDomainId | null {
  switch (value) {
    case "operations":
    case "risk":
    case "compliance":
    case "audit":
    case "system_administration":
      return value;
    default:
      return null;
  }
}

function readStringArray(raw: Record<string, unknown>, key: string): string[] {
  const value = raw[key];
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function readRecord(raw: Record<string, unknown>, key: string): Record<string, unknown> {
  const value = raw[key];
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function readRecordOrNull(raw: Record<string, unknown>, key: string): Record<string, unknown> | null {
  const value = raw[key];
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function readString(raw: Record<string, unknown>, key: string): string | null {
  return typeof raw[key] === "string" ? raw[key] as string : null;
}

function readRequiredString(raw: Record<string, unknown>, key: string): string {
  const value = readString(raw, key);
  if (value == null) {
    throw new Error(`FND-004 contract error: missing ${key}.`);
  }
  return value;
}

function readPrimitive(raw: Record<string, unknown>, key: string): number | string | null {
  const value = raw[key];
  if (typeof value === "number" || typeof value === "string") {
    return value;
  }
  return null;
}

function readNumber(raw: Record<string, unknown>, key: string, fallback: number): number {
  const value = raw[key];
  return typeof value === "number" ? value : fallback;
}
