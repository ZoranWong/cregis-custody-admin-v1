import type { TicketDetailView, TicketPagination, TicketSla } from "@/features/tickets/types";

export type ComplianceCaseType = "rule_review" | "escalation";
export type CompliancePriority = "high" | "medium" | "low";
export type ComplianceFinalDecision = "approve" | "reject" | "request_revision" | "confirm" | "overturn" | "return_for_supplement";

export interface ComplianceCaseQueueRequest {
  tab?: ComplianceCaseType | "all" | "travel_rule";
  caseType?: ComplianceCaseType;
  priority?: CompliancePriority;
  subjectName?: string;
  status?: string;
  page?: number;
  pageSize?: number;
  sortField?: "priority" | "submitted_at" | "subject_name";
  sortDirection?: "asc" | "desc";
}

export interface ComplianceCaseQueueItem {
  ticketId: string;
  ticketNumber: string;
  caseId: string;
  caseType: ComplianceCaseType | string;
  subjectName: string;
  priority: CompliancePriority | string;
  submittedAt: string;
  sla?: TicketSla | null;
  status: string;
  assigneeName?: string | null;
  assigneeInitials?: string | null;
  ticketVersion: number;
}

export interface ComplianceCaseQueueResponse {
  items: ComplianceCaseQueueItem[];
  pagination: TicketPagination;
  tabInfo: { currentTab: string; tabEnabled: boolean };
  filterOptions: Record<string, string[]>;
}

export interface ComplianceCaseDetailResponse {
  ticketShell: TicketDetailView;
  complianceCase: {
    ticketId: string;
    caseId: string;
    caseType: ComplianceCaseType | string;
    subjectName: string;
    priority: string;
    submittedAt: string;
    status: string;
    rawProjection: Record<string, unknown>;
  };
  ruleDiff?: {
    oldRule: string;
    newRule: string;
    highlightedLines: Array<Record<string, string>>;
    submitter: string;
    changedLineCount: number;
    addedCount: number;
    removedCount: number;
  };
  regulationReferences?: Array<{ regulationRefId: string; title: string; content: string; expanded: boolean }>;
  escalationPackage?: {
    escalatedFrom: string;
    escalatedBy: string;
    escalatedAt: string;
    escalationReason: string;
    riskType: string;
    priority: string;
    sourceTagColor: string;
  };
  ml006DispositionHistory?: Array<Record<string, unknown>>;
  ml006RawData?: Array<{ rawItemId: string; title: string; content: Record<string, unknown>; expanded: boolean }>;
  review: { opinion?: string; submitted: boolean; withdrawn: boolean; submitEnabled: boolean };
  finalDecision: {
    decision?: string;
    opinion?: string;
    submitEnabled: boolean;
    syncedToMl006: boolean;
    ml006SupplementReceived: boolean;
  };
  ml006SyncResult?: Record<string, unknown> | null;
  outboxNotification?: ComplianceOutboxNotification | null;
  ticketVersion: number;
}

export interface ComplianceReviewRequest {
  ticketVersion: number;
  opinion: string;
}

export interface ComplianceFinalDecisionRequest {
  ticketVersion: number;
  decision: ComplianceFinalDecision;
  opinion: string;
}

export interface ComplianceOutboxRequest {
  type?: "Rule Review Result" | "Escalation Final Decision" | "Execution Notice";
  deliveryStatus?: "delivered" | "pending" | "failed";
  page?: number;
  pageSize?: number;
  sortField?: "sent_at";
  sortDirection?: "asc" | "desc";
}

export interface ComplianceOutboxNotification {
  notificationId: string;
  type: string;
  caseId: string;
  caseSubject: string;
  recipient: string;
  sentAt: string;
  deliveryStatus: string;
  body: string;
  decision: string;
  decisionBy: string;
  decidedAt: string;
}

export interface ComplianceOutboxResponse {
  items: ComplianceOutboxNotification[];
  pagination: TicketPagination;
  filterOptions: Record<string, string[]>;
}

export interface TravelRuleCaseRequest {
  lifecycleStatus?: string;
  priority?: string;
  query?: string;
  page?: number;
  pageSize?: number;
}

export interface TravelRuleCase {
  caseKey: string;
  subjectRef: string;
  subjectName: string;
  txHash: string;
  amount: string;
  currency: string;
  counterpartyVasp: string;
  lifecycleStatus: string;
  decisionStatus: string;
  priority: string;
  updatedAt: string;
  exchangeStatus: string;
  jurisdiction: string;
  threshold: string;
}

export interface TravelRuleFact {
  label: string;
  value: string;
}

export interface TravelRuleExchangeSummary {
  exchangeId: string;
  exchangeStatus: string;
  exceptionReason?: string | null;
}

export interface TravelRuleReview {
  reviewId: string;
  caseKey: string;
  decision: string;
  decisionStatus: string;
  opinion: string;
  reviewer: string;
  reviewedAt: string;
}

export interface TravelRuleSupplementRequestView {
  requestId: string;
  caseKey: string;
  target: string;
  description: string;
  deadline: string;
  requestedAt: string;
}

export interface TravelRuleCaseDetail {
  caseView: TravelRuleCase;
  verificationResult: string;
  evidenceArchiveStatus: string;
  vaspFacts: TravelRuleFact[];
  transactionInfo: TravelRuleFact[];
  thresholdTriggerSnapshot: TravelRuleFact[];
  exchangeSummary: TravelRuleExchangeSummary;
  reviewHistory: TravelRuleReview[];
  supplementRequests: TravelRuleSupplementRequestView[];
  reviewMaterials: string[];
  dispositionHistory: string[];
}

export interface TravelRuleReviewRequest {
  decision: "CLEAR" | "BLOCK" | "REQUEST_RESUBMIT";
  opinion: string;
}

export interface TravelRuleReviewResult {
  review: TravelRuleReview;
  caseView: TravelRuleCase;
  evidenceArchiveStatus: string;
  fundsExecutionTriggered: boolean;
  chainExecutionTriggered: boolean;
}

export interface TravelRuleSupplementRequest {
  target: string;
  description: string;
  deadline: string;
}

export interface TravelRuleSupplementResult {
  supplementRequest: TravelRuleSupplementRequestView;
  caseView: TravelRuleCase;
}

export interface TravelRuleCaseListResponse {
  items: TravelRuleCase[];
  pagination: TicketPagination;
  filterOptions: Record<string, string[]>;
}

export interface TravelRuleExchangeRequest {
  direction?: string;
  status?: string;
  vasp?: string;
  page?: number;
  pageSize?: number;
}

export interface TravelRuleExchange {
  id: string;
  caseRef: string;
  direction: string;
  vasp: string;
  status: string;
  evidence: string;
  retry: number;
  initiatedAt?: string | null;
  deliveredAt?: string | null;
  acknowledgedAt?: string | null;
  exceptionReason?: string | null;
}

export interface TravelRuleTimelineNode {
  status: string;
  label: string;
  occurredAt?: string | null;
  active: boolean;
}

export interface TravelRuleExchangeDetail {
  exchange: TravelRuleExchange;
  linkedCaseRef: string;
  evidenceNodeRef: string;
  vaspFacts: TravelRuleFact[];
  receiptTimeline: TravelRuleTimelineNode[];
}

export interface TravelRuleRetryRequest {
  retryReason: string;
}

export interface TravelRuleRetryResult {
  exchange: TravelRuleExchange;
  providerUnavailableFlag: boolean;
  providerError: {
    semanticCode: "provider_unavailable";
    httpStatus: 503;
    message: string;
  };
}

export interface TravelRuleExchangeListResponse {
  items: TravelRuleExchange[];
  pagination: TicketPagination;
  filterOptions: Record<string, string[]>;
}

export interface TravelRuleCondition {
  title: string;
  enabled: boolean;
  threshold: string;
  scope: string;
}

export interface TravelRuleConfiguration {
  configurationKey?: string;
  activeVersion?: string;
  approvalStatus?: string;
  scopeSummary?: string;
  updatedBy?: string;
  version: string;
  status: string;
  scope: string;
  updatedAt: string;
  guardrail: string;
  conditions: TravelRuleCondition[];
  currentVersion?: TravelRuleConfigurationVersion | null;
  draftVersion?: TravelRuleConfigurationVersion | null;
  validationRules?: TravelRuleValidationRules | null;
  versionHistory?: TravelRuleConfigurationVersion[];
}

export interface TravelRuleTriggerGroup {
  groupKey: string;
  title: string;
  enabled: boolean;
  amountThreshold: string;
  currencies: string[];
  sourceJurisdictions: string[];
  targetJurisdictions: string[];
  vaspTypes: string[];
}

export interface TravelRuleValidationRules {
  originatorInfoCompleteness: "required" | "warn" | "disabled" | string;
  beneficiaryInfoCompleteness: "required" | "warn" | "disabled" | string;
  vaspEntityValidity: "required" | "warn" | "disabled" | string;
  exchangeTimeliness: "required" | "warn" | "disabled" | string;
}

export interface TravelRuleSimulationResult {
  triggered: boolean;
  triggerReason: string;
  expectedLifecycleStatus: string;
}

export interface TravelRuleConfigurationVersion {
  versionKey: string;
  configurationKey: string;
  version: string;
  status: string;
  triggerGroups: TravelRuleTriggerGroup[];
  validationRules: TravelRuleValidationRules;
  simulationResultSummary?: TravelRuleSimulationResult | null;
  diffSummary: string;
  submittedBy: string;
  submittedAt: string;
  approvedBy?: string | null;
  approvedAt?: string | null;
  approvalOpinion?: string | null;
  versionBadge?: string | null;
  diffGroupCount?: number | null;
  approvalActorLabel?: string | null;
  validationStatus?: string | null;
}

export interface TravelRuleConfigurationDraftRequest {
  triggerGroups: TravelRuleTriggerGroup[];
  validationRules: TravelRuleValidationRules;
  diffSummary: string;
  submittedBy: string;
}

export interface TravelRuleConfigurationDraftResult {
  version: TravelRuleConfigurationVersion;
  validationStatus: string;
}

export interface TravelRuleConfigurationSimulationRequest {
  versionKey: string;
  sampleTransactionInfo: {
    amount: string;
    currency: string;
    jurisdiction: string;
    vaspMinimalFacts: string;
  };
  counterpartyVaspRef: string;
}

export interface TravelRuleConfigurationApprovalRequest {
  decision: "APPROVE" | "REJECT";
  approvalOpinion: string;
  approvedBy: string;
}

export interface TravelRuleConfigurationApprovalResult {
  version: TravelRuleConfigurationVersion;
  approvalStatus: string;
  activeVersion: string;
}

export interface TravelRuleEvidenceNode {
  nodeKey: string;
  evidenceChainKey: string;
  nodeType: string;
  evidenceStatus: string;
  timestamp: string;
  actor: string;
  linkedObjectRef: string;
  readonlyFields: string[];
  missingReason?: string | null;
  nodeLabel: string;
  nodeOrder: number;
  nodeStatusSeverity: string;
}

export interface TravelRuleEvidenceChain {
  evidenceChainKey: string;
  caseRef: string;
  subjectRef: string;
  subjectName: string;
  jurisdiction: string;
  vasp: string;
  integrityStatus: string;
  missingNodeCount: number;
  lastCheckedAt: string;
  nodes: TravelRuleEvidenceNode[];
  reportBasisHistory: TravelRuleReportBasis[];
}

export interface TravelRuleEvidenceNodeDetail {
  node: TravelRuleEvidenceNode;
  detailFacts: TravelRuleFact[];
  readonlyFields: string[];
  editAllowed: boolean;
  deleteAllowed: boolean;
}

export interface TravelRuleReportBasisRequest {
  templateType: "single_case" | "summary_package" | "regulatory_inspection_package" | string;
  caseRef: string;
}

export interface TravelRuleReportBasis {
  reportBasisKey: string;
  templateType: string;
  caseRef: string;
  evidenceChainKey: string;
  generationStatus: string;
  progress: number;
  failureReason?: string | null;
  downloadRef?: string | null;
  generatedAt?: string | null;
  regulatorySubmissionTriggered: boolean;
}
