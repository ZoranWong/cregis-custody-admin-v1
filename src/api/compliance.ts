import { apiRequest } from "@/api/request";
import type {
  ComplianceCaseDetailResponse,
  ComplianceCaseQueueRequest,
  ComplianceCaseQueueResponse,
  ComplianceFinalDecisionRequest,
  ComplianceOutboxNotification,
  ComplianceOutboxRequest,
  ComplianceOutboxResponse,
  ComplianceReviewRequest,
  TravelRuleCaseListResponse,
  TravelRuleCaseRequest,
  TravelRuleCaseDetail,
  TravelRuleConfigurationApprovalRequest,
  TravelRuleConfigurationApprovalResult,
  TravelRuleConfigurationDraftRequest,
  TravelRuleConfigurationDraftResult,
  TravelRuleConfigurationSimulationRequest,
  TravelRuleSimulationResult,
  TravelRuleConfiguration,
  TravelRuleEvidenceChain,
  TravelRuleEvidenceNodeDetail,
  TravelRuleExchangeDetail,
  TravelRuleExchangeListResponse,
  TravelRuleExchangeRequest,
  TravelRuleReportBasis,
  TravelRuleReportBasisRequest,
  TravelRuleRetryRequest,
  TravelRuleRetryResult,
  TravelRuleReviewRequest,
  TravelRuleReviewResult,
  TravelRuleSupplementRequest,
  TravelRuleSupplementResult
} from "@/features/compliance/types";

function queryString(params: Record<string, string | number | undefined | null>): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  });
  const value = search.toString();
  return value ? `?${value}` : "";
}

export function fetchComplianceCases(request: ComplianceCaseQueueRequest): Promise<ComplianceCaseQueueResponse> {
  return apiRequest<ComplianceCaseQueueResponse>(
    `/api/v1/compliance/cases${queryString({
      tab: request.tab,
      caseType: request.caseType,
      priority: request.priority,
      subjectName: request.subjectName,
      status: request.status,
      page: request.page,
      pageSize: request.pageSize,
      sortField: request.sortField,
      sortDirection: request.sortDirection
    })}`
  );
}

export function fetchComplianceCaseDetail(ticketId: string): Promise<ComplianceCaseDetailResponse> {
  return apiRequest<ComplianceCaseDetailResponse>(`/api/v1/compliance/cases/${encodeURIComponent(ticketId)}`);
}

export function submitComplianceReview(ticketId: string, request: ComplianceReviewRequest): Promise<ComplianceCaseDetailResponse> {
  return apiRequest<ComplianceCaseDetailResponse>(`/api/v1/compliance/cases/${encodeURIComponent(ticketId)}/review`, {
    method: "POST",
    body: request
  });
}

export function submitComplianceFinalDecision(ticketId: string, request: ComplianceFinalDecisionRequest): Promise<ComplianceCaseDetailResponse> {
  return apiRequest<ComplianceCaseDetailResponse>(`/api/v1/compliance/cases/${encodeURIComponent(ticketId)}/final-decision`, {
    method: "POST",
    body: request
  });
}

export function fetchComplianceOutbox(request: ComplianceOutboxRequest): Promise<ComplianceOutboxResponse> {
  return apiRequest<ComplianceOutboxResponse>(
    `/api/v1/compliance/outbox${queryString({
      type: request.type,
      deliveryStatus: request.deliveryStatus,
      page: request.page,
      pageSize: request.pageSize,
      sortField: request.sortField,
      sortDirection: request.sortDirection
    })}`
  );
}

export function fetchComplianceOutboxNotification(notificationId: string): Promise<ComplianceOutboxNotification> {
  return apiRequest<ComplianceOutboxNotification>(`/api/v1/compliance/outbox/${encodeURIComponent(notificationId)}`);
}

export function fetchTravelRuleCases(request: TravelRuleCaseRequest = {}): Promise<TravelRuleCaseListResponse> {
  return apiRequest<TravelRuleCaseListResponse>(
    `/api/v1/compliance/travel-rule/cases${queryString({
      lifecycleStatus: request.lifecycleStatus,
      priority: request.priority,
      query: request.query,
      page: request.page,
      pageSize: request.pageSize
    })}`
  );
}

export function fetchTravelRuleCaseDetail(caseKey: string): Promise<TravelRuleCaseDetail> {
  return apiRequest<TravelRuleCaseDetail>(`/api/v1/compliance/travel-rule/cases/${encodeURIComponent(caseKey)}`);
}

export function submitTravelRuleReview(caseKey: string, request: TravelRuleReviewRequest): Promise<TravelRuleReviewResult> {
  return apiRequest<TravelRuleReviewResult>(`/api/v1/compliance/travel-rule/cases/${encodeURIComponent(caseKey)}/reviews`, {
    method: "POST",
    body: request
  });
}

export function submitTravelRuleSupplementRequest(caseKey: string, request: TravelRuleSupplementRequest): Promise<TravelRuleSupplementResult> {
  return apiRequest<TravelRuleSupplementResult>(`/api/v1/compliance/travel-rule/cases/${encodeURIComponent(caseKey)}/supplement-requests`, {
    method: "POST",
    body: request
  });
}

export function fetchTravelRuleExchanges(request: TravelRuleExchangeRequest = {}): Promise<TravelRuleExchangeListResponse> {
  return apiRequest<TravelRuleExchangeListResponse>(
    `/api/v1/compliance/travel-rule/exchanges${queryString({
      direction: request.direction,
      status: request.status,
      vasp: request.vasp,
      page: request.page,
      pageSize: request.pageSize
    })}`
  );
}

export function fetchTravelRuleExchangeDetail(exchangeId: string): Promise<TravelRuleExchangeDetail> {
  return apiRequest<TravelRuleExchangeDetail>(`/api/v1/compliance/travel-rule/exchanges/${encodeURIComponent(exchangeId)}`);
}

export function submitTravelRuleRetryRequest(exchangeId: string, request: TravelRuleRetryRequest): Promise<TravelRuleRetryResult> {
  return apiRequest<TravelRuleRetryResult>(`/api/v1/compliance/travel-rule/exchanges/${encodeURIComponent(exchangeId)}/retry-requests`, {
    method: "POST",
    body: request
  });
}

export function fetchTravelRuleConfiguration(): Promise<TravelRuleConfiguration> {
  return apiRequest<TravelRuleConfiguration>("/api/v1/compliance/travel-rule/configuration/current?includeDraft=true&includeHistory=true");
}

export function saveTravelRuleConfigurationDraft(request: TravelRuleConfigurationDraftRequest): Promise<TravelRuleConfigurationDraftResult> {
  return apiRequest<TravelRuleConfigurationDraftResult>("/api/v1/compliance/travel-rule/configuration/draft", {
    method: "PUT",
    body: request
  });
}

export function runTravelRuleConfigurationSimulation(request: TravelRuleConfigurationSimulationRequest): Promise<TravelRuleSimulationResult> {
  return apiRequest<TravelRuleSimulationResult>("/api/v1/compliance/travel-rule/configuration/simulations", {
    method: "POST",
    body: request
  });
}

export function approveTravelRuleConfigurationVersion(versionKey: string, request: TravelRuleConfigurationApprovalRequest): Promise<TravelRuleConfigurationApprovalResult> {
  return apiRequest<TravelRuleConfigurationApprovalResult>(`/api/v1/compliance/travel-rule/configuration/versions/${encodeURIComponent(versionKey)}/approval`, {
    method: "POST",
    body: request
  });
}

export function fetchTravelRuleEvidenceChain(caseKey: string): Promise<TravelRuleEvidenceChain> {
  return apiRequest<TravelRuleEvidenceChain>(`/api/v1/compliance/travel-rule/evidence-chains/${encodeURIComponent(caseKey)}`);
}

export function fetchTravelRuleEvidenceNodeDetail(evidenceChainKey: string, nodeKey: string): Promise<TravelRuleEvidenceNodeDetail> {
  return apiRequest<TravelRuleEvidenceNodeDetail>(
    `/api/v1/compliance/travel-rule/evidence-chains/${encodeURIComponent(evidenceChainKey)}/nodes/${encodeURIComponent(nodeKey)}`
  );
}

export function generateTravelRuleReportBasis(evidenceChainKey: string, request: TravelRuleReportBasisRequest): Promise<TravelRuleReportBasis> {
  return apiRequest<TravelRuleReportBasis>(`/api/v1/compliance/travel-rule/evidence-chains/${encodeURIComponent(evidenceChainKey)}/report-basis`, {
    method: "POST",
    body: request
  });
}
