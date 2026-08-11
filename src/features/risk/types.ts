import type {
  TicketAuditEvent,
  TicketComment,
  TicketDetailView,
  TicketEvidenceRef,
  TicketPagination,
  TicketSla
} from "@/features/tickets/types";

export type RiskQueueTab = "disposition" | "approval";
export type RiskCaseStatus = "pending" | "reviewing" | "pending_approval" | "approved" | "rejected" | "escalated";
export type RiskPriority = "high" | "medium" | "low";
export type RiskAdjudicationDecision = "approve" | "reject" | "request_supplement" | "escalate";
export type RiskEscalationReason = "high_complexity" | "regulatory_risk" | "policy_violation" | "cross_border";

export interface RiskCaseQueueRequest {
  tab?: RiskQueueTab;
  priority?: RiskPriority;
  riskType?: string;
  merchantName?: string;
  status?: RiskCaseStatus;
  page?: number;
  pageSize?: number;
}

export interface RiskCaseQueueItem {
  ticketId: string;
  ticketNumber: string;
  caseId: string;
  priority: RiskPriority | string;
  merchantName: string;
  riskType: string;
  submittedAt: string;
  sla?: TicketSla | null;
  status: RiskCaseStatus | string;
  assigneeName?: string | null;
  assigneeInitials?: string | null;
  ticketVersion: number;
}

export interface RiskCaseQueueResponse {
  items: RiskCaseQueueItem[];
  pagination: TicketPagination;
  filterOptions: Record<string, string[]>;
}

export interface RiskCaseProjection {
  ticketId: string;
  caseId: string;
  caseNumber: string;
  merchantRefId?: string;
  riskType: string;
  riskLevel: string;
  status: RiskCaseStatus | string;
  domainPriority: string;
  domainSummary?: string;
  readonlyAfterEscalation: boolean;
  rawProjection: Record<string, unknown>;
}

export interface KytSummary {
  riskScore: number;
  riskCategory: string;
  matchHits: Array<Record<string, unknown>>;
  rawReportAvailable: boolean;
  provider: string;
  queryTime: string;
}

export interface MerchantContextSnapshot {
  merchantName: string;
  merchantType: string;
  merchantStatus: string;
  onboardedAt: string;
  recentTxCount30d: number;
  recentTxVolume30d: string;
  recentTxSummary30d: string;
}

export interface RiskDisposition {
  opinion?: string;
  notes?: string;
  submitEnabled: boolean;
  caseClaimedByOther: boolean;
  escalated: boolean;
}

export interface RiskAdjudication {
  decision?: RiskAdjudicationDecision | string;
  opinion?: string;
  submitEnabled: boolean;
  timeoutWarning: boolean;
  escalatedReadonly: boolean;
  reviewerDispositionOpinion?: string;
  reviewerName?: string;
  reviewedAt?: string;
}

export interface RiskEscalation {
  reason: RiskEscalationReason | string;
  notes?: string;
  confirmed: boolean;
  complianceTicketId?: string;
  complianceTicketType?: string;
}

export interface RiskFollowUpRef {
  ticketId: string;
  ticketType: string;
  displayStatus: string;
}

export interface RiskCaseDetailResponse {
  ticketShell: TicketDetailView;
  riskCase: RiskCaseProjection;
  kytSummary: KytSummary;
  merchantContext: MerchantContextSnapshot;
  disposition: RiskDisposition;
  adjudication: RiskAdjudication;
  escalationRequest?: RiskEscalation | null;
  followUpRefs: RiskFollowUpRef[];
  evidenceRefs: TicketEvidenceRef[];
  comments: TicketComment[];
  operationHistory: TicketAuditEvent[];
  availableActions: string[];
  ticketVersion: number;
}

export interface RiskDispositionRequest {
  ticketVersion: number;
  opinion: string;
  notes?: string;
}

export interface RiskAdjudicationRequest {
  ticketVersion: number;
  decision: RiskAdjudicationDecision;
  opinion: string;
}

export interface RiskEscalationRequest {
  ticketVersion: number;
  reason: RiskEscalationReason;
  notes?: string;
  confirmed: boolean;
}

export interface RiskOutboxRequest {
  type?: "Adjudication Result" | "Escalation Notice" | "Supplement Request";
  deliveryStatus?: "delivered" | "pending" | "failed";
  recipient?: string;
  timeRange?: "today" | "7d" | "30d";
  keyword?: string;
  page?: number;
  pageSize?: number;
}

export interface RiskOutboxNotification {
  notificationId: string;
  type: string;
  caseId: string;
  caseMerchant: string;
  recipient: string;
  sentAt: string;
  deliveryStatus: "delivered" | "pending" | "failed" | string;
  body: string;
  decision: string;
  decisionBy: string;
  decidedAt: string;
}

export interface RiskOutboxResponse {
  items: RiskOutboxNotification[];
  pagination: TicketPagination;
  filterOptions: Record<string, string[]>;
}
