<template>
  <AdminShellLayout>
    <div class="workbench-page strategy-page">
      <header class="page-header">
        <div class="page-header__main">
          <p class="page-eyebrow">Risk Strategy</p>
          <h1 class="page-title">Rule Review</h1>
          <p class="page-subtitle">Manager review, compliance submission tracking, and go-live confirmation.</p>
        </div>
        <button class="btn btn-primary" type="button" @click="load">Refresh</button>
      </header>

      <section class="filter-bar" aria-label="Strategy review filters">
        <label>
          Status
          <select :value="filters.reviewStatus || ''" @change="updateFilter({ reviewStatus: ($event.target as HTMLSelectElement).value || undefined })">
            <option value="">All</option>
            <option value="pending_review">Pending review</option>
            <option value="approved_by_manager">Approved</option>
            <option value="rejected_by_manager">Rejected</option>
          </select>
        </label>
        <label>
          Priority
          <select :value="filters.priority || ''" @change="updateFilter({ priority: ($event.target as HTMLSelectElement).value || undefined })">
            <option value="">All</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
          </select>
        </label>
      </section>

      <section class="table-wrap">
        <div v-if="loading" class="state-block">Loading strategy reviews...</div>
        <div v-else-if="errorMessage" class="state-block risk-state--error">{{ errorMessage }}</div>
        <table v-else class="data-table">
          <thead>
            <tr>
              <th>Review</th>
              <th>Status</th>
              <th>Compliance</th>
              <th>Go-live</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="review in reviews" :key="review.reviewId">
              <td>
                <span class="mono-link">{{ review.reviewId }}</span>
                <span class="cell-muted">{{ review.ruleId }} · {{ review.versionId }}</span>
              </td>
              <td><span class="status-tag" :class="statusTone(review.reviewStatus)">{{ label(review.reviewStatus) }}</span></td>
              <td>
                <span>{{ review.complianceTracker?.complianceStatus || "not submitted" }}</span>
                <span class="cell-muted">{{ review.complianceTracker?.pollingIndicator || "" }}</span>
              </td>
              <td>{{ review.goLivePlan?.goLiveStatus || "pending" }}</td>
              <td class="table-actions">
                <button class="btn btn-secondary btn-sm" type="button" :disabled="submitting || review.reviewStatus !== 'pending_review'" @click="approve(review.reviewId)">
                  Approve
                </button>
                <button class="btn btn-secondary btn-sm" type="button" :disabled="submitting || !review.requiresComplianceSubmission" @click="submitCompliance(review.reviewId, compliancePayload(review))">
                  Submit compliance
                </button>
                <button class="btn btn-primary btn-sm" type="button" :disabled="submitting || !review.goLivePlan?.confirmButtonEnabled" @click="confirmGoLive(review.goLivePlan!.goLiveId, goLivePayload())">
                  Go live
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </section>
    </div>
  </AdminShellLayout>
</template>

<script setup lang="ts">
import AdminShellLayout from "@/layouts/AdminShellLayout.vue";
import { useRiskStrategyReview } from "@/features/risk/useRiskStrategyReview";
import type { ComplianceSubmissionRequest, GoLiveConfirmRequest, RiskStrategyReview } from "@/features/risk/strategyGovernanceTypes";

const { filters, loading, submitting, errorMessage, reviews, load, decide, submitCompliance, confirmGoLive, updateFilter } = useRiskStrategyReview();

function approve(reviewId: string): void {
  void decide(reviewId, { reviewAction: "approve", reviewNote: "Approved for compliance final review." });
}

function compliancePayload(review: RiskStrategyReview): ComplianceSubmissionRequest {
  return {
    submissionPayloadSummary: `Submit ${review.versionId} for ML-007 compliance final review.`,
    ruleVersionRef: review.versionId,
    evidenceRefs: [review.ruleId, review.reviewId]
  };
}

function goLivePayload(): GoLiveConfirmRequest {
  return {
    timing: "immediate",
    scopeConfirmation: "Scope matches approved rule version."
  };
}

function label(value: string): string {
  return value.replaceAll("_", " ");
}

function statusTone(status: string): string {
  if (status === "approved_by_manager") {
    return "status-tag--success";
  }
  if (status === "rejected_by_manager") {
    return "status-tag--danger";
  }
  return "status-tag--warning";
}
</script>

<style scoped>
.table-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
