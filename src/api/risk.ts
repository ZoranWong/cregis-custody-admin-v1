import { apiRequest } from "@/api/request";
import type {
  RiskAdjudicationRequest,
  RiskCaseDetailResponse,
  RiskCaseQueueRequest,
  RiskCaseQueueResponse,
  RiskDispositionRequest,
  RiskEscalationRequest,
  RiskOutboxNotification,
  RiskOutboxRequest,
  RiskOutboxResponse
} from "@/features/risk/types";
import type {
  RiskStrategyDraftUpsertRequest,
  RiskStrategyDraftUpsertResponse,
  RiskStrategyEffectivenessRequest,
  RiskStrategyEffectivenessResponse,
  RiskStrategyRuleDetailResponse,
  RiskStrategyRuleListRequest,
  RiskStrategyRuleListResponse,
  RiskStrategyRuleTestRequest,
  RiskStrategyRuleTestResponse
} from "@/features/risk/strategyTypes";
import type {
  ComplianceSubmissionRequest,
  ComplianceSubmissionTracker,
  GoLiveConfirmRequest,
  GoLiveConfirmResponse,
  RiskAppetiteConfirmRequest,
  RiskAppetiteResponse,
  RiskAppetiteSubmitRequest,
  RiskProfileListRequest,
  RiskProfileListResponse,
  RiskStrategyReviewDecisionRequest,
  RiskStrategyReviewDecisionResponse,
  RiskStrategyReviewListRequest,
  RiskStrategyReviewListResponse
} from "@/features/risk/strategyGovernanceTypes";

function queryString(params: Record<string, string | number | boolean | undefined | null>): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  });
  const value = search.toString();
  return value ? `?${value}` : "";
}

export function fetchRiskCaseQueue(request: RiskCaseQueueRequest): Promise<RiskCaseQueueResponse> {
  return apiRequest<RiskCaseQueueResponse>(
    `/api/v1/risk/cases${queryString({
      tab: request.tab,
      priority: request.priority,
      riskType: request.riskType,
      merchantName: request.merchantName,
      status: request.status,
      page: request.page,
      pageSize: request.pageSize
    })}`
  );
}

export function fetchRiskCaseDetail(ticketId: string): Promise<RiskCaseDetailResponse> {
  return apiRequest<RiskCaseDetailResponse>(`/api/v1/risk/cases/${encodeURIComponent(ticketId)}`);
}

export function submitRiskDisposition(ticketId: string, request: RiskDispositionRequest): Promise<RiskCaseDetailResponse> {
  return apiRequest<RiskCaseDetailResponse>(`/api/v1/risk/cases/${encodeURIComponent(ticketId)}/disposition`, {
    method: "POST",
    body: request
  });
}

export function submitRiskAdjudication(ticketId: string, request: RiskAdjudicationRequest): Promise<RiskCaseDetailResponse> {
  return apiRequest<RiskCaseDetailResponse>(`/api/v1/risk/cases/${encodeURIComponent(ticketId)}/adjudication`, {
    method: "POST",
    body: request
  });
}

export function escalateRiskCase(ticketId: string, request: RiskEscalationRequest): Promise<RiskCaseDetailResponse> {
  return apiRequest<RiskCaseDetailResponse>(`/api/v1/risk/cases/${encodeURIComponent(ticketId)}/escalation`, {
    method: "POST",
    body: request
  });
}

export function fetchRiskOutbox(request: RiskOutboxRequest): Promise<RiskOutboxResponse> {
  return apiRequest<RiskOutboxResponse>(
    `/api/v1/risk/outbox${queryString({
      type: request.type,
      deliveryStatus: request.deliveryStatus,
      recipient: request.recipient,
      timeRange: request.timeRange,
      keyword: request.keyword,
      page: request.page,
      pageSize: request.pageSize
    })}`
  );
}

export function fetchRiskOutboxNotification(notificationId: string): Promise<RiskOutboxNotification> {
  return apiRequest<RiskOutboxNotification>(`/api/v1/risk/outbox/${encodeURIComponent(notificationId)}`);
}

export function fetchRiskStrategyRules(request: RiskStrategyRuleListRequest): Promise<RiskStrategyRuleListResponse> {
  return apiRequest<RiskStrategyRuleListResponse>(
    `/api/v1/risk/strategy/rules${queryString({
      status: request.status,
      ruleType: request.ruleType,
      scope: request.scope,
      keyword: request.keyword,
      page: request.page,
      pageSize: request.pageSize,
      sortField: request.sortField,
      sortDirection: request.sortDirection
    })}`
  );
}

export function fetchRiskStrategyRuleDetail(ruleId: string): Promise<RiskStrategyRuleDetailResponse> {
  return apiRequest<RiskStrategyRuleDetailResponse>(`/api/v1/risk/strategy/rules/${encodeURIComponent(ruleId)}`);
}

export function upsertRiskStrategyDraft(ruleId: string, request: RiskStrategyDraftUpsertRequest): Promise<RiskStrategyDraftUpsertResponse> {
  return apiRequest<RiskStrategyDraftUpsertResponse>(`/api/v1/risk/strategy/rules/${encodeURIComponent(ruleId)}/draft-version`, {
    method: "PUT",
    body: request
  });
}

export function runRiskStrategyRuleTest(ruleId: string, versionId: string, request: RiskStrategyRuleTestRequest): Promise<RiskStrategyRuleTestResponse> {
  return apiRequest<RiskStrategyRuleTestResponse>(
    `/api/v1/risk/strategy/rules/${encodeURIComponent(ruleId)}/versions/${encodeURIComponent(versionId)}/tests`,
    {
      method: "POST",
      body: request
    }
  );
}

export function fetchRiskStrategyEffectiveness(ruleId: string, request: RiskStrategyEffectivenessRequest): Promise<RiskStrategyEffectivenessResponse> {
  return apiRequest<RiskStrategyEffectivenessResponse>(
    `/api/v1/risk/strategy/rules/${encodeURIComponent(ruleId)}/effectiveness${queryString({
      measurementWindow: request.measurementWindow,
      thresholdOverride: request.thresholdOverride,
      "thresholds.amount": request.thresholds?.amount,
      "thresholds.frequency": request.thresholds?.frequency,
      "thresholds.score": request.thresholds?.score
    })}`
  );
}

export function fetchRiskStrategyReviews(request: RiskStrategyReviewListRequest): Promise<RiskStrategyReviewListResponse> {
  return apiRequest<RiskStrategyReviewListResponse>(
    `/api/v1/risk/strategy/reviews${queryString({
      reviewStatus: request.reviewStatus,
      priority: request.priority,
      ruleType: request.ruleType,
      page: request.page,
      pageSize: request.pageSize
    })}`
  );
}

export function decideRiskStrategyReview(reviewId: string, request: RiskStrategyReviewDecisionRequest): Promise<RiskStrategyReviewDecisionResponse> {
  return apiRequest<RiskStrategyReviewDecisionResponse>(`/api/v1/risk/strategy/reviews/${encodeURIComponent(reviewId)}/decision`, {
    method: "POST",
    body: request
  });
}

export function submitRiskStrategyCompliance(reviewId: string, request: ComplianceSubmissionRequest): Promise<ComplianceSubmissionTracker> {
  return apiRequest<ComplianceSubmissionTracker>(`/api/v1/risk/strategy/reviews/${encodeURIComponent(reviewId)}/compliance-submission`, {
    method: "POST",
    body: request
  });
}

export function confirmRiskStrategyGoLive(goLiveId: string, request: GoLiveConfirmRequest): Promise<GoLiveConfirmResponse> {
  return apiRequest<GoLiveConfirmResponse>(`/api/v1/risk/strategy/go-live-plans/${encodeURIComponent(goLiveId)}/confirm`, {
    method: "POST",
    body: request
  });
}

export function fetchRiskProfiles(request: RiskProfileListRequest): Promise<RiskProfileListResponse> {
  return apiRequest<RiskProfileListResponse>(
    `/api/v1/risk/strategy/profiles${queryString({
      riskLevel: request.riskLevel,
      highRiskFlag: request.highRiskFlag,
      merchantType: request.merchantType,
      keyword: request.keyword,
      page: request.page,
      pageSize: request.pageSize
    })}`
  );
}

export function fetchRiskAppetite(includeDraft = true): Promise<RiskAppetiteResponse> {
  return apiRequest<RiskAppetiteResponse>(`/api/v1/risk/strategy/appetite/current${queryString({ includeDraft })}`);
}

export function submitRiskAppetite(request: RiskAppetiteSubmitRequest): Promise<RiskAppetiteResponse> {
  return apiRequest<RiskAppetiteResponse>("/api/v1/risk/strategy/appetite", {
    method: "POST",
    body: request
  });
}

export function confirmRiskAppetite(appetiteConfigId: string, request: RiskAppetiteConfirmRequest): Promise<RiskAppetiteResponse> {
  return apiRequest<RiskAppetiteResponse>(`/api/v1/risk/strategy/appetite/${encodeURIComponent(appetiteConfigId)}/confirm`, {
    method: "POST",
    body: request
  });
}
