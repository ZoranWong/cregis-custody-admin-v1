<template>
  <AdminShellLayout>
    <div class="workbench-page detail-layout" data-testid="ops-merchant-detail-page">
      <header class="page-header">
        <div class="page-header__main">
          <p class="page-eyebrow">Merchant Management</p>
          <h1 class="page-title">{{ detail?.merchant.name || "Merchant detail" }}</h1>
          <p v-if="detail" class="page-subtitle">{{ detail.merchant.merchantId }} · {{ detail.merchant.type }} · {{ detail.merchant.tier }}</p>
        </div>
        <button class="btn btn-secondary" type="button" @click="backToList">Back to list</button>
      </header>

    <section v-if="loading" class="detail-panel state-block">Loading merchant detail...</section>
    <section v-else-if="!detail" class="detail-panel state-block">Merchant detail unavailable.</section>
    <template v-else>
      <section class="detail-grid">
        <article class="detail-panel">
          <h2>Merchant profile</h2>
          <dl class="info-list">
            <div>
              <dt>Merchant ID</dt>
              <dd>{{ detail.merchant.merchantId }}</dd>
            </div>
            <div>
              <dt>Type</dt>
              <dd>{{ detail.merchant.type }}</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd><span class="status-tag" :class="statusTone(detail.merchant.status)">{{ merchantStatusLabel(detail.merchant.status, detail.merchant.statusLabel) }}</span></dd>
            </div>
            <div>
              <dt>Tier</dt>
              <dd>{{ merchantTierLabel(detail.merchant.tier) }}</dd>
            </div>
            <div>
              <dt>Activity</dt>
              <dd>{{ detail.merchant.activityLevel }}</dd>
            </div>
            <div>
              <dt>Expiry</dt>
              <dd>{{ detail.merchant.expiryDate }}</dd>
            </div>
            <div>
              <dt>Owner</dt>
              <dd>{{ detail.owner || "-" }}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{{ detail.email || "-" }}</dd>
            </div>
          </dl>
        </article>

        <article class="detail-panel">
          <h2>Associated group</h2>
          <dl v-if="detail.groupChat" class="info-list">
            <div>
              <dt>Group</dt>
              <dd>{{ detail.groupChat.name }}</dd>
            </div>
            <div>
              <dt>Group ID</dt>
              <dd>{{ detail.groupChat.id }}</dd>
            </div>
            <div>
              <dt>Owner</dt>
              <dd>{{ detail.groupChat.owner }}</dd>
            </div>
          </dl>
          <p v-else class="muted">No associated group has been recorded.</p>
        </article>
      </section>

      <section class="detail-panel">
        <h2>Onboarding source</h2>
        <dl v-if="detail.onboardingSource" class="info-list">
          <div>
            <dt>Application</dt>
            <dd>{{ detail.onboardingSource.applicationId }}</dd>
          </div>
          <div>
            <dt>KYB case</dt>
            <dd>{{ detail.onboardingSource.kybCaseId }}</dd>
          </div>
          <div>
            <dt>Handoff state</dt>
            <dd><span class="status-tag status-tag--success">{{ label(detail.onboardingSource.handoffState) }}</span></dd>
          </div>
          <div>
            <dt>Handoff at</dt>
            <dd>{{ detail.onboardingSource.handoffAt }}</dd>
          </div>
        </dl>
        <p v-if="detail.onboardingSource" class="muted">{{ detail.onboardingSource.summary }}</p>
        <p v-else class="muted">No onboarding handoff source has been recorded.</p>
      </section>

      <section class="detail-panel">
        <h2>Message notification</h2>
        <div class="action-row">
          <button class="btn btn-secondary" type="button" :disabled="sending" @click="sendNotification({ title: 'Renewal reminder', type: 'renewal_reminder', content: 'Renewal reminder sent from Merchant Management.' })">
            Send renewal reminder
          </button>
          <button class="btn btn-primary" type="button" :disabled="sending" @click="sendNotification({ title: 'Operations announcement', type: 'announcement', content: 'Operations announcement sent from Merchant Management.' })">
            Send announcement
          </button>
        </div>
      </section>

      <section class="detail-grid">
        <article class="detail-panel">
          <h2>Operation timeline</h2>
          <div v-for="record in detail.traceRecords" :key="`${record.timestamp}-${record.description}`" class="timeline-row">
            <strong>{{ label(record.type) }}</strong>
            <span>{{ record.timestamp }}</span>
            <p>{{ record.description }}</p>
          </div>
        </article>

        <article class="detail-panel">
          <h2>Notification records</h2>
          <div v-for="record in detail.notificationRecords" :key="record.id" class="timeline-row">
            <strong>{{ record.title }}</strong>
            <span>{{ label(record.type) }} · {{ record.sentAt }} · {{ record.status }}</span>
            <p>{{ record.receiverCount }} merchant receiver</p>
          </div>
          <p v-if="!detail.notificationRecords.length" class="muted">No notifications have been sent to this merchant.</p>
        </article>
      </section>
    </template>
    </div>
  </AdminShellLayout>
</template>

<script setup lang="ts">
import AdminShellLayout from "@/layouts/AdminShellLayout.vue";
import { useOpsMerchantDetail } from "@/features/ops/useMerchantDetail";

const { loading, sending, detail, backToList, sendNotification } = useOpsMerchantDetail();

function label(value: string): string {
  return value.replaceAll("_", " ");
}

function merchantStatusLabel(status: string, fallback: string): string {
  const normalized = normalizeCode(status);
  if (normalized === "normal" || normalized === "active") return "Active";
  if (normalized === "renewal_warning") return "Pending";
  if (normalized === "disabled" || normalized === "inactive") return "Inactive";
  if (normalized === "frozen") return "Frozen";
  if (normalized === "cancelled" || normalized === "canceled") return "Cancelled";
  if (normalized === "expired") return "Expired";
  return fallback;
}

function merchantTierLabel(tier: string): string {
  const normalized = normalizeCode(tier);
  if (normalized === "strategic") return "Gold";
  if (normalized === "growth") return "Silver";
  return tier || "-";
}

function statusTone(status: string): string {
  const normalized = normalizeCode(status);
  if (normalized === "normal" || normalized === "active") {
    return "status-tag--success";
  }
  if (normalized === "expired" || normalized === "disabled" || normalized === "inactive" || normalized === "cancelled" || normalized === "canceled") {
    return "status-tag--danger";
  }
  return "status-tag--warning";
}

function normalizeCode(value: string): string {
  return (value || "").trim().toLowerCase();
}
</script>

<style scoped></style>
