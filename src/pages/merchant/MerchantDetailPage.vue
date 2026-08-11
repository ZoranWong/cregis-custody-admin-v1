<template>
  <AdminShellLayout>
    <div v-if="loading || !detail" class="detail-shell">
      <div class="panel">
        <div class="panel-body">
          <div class="panel-loading-skeleton" aria-hidden="true">
            <div class="skeleton-row">
              <span class="skeleton-line medium"></span>
              <span class="skeleton-chip"></span>
            </div>
            <div class="skeleton-card-grid detail-skeleton-grid">
              <div v-for="index in 4" :key="index" class="skeleton-card">
                <span class="skeleton-line short"></span>
                <span class="skeleton-line medium"></span>
                <span class="skeleton-line long"></span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div v-else class="detail-shell merchant-detail-page" data-testid="merchant-detail-page">
      <section class="top-grid">
        <article class="panel">
          <div class="panel-head">
            <div class="panel-head-copy">
              <strong>Object</strong>
              <span>Primary merchant identity used for operations query and routing.</span>
            </div>
            <span class="panel-chip" :class="chipTone(detail.statusLabel)">{{ detail.statusLabel || "Unknown" }}</span>
          </div>
          <div class="panel-body">
            <div class="info-grid">
              <div class="info-block">
                <div class="info-label">Merchant</div>
                <div class="info-value">{{ detail.merchantName || "-" }}</div>
              </div>
              <div class="info-block">
                <div class="info-label">ID</div>
                <div class="info-value">{{ detail.code || "-" }}</div>
              </div>
              <div class="info-block">
                <div class="info-label">Segment</div>
                <div class="info-value">{{ detail.merchantTypeLabel || "-" }}</div>
              </div>
              <div class="info-block">
                <div class="info-label">Industry</div>
                <div class="info-value">{{ detail.industryType || "-" }}</div>
              </div>
            </div>
          </div>
        </article>

        <article class="panel">
          <div class="panel-head">
            <div class="panel-head-copy">
              <strong>Handling context</strong>
              <span>Current operator watch, routing, and latest merchant-facing pressure.</span>
            </div>
            <span class="panel-chip" :class="chipTone(detail.onboardingStatusLabel || detail.statusLabel)">{{ detail.onboardingStatusLabel || "No onboarding case" }}</span>
          </div>
          <div class="panel-body">
            <div class="summary-list">
              <div v-for="item in handlingItems" :key="item.title + item.value" class="summary-item">
                <span class="summary-dot" :class="item.tone"></span>
                <div>
                  <div class="summary-main">{{ item.title }}</div>
                  <div class="summary-sub">{{ item.copy }}</div>
                </div>
                <div class="summary-value">{{ item.value }}</div>
              </div>
            </div>
          </div>
        </article>
      </section>

      <section class="detail-grid">
        <article class="panel">
          <div class="panel-head">
            <div class="panel-head-copy">
              <strong>Merchant profile</strong>
              <span>Core profile, contact, and registration detail visible to Operations.</span>
            </div>
            <span class="panel-chip info">Profile</span>
          </div>
          <div class="panel-body">
            <div class="summary-list">
              <div v-for="item in profileItems" :key="item.title + item.value" class="summary-item">
                <span class="summary-dot" :class="item.tone"></span>
                <div>
                  <div class="summary-main">{{ item.title }}</div>
                  <div class="summary-sub">{{ item.copy }}</div>
                </div>
                <div class="summary-value">{{ item.value }}</div>
              </div>
            </div>
          </div>
        </article>
        <article class="panel">
          <div class="panel-head">
            <div class="panel-head-copy">
              <strong>Relationship &amp; service</strong>
              <span>Relationship posture, service watch, and latest operator touchpoint.</span>
            </div>
            <span class="panel-chip teal">Service</span>
          </div>
          <div class="panel-body">
            <div class="summary-list">
              <div v-for="item in serviceItems" :key="item.title + item.value" class="summary-item">
                <span class="summary-dot" :class="item.tone"></span>
                <div>
                  <div class="summary-main">{{ item.title }}</div>
                  <div class="summary-sub">{{ item.copy }}</div>
                </div>
                <div class="summary-value">{{ item.value }}</div>
              </div>
            </div>
          </div>
        </article>
        <article class="panel">
          <div class="panel-head">
            <div class="panel-head-copy">
              <strong>Renewal watch</strong>
              <span>Current cycle pressure, review linkage, and the next operator checkpoint for this merchant.</span>
            </div>
            <span class="panel-chip" :class="chipTone(detail.onboardingStatusLabel)">{{ detail.onboardingStatusLabel || "Renewal" }}</span>
          </div>
          <div class="panel-body">
            <div class="summary-list">
              <div v-for="item in renewalItems" :key="item.title + item.value" class="summary-item">
                <span class="summary-dot" :class="item.tone"></span>
                <div>
                  <div class="summary-main">{{ item.title }}</div>
                  <div class="summary-sub">{{ item.copy }}</div>
                </div>
                <div class="summary-value">{{ item.value }}</div>
              </div>
            </div>
          </div>
        </article>
        <article class="panel">
          <div class="panel-head">
            <div class="panel-head-copy">
              <strong>Activity log</strong>
              <span>Recent merchant-level events visible to the operations surface.</span>
            </div>
            <span class="panel-chip info">{{ activityItems.length }} events</span>
          </div>
          <div class="panel-body">
            <div class="summary-list">
              <div v-for="item in activityItems" :key="item.title" class="summary-item">
                <span class="summary-dot" :class="item.tone"></span>
                <div>
                  <div class="summary-main">{{ item.title }}</div>
                  <div class="summary-sub">{{ item.copy }}</div>
                </div>
                <div class="summary-value">{{ item.value }}</div>
              </div>
            </div>
          </div>
        </article>
      </section>

      <section class="action-grid merchant-action-grid merchant-detail-actions">
        <div class="action-card" data-testid="merchant-detail-renewal-card">
          <div class="action-label">Open renewal queue</div>
          <div class="action-copy">{{ renewalActionCopy }}</div>
          <button data-testid="merchant-detail-back" class="btn btn-secondary btn-sm" type="button" @click="backToList">Renewal</button>
        </div>
        <div class="action-card" data-testid="merchant-detail-vasp-card">
          <div class="action-label">Open VASP profile</div>
          <div class="action-copy">{{ vaspActionCopy }}</div>
          <button data-testid="merchant-detail-copy-code" class="btn btn-secondary btn-sm" type="button" @click="copyMerchantCode">VASP profile</button>
        </div>
        <div class="action-card" data-testid="merchant-detail-service-card">
          <div class="action-label">Service quality</div>
          <div class="action-copy">{{ serviceActionCopy }}</div>
          <button class="btn btn-secondary btn-sm" type="button" @click="backToList">Service</button>
        </div>
        <div class="action-card" data-testid="merchant-detail-onboarding-card">
          <div class="action-label">Open KYB</div>
          <div class="action-copy">{{ onboardingActionCopy }}</div>
          <button data-testid="merchant-detail-open-onboarding" class="btn btn-secondary btn-sm" type="button" @click="openOnboarding">{{ onboardingActionCta }}</button>
        </div>
      </section>
    </div>
  </AdminShellLayout>
</template>

<script setup lang="ts">
import { computed } from "vue";
import AdminShellLayout from "@/layouts/AdminShellLayout.vue";
import { useMerchantDetail } from "@/features/merchant/useMerchantDetail";
import { formatDateTime } from "@/utils/format";

const { loading, detail, backToList, openOnboarding, copyMerchantCode } = useMerchantDetail();

const onboardingActionLabel = computed(() => {
  if (detail.value?.onboardingCaseNo) {
    return "Open onboarding case";
  }
  return "Open onboarding queue";
});

const onboardingActionCopy = computed(() => {
  if (detail.value?.onboardingSummary) {
    return detail.value.onboardingSummary;
  }
  return "Open the onboarding workbench to create or continue the current review package.";
});

const onboardingActionCta = computed(() => {
  if (detail.value?.onboardingCaseNo) {
    return "Open case";
  }
  return "Open onboarding";
});

const renewalActionCopy = computed(() => detail.value?.overviewSummary
  || "Return to the merchant queue with this merchant highlighted for the next operator checkpoint.");

const vaspActionCopy = computed(() => detail.value?.profileSummary
  || "Use the canonical merchant identifier when handing this merchant into entity-level due diligence.");

const serviceActionCopy = computed(() => detail.value?.pageSummary
  || "Return to the current operations surface to continue merchant-level watch and service follow-up.");

const handlingItems = computed(() => {
  const current = detail.value;
  if (!current) {
    return [];
  }
  return [
    {
      title: current.onboardingCaseNo ? `Onboarding ${current.onboardingCaseNo}` : "No active onboarding case",
      copy: current.onboardingSummary || "Open the onboarding queue to start or review a case.",
      value: current.onboardingStatusLabel || "Queue",
      tone: "info"
    },
    {
      title: "Merchant status",
      copy: current.pageSummary || current.overviewSummary || "Current merchant record used for operator query and handoff.",
      value: current.statusLabel || "Overview",
      tone: chipTone(current.statusLabel)
    },
    {
      title: "Latest merchant update",
      copy: current.updateTime ? `Last merchant update recorded on ${formatDateTime(current.updateTime)}.` : "No merchant activity has been recorded yet.",
      value: "Updated",
      tone: "teal"
    }
  ];
});

const profileItems = computed(() => {
  const current = detail.value;
  if (!current) {
    return [];
  }
  return [
    {
      title: "Business profile",
      copy: current.profileSummary || current.pageSummary || "Core merchant profile still being assembled for this record.",
      value: current.merchantTypeLabel || "Profile",
      tone: "info"
    },
    {
      title: "Merchant type",
      copy: current.merchantTypeLabel || "No merchant type recorded.",
      value: "Type",
      tone: "success"
    },
    {
      title: "Primary contact",
      copy: current.email || "No contact email recorded.",
      value: "Contact",
      tone: "teal"
    },
    {
      title: "Merchant status",
      copy: current.statusLabel || "No merchant status recorded.",
      value: "State",
      tone: chipTone(current.statusLabel)
    }
  ];
});

const serviceItems = computed(() => {
  const current = detail.value;
  if (!current) {
    return [];
  }
  return [
    {
      title: "Relationship summary",
      copy: current.overviewSummary || "No merchant overview is available yet.",
      value: "Overview",
      tone: "info"
    },
    {
      title: "Service posture",
      copy: current.profileSummary || "Profile detail still being completed.",
      value: "Service",
      tone: "warn"
    },
    {
      title: "Latest touchpoint",
      copy: current.updateTime ? `Operator-visible merchant record last changed on ${formatDateTime(current.updateTime)}.` : "No recent service touchpoint is available yet.",
      value: "Follow-up",
      tone: "teal"
    }
  ];
});

const renewalItems = computed(() => {
  const current = detail.value;
  if (!current) {
    return [];
  }
  return [
    {
      title: current.onboardingCaseNo ? "Current cycle" : "Current cycle",
      copy: current.onboardingCaseNo || "No active KYB case is linked to this merchant yet.",
      value: "Cycle",
      tone: "info"
    },
    {
      title: "Retention risk",
      copy: current.onboardingSummary || current.pageSummary || "Merchant watch remains on the current operations surface until review work resumes.",
      value: current.onboardingStatusLabel || "Watch",
      tone: "warn"
    },
    {
      title: "Next step",
      copy: current.onboardingCaseNo ? "Route back into the current KYB case for review and decision work." : "Route into the KYB queue when document or entity review needs to start.",
      value: current.onboardingCaseNo ? "KYB" : "Queue",
      tone: "teal"
    }
  ];
});

const activityItems = computed(() => {
  const current = detail.value;
  if (!current) {
    return [];
  }
  return [
    {
      title: `${formatDateLabel(current.createTime)} · Merchant record created`,
      copy: current.createTime ? formatDateTime(current.createTime) : "Creation time is unavailable.",
      value: formatTimeLabel(current.createTime),
      tone: "info"
    },
    {
      title: `${formatDateLabel(current.updateTime)} · Latest merchant update`,
      copy: current.updateTime ? formatDateTime(current.updateTime) : "Latest update time is unavailable.",
      value: formatTimeLabel(current.updateTime),
      tone: "warn"
    },
    {
      title: "Current operator summary",
      copy: current.pageSummary || current.overviewSummary || "Merchant detail is acting as the current operations surface.",
      value: "Context",
      tone: "teal"
    }
  ];
});

function chipTone(value?: string): string {
  const normalized = (value || "").toLowerCase();
  if (normalized.includes("active")) {
    return "success";
  }
  if (normalized.includes("frozen") || normalized.includes("cancelled")) {
    return "danger";
  }
  return "warn";
}

function formatDateLabel(value?: string): string {
  if (!value) {
    return "No date";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return `${date.toLocaleString("en-US", { month: "short" })} ${String(date.getDate()).padStart(2, "0")}`;
}

function formatTimeLabel(value?: string): string {
  if (!value) {
    return "-";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  });
}
</script>
