<template>
  <AdminShellLayout>
    <div class="personal-center-route" data-testid="personal-center-page">
      <div class="pc-overlay open" @click="closeDrawer"></div>
      <aside class="pc-drawer open" aria-label="Personal Center">
        <div class="pc-drawer-header">
          <div class="pc-title">
            <h2>Personal Center</h2>
            <div class="pc-account-hint">{{ accountHint }}</div>
          </div>
          <button class="pc-close-btn" type="button" aria-label="Close Personal Center" @click="closeDrawer">
            ×
          </button>
        </div>

        <div class="pc-drawer-body">
          <template v-if="summary">
            <div class="pc-status-strip">
              <div class="pc-status-pill" :class="passkeyPillTone">
                <span class="dot"></span>
                {{ passkeyPillLabel }}
              </div>
              <div class="pc-status-pill" :class="totpPillTone">
                <span class="dot"></span>
                {{ totpPillLabel }}
              </div>
              <div class="pc-status-pill" :class="sessionPillTone">
                <span class="dot"></span>
                {{ sessionPillLabel }}
              </div>
            </div>

            <section class="pc-card">
              <div class="pc-card-top">
                <div>
                  <h3>Passkey</h3>
                  <p>Primary authentication via device biometrics or PIN.</p>
                </div>
                <span class="pc-badge primary">Primary</span>
              </div>
              <div class="pc-cred-row">
                <span class="label">Device Passkey</span>
                <span class="status" :class="passkeyStatusClass">{{ passkeyStatusLabel }}</span>
              </div>
              <div class="pc-card-actions">
                <button
                  class="pc-btn pc-btn-primary"
                  data-testid="personal-center-manage-passkey"
                  type="button"
                  :disabled="registeringPasskey || !passkeySupported || regateBusy"
                  @click="openPasskeyDialog"
                >
                  {{ registeringPasskey ? "Working..." : "Manage Passkey" }}
                </button>
              </div>
            </section>

            <section class="pc-card">
              <div class="pc-card-top">
                <div>
                  <h3>Backup Credentials</h3>
                  <p>Fallback methods when passkey is unavailable.</p>
                </div>
                <span class="pc-badge fallback">Fallback</span>
              </div>
              <div class="pc-cred-row">
                <span class="label">TOTP Authenticator</span>
                <span class="status" :class="totpStatusClass">{{ totpStatusLabel }}</span>
              </div>
              <div class="pc-cred-row">
                <span class="label">Recovery Codes</span>
                <span class="status" :class="recoveryStatusClass">{{ recoveryStatusLabel }}</span>
              </div>
              <div class="pc-card-actions">
                <button
                  class="pc-btn pc-btn-secondary"
                  data-testid="personal-center-manage-totp"
                  type="button"
                  :disabled="regateBusy"
                  @click="bootstrapTotpDialog"
                >
                  Manage TOTP
                </button>
                <button
                  class="pc-btn pc-btn-secondary"
                  data-testid="personal-center-refresh-recovery"
                  type="button"
                  :disabled="refreshingRecoveryCodes || regateBusy"
                  @click="openRecoveryDialog"
                >
                  {{ refreshingRecoveryCodes ? "Refreshing..." : "Refresh Codes" }}
                </button>
                <button
                  class="pc-btn pc-btn-link"
                  data-testid="personal-center-change-password"
                  type="button"
                  :disabled="regateBusy"
                  @click="openPasswordDialog"
                >
                  Change Password
                </button>
              </div>
            </section>

            <section class="pc-card">
              <div class="pc-card-top">
                <div>
                  <h3>Active Sessions</h3>
                  <p>Revoke any session you don't recognize.</p>
                </div>
              </div>
              <div v-if="currentSession" class="pc-session-item">
                <div>
                  <div class="device">{{ currentSession.deviceLabel }}</div>
                  <div class="meta">{{ sessionMeta(currentSession) }}</div>
                </div>
                <span class="current-tag">Current</span>
              </div>
              <div
                v-for="session in otherSessions"
                :key="session.sessionId"
                class="pc-session-item"
              >
                <div>
                  <div class="device">{{ session.deviceLabel }}</div>
                  <div class="meta">{{ sessionMeta(session) }}</div>
                </div>
                <button
                  class="pc-btn pc-btn-secondary pc-btn-inline"
                  type="button"
                  :disabled="revokingSessionId === session.sessionId || regateBusy"
                  @click="openRevokeSessionDialog(session.sessionId)"
                >
                  {{ revokingSessionId === session.sessionId ? "Revoking..." : "Revoke" }}
                </button>
              </div>
              <div class="pc-card-actions">
                <button
                  class="pc-btn pc-btn-secondary"
                  type="button"
                  :disabled="refreshingSessions || regateBusy"
                  @click="refreshSessions"
                >
                  {{ refreshingSessions ? "Refreshing..." : "Refresh Sessions" }}
                </button>
                <button
                  class="pc-btn pc-btn-secondary"
                  data-testid="personal-center-revoke-all"
                  type="button"
                  :disabled="!otherSessions.length || regateBusy"
                  @click="openRevokeAllDialog"
                >
                  Revoke All Others
                </button>
              </div>
            </section>

            <div class="pc-notice">
              <strong>Security Notice:</strong>
              High-risk changes may trigger re-authentication. If you lose access to all methods,
              <a v-if="supportHref" :href="supportHref">contact support</a>
              <span v-else>contact support</span>.
            </div>
          </template>

          <section v-else-if="loadError" class="pc-card">
            <div class="pc-card-top">
              <div>
                <h3>Unable to load Personal Center</h3>
                <p>{{ loadError }}</p>
              </div>
            </div>
            <div class="pc-card-actions">
              <button class="pc-btn pc-btn-primary" type="button" @click="reload">Retry</button>
            </div>
          </section>

          <section v-else class="pc-card">
            <div class="pc-card-top">
              <div>
                <h3>Loading Personal Center</h3>
                <p>Fetching your current security posture and active sessions.</p>
              </div>
            </div>
          </section>
        </div>
      </aside>

      <div v-if="activeDialog" class="dialog-overlay" @click.self="clearDialogState">
        <div class="dialog-box">
          <template v-if="activeDialog === 'passkey'">
            <div class="dialog-header">
              <div>
                <h3>Manage Passkey</h3>
                <p>Add or refresh the passkey used as your primary credential.</p>
              </div>
              <button class="dialog-close" type="button" @click="clearDialogState">×</button>
            </div>
            <div class="dialog-body">
              <p class="dialog-copy">
                Passkey uses your device biometrics or PIN for phishing-resistant sign-in. Registration may require fresh verification.
              </p>
            </div>
            <div class="dialog-footer">
              <button class="pc-btn pc-btn-secondary" type="button" @click="clearDialogState">Cancel</button>
              <button
                class="pc-btn pc-btn-primary"
                data-testid="personal-center-passkey-confirm"
                type="button"
                :disabled="registeringPasskey || !passkeySupported || regateBusy"
                @click="managePasskey"
              >
                {{ registeringPasskey ? "Working..." : "Add Passkey" }}
              </button>
            </div>
          </template>

          <template v-else-if="activeDialog === 'totp'">
            <div class="dialog-header">
              <div>
                <h3>TOTP Authenticator</h3>
                <p>Scan the QR code, then enter the 6-digit code to verify.</p>
              </div>
              <button class="dialog-close" type="button" @click="clearDialogState">×</button>
            </div>
            <div class="dialog-body">
              <div class="dialog-qr">
                <img v-if="totpSetup?.qrCodeBase64" :src="totpSetup.qrCodeBase64" alt="TOTP QR code">
                <span v-else>Preparing QR Code</span>
              </div>
              <p v-if="totpSetup?.manualKey" class="dialog-inline-copy">
                Or enter manually: <strong>{{ totpSetup.manualKey }}</strong>
              </p>
              <label class="dialog-field">
                <span>Verification code</span>
                <input v-model="totpDialogCode" type="text" inputmode="numeric" maxlength="6" placeholder="123456">
              </label>
            </div>
            <div class="dialog-footer">
              <button class="pc-btn pc-btn-secondary" type="button" @click="clearDialogState">Cancel</button>
              <button
                class="pc-btn pc-btn-primary"
                data-testid="personal-center-totp-confirm"
                type="button"
                :disabled="totpDialogCode.length !== 6"
                @click="submitTotpDialog"
              >
                Verify
              </button>
            </div>
          </template>

          <template v-else-if="activeDialog === 'recovery'">
            <div class="dialog-header">
              <div>
                <h3>Recovery Codes</h3>
                <p>Save these codes somewhere safe. Each code can only be used once.</p>
              </div>
              <button class="dialog-close" type="button" @click="clearDialogState">×</button>
            </div>
            <div class="dialog-body">
              <template v-if="recoveryBundle">
                <div class="dialog-recovery-codes" data-testid="personal-center-recovery-bundle">
                  <code v-for="code in recoveryBundle.recoveryCodes" :key="code">{{ code }}</code>
                </div>
                <p class="pc-inline-note">This bundle is displayed once.</p>
              </template>
              <template v-else>
                <p class="dialog-copy">
                  Refresh recovery codes to replace the currently stored backup bundle.
                </p>
              </template>
            </div>
            <div class="dialog-footer">
              <button class="pc-btn pc-btn-secondary" type="button" @click="clearDialogState">
                {{ recoveryBundle ? "Done" : "Cancel" }}
              </button>
              <button
                v-if="!recoveryBundle"
                class="pc-btn pc-btn-primary"
                type="button"
                :disabled="refreshingRecoveryCodes || regateBusy"
                @click="manageRecoveryCodes"
              >
                {{ refreshingRecoveryCodes ? "Refreshing..." : "Refresh Codes" }}
              </button>
            </div>
          </template>

          <template v-else-if="activeDialog === 'password'">
            <div class="dialog-header">
              <div>
                <h3>Change Password</h3>
                <p>Enter your current password and choose a new one.</p>
              </div>
              <button class="dialog-close" type="button" @click="clearDialogState">×</button>
            </div>
            <div class="dialog-body">
              <label class="dialog-field">
                <span>Current Password</span>
                <input v-model="passwordForm.currentPassword" type="password" autocomplete="current-password">
              </label>
              <label class="dialog-field">
                <span>New Password</span>
                <input v-model="passwordForm.nextPassword" type="password" autocomplete="new-password">
              </label>
              <label class="dialog-field">
                <span>Confirm New Password</span>
                <input v-model="passwordForm.confirmPassword" type="password" autocomplete="new-password">
              </label>
              <p v-if="passwordChangeSummary" class="dialog-success">{{ passwordChangeSummary }}</p>
            </div>
            <div class="dialog-footer">
              <button class="pc-btn pc-btn-secondary" type="button" @click="clearDialogState">Cancel</button>
              <button
                class="pc-btn pc-btn-primary"
                data-testid="personal-center-password-confirm"
                type="button"
                :disabled="!canSubmitPassword"
                @click="submitPasswordDialog"
              >
                Save
              </button>
            </div>
          </template>

          <template v-else-if="activeDialog === 'revoke-single'">
            <div class="dialog-header">
              <div>
                <h3>Revoke Session</h3>
                <p>This will sign out the selected device immediately.</p>
              </div>
              <button class="dialog-close" type="button" @click="clearDialogState">×</button>
            </div>
            <div class="dialog-body">
              <div class="dialog-confirm-icon warning">!</div>
              <p class="dialog-confirm-text">
                Are you sure you want to revoke the session for <strong>{{ revokeTargetLabel }}</strong>?
              </p>
            </div>
            <div class="dialog-footer">
              <button class="pc-btn pc-btn-secondary" type="button" @click="clearDialogState">Cancel</button>
              <button
                class="pc-btn pc-btn-danger"
                data-testid="personal-center-revoke-single-confirm"
                type="button"
                :disabled="!revokeTargetLabel || !!revokingSessionId"
                @click="submitRevokeSessionDialog"
              >
                {{ revokingSessionId ? "Revoking..." : "Revoke Session" }}
              </button>
            </div>
          </template>

          <template v-else-if="activeDialog === 'revoke-all'">
            <div class="dialog-header">
              <div>
                <h3>Revoke All Other Sessions</h3>
                <p>This will sign out all devices except the one you're currently using.</p>
              </div>
              <button class="dialog-close" type="button" @click="clearDialogState">×</button>
            </div>
            <div class="dialog-body">
              <div class="dialog-confirm-icon danger">!</div>
              <p class="dialog-confirm-text">
                This action cannot be undone. All other active sessions will be <strong>immediately terminated</strong>.
              </p>
            </div>
            <div class="dialog-footer">
              <button class="pc-btn pc-btn-secondary" type="button" @click="clearDialogState">Cancel</button>
              <button
                class="pc-btn pc-btn-danger"
                data-testid="personal-center-revoke-all-confirm"
                type="button"
                :disabled="!otherSessions.length"
                @click="submitRevokeAllDialog"
              >
                Revoke All
              </button>
            </div>
          </template>
        </div>
      </div>
    </div>
  </AdminShellLayout>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import { useRouter } from "vue-router";
import AdminShellLayout from "@/layouts/AdminShellLayout.vue";
import { useAuthBootstrapStore } from "@/stores/authBootstrap";
import { useSessionStore } from "@/stores/session";
import { usePersonalCenter } from "@/features/personal-center/usePersonalCenter";
import { formatDateTime, resolveRoleLabel } from "@/utils/format";
import type { PersonalCenterSessionSummary } from "@/types/models";

const router = useRouter();
const authBootstrapStore = useAuthBootstrapStore();
const sessionStore = useSessionStore();
const {
  summary,
  currentSession,
  otherSessions,
  recoveryBundle,
  loadError,
  passkeySupported,
  registeringPasskey,
  refreshingRecoveryCodes,
  refreshingSessions,
  revokingSessionId,
  regateBusy,
  totpSetup,
  passwordChangeSummary,
  activeDialog,
  revokeTargetSessionId,
  load,
  refreshSessions,
  openPasskeyDialog,
  openRecoveryDialog,
  openPasswordDialog,
  openRevokeAllDialog,
  openRevokeSessionDialog,
  managePasskey,
  manageRecoveryCodes,
  confirmRevokeSession,
  bootstrapTotpDialog,
  completeTotpDialog,
  submitPasswordChange,
  revokeAllOthers,
  clearDialogState,
} = usePersonalCenter();

const totpDialogCode = ref("");
const passwordForm = reactive({
  currentPassword: "",
  nextPassword: "",
  confirmPassword: "",
});

const roleLabel = computed(() => resolveRoleLabel(sessionStore.session?.user.roles));

const accountHint = computed(() => {
  const email = summary.value?.accountSummary.email || sessionStore.session?.user.email || "authorized@cregis.local";
  return `${email} · ${roleLabel.value}`;
});

const supportHref = computed(() => summary.value?.contactSupportEntry?.destinationOrChannel || null);

const passkeyPillLabel = computed(() => {
  return summary.value?.passkeyStatus.state === "active" ? "Passkey Active" : "Passkey Attention";
});

const passkeyPillTone = computed(() => {
  return summary.value?.passkeyStatus.state === "active" ? "ok" : "warn";
});

const totpPillLabel = computed(() => {
  return summary.value?.fallbackSecurityStatus.totpState === "active" ? "TOTP Enabled" : "TOTP Pending";
});

const totpPillTone = computed(() => {
  return summary.value?.fallbackSecurityStatus.totpState === "active" ? "ok" : "warn";
});

const sessionPillLabel = computed(() => {
  const count = otherSessions.value.length + (currentSession.value ? 1 : 0);
  return `${count} Session${count === 1 ? "" : "s"}`;
});

const sessionPillTone = computed(() => {
  return otherSessions.value.length > 0 ? "warn" : "ok";
});

const passkeyStatusLabel = computed(() => {
  return summary.value?.passkeyStatus.state === "active" ? "Registered" : "Not ready";
});

const passkeyStatusClass = computed(() => {
  return summary.value?.passkeyStatus.state === "active" ? "active" : "idle";
});

const totpStatusLabel = computed(() => {
  return summary.value?.fallbackSecurityStatus.totpState === "active" ? "Enabled" : "Not configured";
});

const totpStatusClass = computed(() => {
  return summary.value?.fallbackSecurityStatus.totpState === "active" ? "active" : "idle";
});

const recoveryStatusLabel = computed(() => {
  return summary.value?.fallbackSecurityStatus.recoveryCodesState === "available" ? "Available" : "Needs refresh";
});

const recoveryStatusClass = computed(() => {
  return summary.value?.fallbackSecurityStatus.recoveryCodesState === "available" ? "active" : "idle";
});

const revokeTargetLabel = computed(() => {
  const session = otherSessions.value.find((item) => item.sessionId === revokeTargetSessionId.value);
  return session?.deviceLabel || "";
});

const canSubmitPassword = computed(() => {
  return !!passwordForm.currentPassword.trim()
    && !!passwordForm.nextPassword.trim()
    && passwordForm.nextPassword === passwordForm.confirmPassword;
});

watch(activeDialog, (value) => {
  if (value !== "totp") {
    totpDialogCode.value = "";
  }
  if (value !== "password") {
    passwordForm.currentPassword = "";
    passwordForm.nextPassword = "";
    passwordForm.confirmPassword = "";
  }
});

function reload(): void {
  void load(true);
}

function closeDrawer(): void {
  const target = authBootstrapStore.postAuthRoute?.routeTarget === "controlled_handoff"
    && (authBootstrapStore.postAuthRoute.authorizedEntryIds?.length ?? 0) === 0
    ? { name: "controlled-handoff" as const }
    : { name: "home" as const };
  void router.push(target);
}

function sessionMeta(session: PersonalCenterSessionSummary): string {
  const location = session.locationHint || "Unknown network";
  return `${location} · ${formatDateTime(session.lastActiveAt)}`;
}

async function submitTotpDialog(): Promise<void> {
  const result = await completeTotpDialog(totpDialogCode.value);
  if (result) {
    totpDialogCode.value = "";
  }
}

async function submitPasswordDialog(): Promise<void> {
  if (!canSubmitPassword.value) {
    return;
  }
  const changed = await submitPasswordChange(passwordForm.currentPassword, passwordForm.nextPassword);
  if (changed) {
    passwordForm.currentPassword = "";
    passwordForm.nextPassword = "";
    passwordForm.confirmPassword = "";
  }
}

async function submitRevokeSessionDialog(): Promise<void> {
  await confirmRevokeSession();
}

async function submitRevokeAllDialog(): Promise<void> {
  await revokeAllOthers();
}
</script>

<style scoped>
.personal-center-route {
  min-height: calc(100vh - var(--topbar-height));
}

.pc-overlay {
  display: block;
  position: fixed;
  inset: var(--topbar-height) 0 0 0;
  background: rgba(15, 23, 42, 0.25);
  z-index: 300;
}

.pc-drawer {
  position: fixed;
  top: var(--topbar-height);
  right: 0;
  bottom: 0;
  width: 420px;
  max-width: 100vw;
  background: var(--ink-100);
  border-left: 1px solid var(--ink-200);
  box-shadow: -8px 0 32px rgba(15, 23, 42, 0.12);
  z-index: 310;
  overflow-y: auto;
}

.pc-drawer-header {
  position: sticky;
  top: 0;
  background: #fff;
  border-bottom: 1px solid var(--ink-200);
  padding: 14px 20px;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  z-index: 5;
}

.pc-title h2 {
  font-size: 15px;
  font-weight: 600;
  color: var(--ink-950);
}

.pc-account-hint {
  font-size: 12px;
  color: var(--ink-500);
  margin-top: 1px;
}

.pc-close-btn {
  width: 28px;
  height: 28px;
  border: 1px solid var(--ink-200);
  border-radius: 999px;
  background: #fff;
  color: var(--ink-500);
  font-size: 14px;
  cursor: pointer;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.pc-close-btn:hover {
  background: var(--ink-50);
}

.pc-drawer-body {
  padding: 16px 20px 28px;
}

.pc-status-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 16px;
}

.pc-status-pill {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 5px 10px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 500;
}

.pc-status-pill.ok {
  background: var(--success-50);
  color: var(--success-700);
}

.pc-status-pill.warn {
  background: var(--warning-50);
  color: var(--warning-700);
}

.pc-status-pill .dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
}

.pc-status-pill.ok .dot {
  background: var(--success-500);
}

.pc-status-pill.warn .dot {
  background: var(--warning-500);
}

.pc-card {
  background: #fff;
  border-radius: 12px;
  border: 1px solid var(--ink-200);
  padding: 16px;
  margin-bottom: 12px;
}

.pc-card-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
}

.pc-card-top h3 {
  font-size: 13px;
  font-weight: 600;
  color: var(--ink-950);
}

.pc-card-top p {
  font-size: 12px;
  color: var(--ink-600);
  margin-top: 1px;
  line-height: 1.45;
}

.pc-badge {
  flex-shrink: 0;
  padding: 2px 8px;
  border-radius: 5px;
  font-size: 10px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.pc-badge.primary {
  background: var(--accent-50);
  color: var(--accent-700);
}

.pc-badge.fallback {
  background: var(--ink-50);
  color: var(--ink-700);
}

.pc-cred-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--ink-50);
  margin-bottom: 6px;
}

.pc-cred-row .label {
  font-size: 12px;
  font-weight: 500;
  color: var(--ink-800);
}

.pc-cred-row .status {
  font-size: 11px;
}

.pc-cred-row .status.active {
  color: var(--success-700);
}

.pc-cred-row .status.idle {
  color: var(--ink-500);
}

.pc-card-actions {
  display: flex;
  gap: 6px;
  margin-top: 12px;
  flex-wrap: wrap;
}

.pc-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 8px 14px;
  border-radius: 7px;
  font-size: 12px;
  font-weight: 500;
  border: none;
  cursor: pointer;
  min-height: 36px;
}

.pc-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.pc-btn-primary {
  background: var(--accent-600);
  color: #fff;
}

.pc-btn-primary:hover:not(:disabled) {
  background: var(--accent-700);
}

.pc-btn-secondary {
  background: var(--ink-50);
  color: var(--ink-800);
  border: 1px solid var(--ink-200);
}

.pc-btn-secondary:hover:not(:disabled) {
  background: var(--ink-200);
}

.pc-btn-link {
  background: none;
  color: var(--accent-600);
  padding: 6px 4px;
}

.pc-btn-inline {
  min-height: auto;
  padding: 3px 8px;
  font-size: 11px;
}

.recovery-code-list {
  display: grid;
  gap: 6px;
}

.recovery-code-list code {
  display: block;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--ink-50);
  color: var(--ink-950);
  font-size: 12px;
}

.pc-inline-note {
  margin-top: 10px;
  font-size: 12px;
  color: var(--ink-500);
}

.pc-session-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--ink-50);
  margin-bottom: 6px;
  gap: 10px;
}

.device {
  font-size: 12px;
  font-weight: 500;
  color: var(--ink-800);
}

.meta {
  font-size: 11px;
  color: var(--ink-500);
}

.current-tag {
  font-size: 10px;
  font-weight: 600;
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--accent-50);
  color: var(--accent-700);
}

.pc-notice {
  padding: 10px 14px;
  border-radius: 8px;
  background: var(--ink-50);
  border: 1px solid var(--ink-200);
  font-size: 11px;
  color: var(--ink-600);
  line-height: 1.5;
}

.pc-notice strong {
  color: var(--ink-800);
}

.pc-notice a {
  color: var(--accent-600);
}

.dialog-overlay {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.4);
  display: grid;
  place-items: center;
  z-index: 400;
  padding: 16px;
}

.dialog-box {
  width: min(100%, 420px);
  border-radius: 12px;
  border: 1px solid var(--ink-200);
  background: #fff;
  box-shadow: 0 20px 42px rgba(15, 23, 42, 0.18);
}

.dialog-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 18px 18px 0;
}

.dialog-header h3 {
  font-size: 15px;
  font-weight: 600;
  color: var(--ink-950);
}

.dialog-header p {
  margin-top: 4px;
  font-size: 12px;
  color: var(--ink-600);
  line-height: 1.5;
}

.dialog-close {
  width: 28px;
  height: 28px;
  border: 1px solid var(--ink-200);
  border-radius: 999px;
  background: #fff;
  color: var(--ink-500);
  font-size: 14px;
  cursor: pointer;
}

.dialog-body {
  padding: 18px;
}

.dialog-copy,
.dialog-inline-copy,
.dialog-confirm-text {
  font-size: 13px;
  color: var(--ink-600);
  line-height: 1.6;
}

.dialog-inline-copy {
  margin: 14px 0 0;
  text-align: center;
}

.dialog-field {
  display: grid;
  gap: 6px;
  margin-bottom: 12px;
}

.dialog-field span {
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-700);
}

.dialog-field input {
  min-height: 42px;
  padding: 0 12px;
  border-radius: 8px;
  border: 1px solid var(--ink-200);
  font-size: 13px;
}

.dialog-field input:focus {
  outline: none;
  border-color: var(--accent-600);
  box-shadow: 0 0 0 3px var(--accent-100);
}

.dialog-qr {
  width: 160px;
  height: 160px;
  margin: 0 auto;
  border-radius: 12px;
  border: 1px dashed var(--ink-200);
  display: grid;
  place-items: center;
  overflow: hidden;
}

.dialog-qr img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.dialog-recovery-codes {
  display: grid;
  gap: 8px;
}

.dialog-recovery-codes code {
  display: block;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--ink-50);
  color: var(--ink-950);
  font-size: 12px;
}

.dialog-confirm-icon {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  margin: 0 auto 14px;
  font-size: 18px;
  font-weight: 700;
}

.dialog-confirm-icon.warning {
  background: var(--warning-50);
  color: var(--warning-700);
}

.dialog-confirm-icon.danger {
  background: var(--danger-100);
  color: var(--danger-700);
}

.dialog-confirm-text {
  text-align: center;
}

.dialog-success {
  margin-top: 12px;
  font-size: 12px;
  color: var(--success-700);
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 0 18px 18px;
}

.pc-btn-danger {
  background: var(--danger-700);
  color: #fff;
}

.pc-btn-danger:hover:not(:disabled) {
  background: #991b1b;
}

@media (max-width: 720px) {
  .pc-overlay {
    display: none;
  }

  .pc-drawer {
    width: 100vw;
  }
}
</style>
