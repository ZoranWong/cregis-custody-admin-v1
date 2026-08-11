<template>
  <AdminShellLayout>
    <div class="controlled-handoff-page" data-testid="controlled-handoff-page">
      <header class="page-header">
        <div class="page-header__main">
          <p class="page-eyebrow">Access Pending</p>
          <h1 class="page-title">Authenticated</h1>
          <p class="page-subtitle">Your identity is verified but no workspace module is assigned yet.</p>
        </div>
      </header>

      <div class="handoff-strip">
        <div class="handoff-card success">
          <div class="hc-icon">✓</div>
          <div class="hc-content">
            <div class="hc-label">Successfully signed in</div>
            <div class="hc-desc">Your identity has been verified and session is active.</div>
          </div>
        </div>
        <div class="handoff-card warning">
          <div class="hc-icon">!</div>
          <div class="hc-content">
            <div class="hc-label">No workspace available</div>
            <div class="hc-desc">{{ handoffReason }}</div>
          </div>
        </div>
      </div>

      <div class="primary-card">
        <h2>Visit Personal Center</h2>
        <p class="pc-desc">Manage your security settings and recovery credentials while you wait for access assignment.</p>
        <button class="btn btn-primary" type="button" @click="goToPersonalCenter">Go to Personal Center →</button>
      </div>

      <div class="handoff-signout">
        <button class="signout-link" type="button" @click="signOut">Sign out securely</button>
      </div>
    </div>
  </AdminShellLayout>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useRouter } from "vue-router";
import AdminShellLayout from "@/layouts/AdminShellLayout.vue";
import { useSessionStore } from "@/stores/session";
import { useAuthBootstrapStore } from "@/stores/authBootstrap";
import { useNavigationStore } from "@/stores/navigation";
import { clearPendingAuthDestination } from "@/api/auth";

const DEFAULT_REASON =
  "Your account hasn't been assigned to any workspace role yet. Contact your administrator for access.";

const router = useRouter();
const sessionStore = useSessionStore();
const authBootstrapStore = useAuthBootstrapStore();
const navigationStore = useNavigationStore();

const handoffReason = computed(() => {
  return authBootstrapStore.postAuthRoute?.handoffReasonSummary
    || authBootstrapStore.strongAuth?.postAuthRoute?.handoffReasonSummary
    || DEFAULT_REASON;
});

async function goToPersonalCenter(): Promise<void> {
  await router.push({ name: "personal-center" });
}

async function signOut(): Promise<void> {
  clearPendingAuthDestination();
  navigationStore.setUserMenuOpen(false);
  navigationStore.resetShellMetrics();
  authBootstrapStore.clearStrongAuth();
  authBootstrapStore.clearPending();
  authBootstrapStore.clearPostAuthRoute();
  sessionStore.clearSession();
  await router.replace({ name: "login" });
}
</script>

<style scoped>
.controlled-handoff-page {
  display: grid;
  gap: 14px;
}

.handoff-strip {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.handoff-card {
  padding: 14px 16px;
  border-radius: 10px;
  background: #fff;
  border: 1px solid var(--ink-200);
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.hc-icon {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 12px;
  flex-shrink: 0;
}

.handoff-card.success .hc-icon {
  background: var(--success-50);
  color: var(--success-700);
}

.handoff-card.warning .hc-icon {
  background: var(--warning-50);
  color: var(--warning-700);
}

.hc-content {
  flex: 1;
}

.hc-label {
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 2px;
}

.handoff-card.success .hc-label {
  color: var(--success-700);
}

.handoff-card.warning .hc-label {
  color: var(--warning-700);
}

.hc-desc {
  margin-top: 2px;
  font-size: 12px;
  color: var(--ink-600);
  line-height: 1.45;
}

.primary-card {
  padding: 18px;
  border-radius: 10px;
  background: #fff;
  border: 1px solid var(--ink-200);
  margin-bottom: 0;
}

.primary-card h2 {
  font-size: 15px;
  font-weight: 600;
  color: var(--ink-950);
  margin-bottom: 10px;
}

.pc-desc {
  font-size: 13px;
  color: var(--ink-600);
  line-height: 1.55;
  margin-bottom: 16px;
}

.btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 9px 18px;
  border-radius: 8px;
  border: none;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.btn-primary {
  background: var(--accent-600);
  color: #fff;
}

.btn-primary:hover {
  background: var(--accent-700);
}

.handoff-signout {
  margin-top: 20px;
}

.signout-link {
  border: none;
  background: transparent;
  font-size: 13px;
  color: var(--ink-500);
  font-weight: 500;
  cursor: pointer;
  padding: 0;
}
</style>
