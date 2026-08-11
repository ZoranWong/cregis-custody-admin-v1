import type { TicketPagination } from "@/features/tickets/types";

export interface RiskStrategyReviewListRequest {
  reviewStatus?: string;
  priority?: string;
  ruleType?: string;
  page?: number;
  pageSize?: number;
}

export interface RiskStrategyReview {
  reviewId: string;
  ruleId: string;
  versionId: string;
  changeType: string;
  priority: string;
  submittedBy: string;
  submittedAt: string;
  reviewStatus: string;
  reviewAction?: string | null;
  reviewNote?: string | null;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  actionEnabled: boolean;
  requiresComplianceSubmission: boolean;
  complianceTracker?: ComplianceSubmissionTracker | null;
  goLivePlan?: RuleGoLivePlan | null;
}

export interface RiskStrategyReviewListResponse {
  items: RiskStrategyReview[];
  pagination: TicketPagination;
  filterOptions: Record<string, string[]>;
}

export interface RiskStrategyReviewDecisionRequest {
  reviewAction: "approve" | "reject" | "request_supplement";
  reviewNote: string;
}

export interface RiskStrategyReviewDecisionResponse {
  strategyChangeReview: RiskStrategyReview;
  requiresComplianceSubmission: boolean;
}

export interface ComplianceSubmissionRequest {
  submissionPayloadSummary: string;
  ruleVersionRef: string;
  evidenceRefs: string[];
}

export interface ComplianceTimelineStep {
  stepId: string;
  label: string;
  status: string;
  timestamp: string;
}

export interface ComplianceSubmissionTracker {
  submissionId: string;
  reviewId: string;
  ml007ReviewRef: string;
  submissionPayloadSummary: string;
  complianceStatus: string;
  timeline: ComplianceTimelineStep[];
  lastPolledAt: string;
  canGoLive: boolean;
  pollingIndicator: string;
}

export interface GoLiveConfirmRequest {
  timing: "immediate" | "scheduled_window";
  scheduledTime?: string;
  scopeConfirmation: string;
}

export interface RuleGoLivePlan {
  goLiveId: string;
  ruleId: string;
  versionId: string;
  timing: string;
  scheduledTime?: string | null;
  scopeReadonly: string;
  goLiveStatus: string;
  activatedAt?: string | null;
  failureReason?: string | null;
  confirmButtonEnabled: boolean;
}

export interface GoLiveConfirmResponse {
  ruleGoLivePlan: RuleGoLivePlan;
  riskRuleStatus: string;
  ruleVersionStatus: string;
}

export interface RiskProfileListRequest {
  riskLevel?: string;
  highRiskFlag?: boolean;
  merchantType?: string;
  keyword?: string;
  page?: number;
  pageSize?: number;
}

export interface RiskProfile {
  profileId: string;
  subjectRef: string;
  merchantName: string;
  merchantType: string;
  riskLevel: string;
  riskScore: number;
  recentEventCount: number;
  highRiskFlag: boolean;
  updatedAt: string;
  scoreTrend?: RiskProfileScorePoint[];
  eventTimeline?: RiskProfileEvent[];
  ruleHits?: RiskProfileRuleHit[];
  dispositionHistory?: RiskProfileDisposition[];
}

export interface RiskProfileScorePoint {
  date?: string;
  score?: number;
}

export interface RiskProfileEvent {
  timestamp?: string;
  type?: string;
  summary?: string;
  linked_record_ref?: string;
  linkedRecordRef?: string;
}

export interface RiskProfileRuleHit {
  rule_id?: string;
  ruleId?: string;
  rule_name?: string;
  ruleName?: string;
  hit_count?: number;
  hitCount?: number;
  hit_time?: string;
  hitTime?: string;
  reason?: string;
  summary?: string;
  result?: string;
  decision?: string;
}

export interface RiskProfileDisposition {
  case_id?: string;
  caseId?: string;
  disposition_id?: string;
  dispositionId?: string;
  decision?: string;
  type?: string;
  time?: string;
  timestamp?: string;
  operator?: string;
  actor?: string;
}

export interface RiskProfileListResponse {
  items: RiskProfile[];
  pagination: TicketPagination;
  filterOptions: Record<string, string[]>;
}

export interface RiskAppetiteSubmitRequest {
  highRiskThreshold: number;
  mediumRiskThreshold: number;
  autoEscalationCondition: string;
  largeAmountThreshold: number;
  reassessmentCycle: string;
  changeDiff: string;
}

export interface RiskAppetiteConfirmRequest {
  confirmationNote: string;
}

export interface RiskAppetiteConfig {
  appetiteConfigId: string;
  versionNumber: number;
  highRiskThreshold: number;
  mediumRiskThreshold: number;
  autoEscalationCondition: string;
  largeAmountThreshold: number;
  reassessmentCycle: string;
  changeDiff: string;
  submittedBy: string;
  submittedAt: string;
  confirmedBy?: string | null;
  confirmedAt?: string | null;
  configStatus: string;
  thresholdPreview: string;
}

export interface RiskAppetiteResponse {
  riskAppetiteConfig: RiskAppetiteConfig;
  riskAppetiteDiff: Record<string, string>;
  dualConfirmationRequired: boolean;
  canActivate: boolean;
}
