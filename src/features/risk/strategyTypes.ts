import type { TicketPagination } from "@/features/tickets/types";

export type RiskStrategyRuleStatus =
  | "draft"
  | "testing"
  | "pending_review"
  | "approved_by_manager"
  | "compliance_submitted"
  | "compliance_approved"
  | "active"
  | "suspended"
  | "archived";

export interface RiskStrategyRuleListRequest {
  status?: RiskStrategyRuleStatus;
  ruleType?: string;
  scope?: string;
  keyword?: string;
  page?: number;
  pageSize?: number;
  sortField?: string;
  sortDirection?: "asc" | "desc";
}

export interface RiskStrategyRuleListItem {
  ruleId: string;
  ruleName: string;
  ruleType: string;
  scopeSummary: string;
  status: RiskStrategyRuleStatus | string;
  riskMappingLevel: "high" | "medium" | "low" | string;
  currentVersionRef: string;
  activeVersion?: number | null;
  updatedAt: string;
  updatedBy: string;
  editable: boolean;
  canSubmitReview: boolean;
}

export interface RiskStrategyRuleListResponse {
  items: RiskStrategyRuleListItem[];
  pagination: TicketPagination;
  filterOptions: Record<string, string[]>;
}

export interface RiskStrategyThresholds {
  amount: number;
  frequency?: number;
  score?: number;
}

export interface RiskStrategyRuleCondition {
  conditionId?: string;
  field: string;
  operator: string;
  value: string;
  logicToNext?: "AND" | "OR" | null;
  sortOrder?: number;
  conditionPreview?: string;
  validationStatus?: string;
  validationMessage?: string;
}

export interface RiskStrategyVersionDetail {
  versionId: string;
  versionNumber: number;
  versionStatus: RiskStrategyRuleStatus | string;
  changeSummary: string;
  createdBy: string;
  createdAt: string;
  submittedAt?: string | null;
  thresholds?: RiskStrategyThresholds;
  riskMappingLevel?: string;
  diffSummary?: string;
  submitButtonEnabled?: boolean;
}

export interface RiskStrategyRuleDetailResponse {
  rule: RiskStrategyRuleListItem;
  currentVersion: RiskStrategyVersionDetail;
  versionHistory: RiskStrategyVersionDetail[];
  conditions: RiskStrategyRuleCondition[];
  testSummary?: RiskStrategyRuleTestResult | null;
}

export interface RiskStrategyDraftUpsertRequest {
  ruleName: string;
  ruleType: string;
  scope: string;
  conditions: RiskStrategyRuleCondition[];
  thresholds: RiskStrategyThresholds;
  riskMappingLevel: string;
  changeSummary: string;
}

export interface RiskStrategyDraftUpsertResponse {
  version: RiskStrategyVersionDetail;
  validationStatus: string;
  canSubmitReview: boolean;
}

export interface RiskStrategyTestInputSnapshot {
  merchantType: string;
  amount: number;
  transactionType: string;
  currency: string;
  jurisdiction: string;
  transactionFrequency?: number;
  score?: number;
}

export interface RiskStrategyRuleTestRequest {
  inputSnapshot: RiskStrategyTestInputSnapshot;
}

export interface RiskStrategyRuleTestResult {
  testId: string;
  versionId: string;
  ruleId: string;
  inputSnapshot: RiskStrategyTestInputSnapshot;
  hit: boolean;
  hitReason: string;
  riskLevel: string;
  testStatus: "not_run" | "passed" | "failed" | string;
  testedBy: string;
  testedAt: string;
  canSubmitAfterTest: boolean;
}

export interface RiskStrategyRuleTestResponse {
  ruleTestResult: RiskStrategyRuleTestResult;
  canSubmitAfterTest: boolean;
}

export interface RiskStrategyEffectivenessRequest {
  measurementWindow?: string;
  thresholdOverride?: number;
  thresholds?: RiskStrategyThresholds;
}

export interface RiskStrategyThresholdSimulation {
  hitsBefore: number;
  hitsAfter: number;
  falsePositiveRateChange: number;
  falseNegativeRateChange: number;
  simulationDeltaLabel: string;
}

export interface RiskStrategyEffectivenessResponse {
  ruleId: string;
  measurementWindow: string;
  totalHits: number;
  falsePositiveRate: number;
  falseNegativeRate: number;
  dataInsufficient: boolean;
  dispositionDistribution: Record<string, number>;
  thresholdSimulation: RiskStrategyThresholdSimulation;
  metricHealthLabel: string;
}
