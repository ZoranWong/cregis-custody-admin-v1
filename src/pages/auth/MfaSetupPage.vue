<template>
  <AuthLayout
    kind="mfa"
    eyebrow="Admin security"
    title="Protected operator access with mandatory multi-factor verification."
    copy="Every admin session must complete two-factor verification before it can enter the custody operations workspace. TOTP is required for all operators. Passkey remains optional after the first secure sign-in."
    topbar-status="Security checkpoint"
    topbar-copy="Cregis Custody Admin Portal"
    :chips="['Mandatory MFA', 'Admin-only access', 'Recovery codes required']"
    :principles="principles"
  >
    <div class="auth-card mfa-card" data-testid="mfa-setup-page">
      <div class="mfa-stepper">
        <span class="active">1. Set up TOTP</span>
        <span :class="{ active: !!recoveryCode }">2. Save recovery codes</span>
        <span>3. Verify and enter</span>
      </div>
      <h1>Set up two-factor authentication</h1>
      <p>Scan the QR code with your authenticator app, enter a 6-digit code to activate TOTP, then save the recovery codes before you continue.</p>

      <div v-if="loading && !setup" class="feedback feedback-loading is-visible">
        <strong>Preparing your security setup</strong>
        Generating the authenticator secret and QR code for this account.
      </div>

      <div v-else-if="setup && !recoveryCode" class="mfa-setup-layout" data-testid="mfa-setup-panel">
        <div class="mfa-qr-card">
          <div class="mfa-card-label">Authenticator QR</div>
          <img :src="setup.qrCodeBase64" alt="Authenticator QR code">
          <div class="mfa-secret-row">
            <span>Secret key</span>
            <button class="btn btn-secondary btn-sm" type="button" @click="copySecret">Copy</button>
          </div>
          <code data-testid="mfa-secret-value">{{ setup.secretKey || "-" }}</code>
          <p>Account label: {{ setup.accountName || "-" }}</p>
        </div>

        <div class="mfa-side-stack">
          <form class="mfa-inline-form" @submit.prevent="submit">
            <label for="mfaSetupCode">Verification code</label>
            <input id="mfaSetupCode" v-model="code" data-testid="mfa-setup-code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="123456" required>
            <button class="button button-secondary auth-submit" data-testid="mfa-setup-submit" type="submit" :disabled="submitting || !!recoveryCode">Activate TOTP</button>
          </form>

          <div class="mfa-note-card">
            <strong>What you need</strong>
            <span>Use Google Authenticator, 1Password, Microsoft Authenticator, or any TOTP-compatible app. After activation, you will still complete one more verification step before entering the platform.</span>
          </div>
        </div>
      </div>

      <div v-else-if="recoveryCode" class="mfa-recovery-card" data-testid="mfa-recovery-page">
        <div class="mfa-recovery-head">
          <div>
            <strong>Recovery codes</strong>
            <span>Store these codes offline. Each code can be used once if you lose access to your authenticator app.</span>
          </div>
          <button class="btn btn-secondary btn-sm" type="button" @click="copyRecovery">Copy</button>
        </div>
        <pre>{{ formattedRecoveryCodes }}</pre>
        <label class="mfa-checkbox">
          <input :checked="recoveryAcknowledged" data-testid="mfa-recovery-acknowledge" type="checkbox" @change="acknowledgeRecovery(($event.target as HTMLInputElement).checked)">
          <span>I have stored these recovery codes in a secure location.</span>
        </label>
        <div class="mfa-continue-row">
          <button class="button button-primary" data-testid="mfa-recovery-continue" type="button" :disabled="!recoveryAcknowledged" @click="continueToChallenge">Continue to verification</button>
        </div>
      </div>

      <div class="mfa-secondary-actions">
        <button class="button button-secondary" type="button" @click="restartSignIn">Start sign-in again</button>
      </div>
    </div>
  </AuthLayout>
</template>

<script setup lang="ts">
import { computed } from "vue";
import AuthLayout from "@/layouts/AuthLayout.vue";
import { useMfaSetup } from "@/features/mfa/useMfaSetup";
import { formatRecoveryCodes } from "@/utils/format";
import { useUiStore } from "@/stores/ui";

const { code, loading, submitting, setup, recoveryCode, recoveryAcknowledged, acknowledgeRecovery, continueToChallenge, restartSignIn, submit } = useMfaSetup();
const uiStore = useUiStore();

const principles = [
  {
    title: "Mandatory TOTP setup",
    copy: "First-time access is blocked until the account binds an authenticator app and saves recovery codes.",
    iconPath: "M4 7h16M4 12h16M4 17h10"
  },
  {
    title: "Challenge before entry",
    copy: "After setup, a second verification step is still required before the platform issues the real admin session.",
    iconPath: "M15 7a2 2 0 0 1 2 2m4 0a6 6 0 0 1-7.743 5.743L11 17H9v2H7v2H4a1 1 0 0 1-1-1v-2.586a1 1 0 0 1 .293-.707l5.964-5.964A6 6 0 1 1 21 9z"
  },
  {
    title: "Security center management",
    copy: "Recovery code refresh and optional passkey registration remain available after sign-in from the personal menu.",
    iconPath: "M12 8v4l3 3M21 12a9 9 0 1 1-9-9 9 9 0 0 1 9 9z"
  }
];

const formattedRecoveryCodes = computed(() => formatRecoveryCodes(recoveryCode.value));

async function copySecret(): Promise<void> {
  await navigator.clipboard.writeText(setup.value?.secretKey || "");
  uiStore.showToast("success", "Copied", "Authenticator secret copied to clipboard.");
}

async function copyRecovery(): Promise<void> {
  await navigator.clipboard.writeText(recoveryCode.value || "");
  uiStore.showToast("success", "Copied", "Recovery codes copied to clipboard.");
}
</script>
