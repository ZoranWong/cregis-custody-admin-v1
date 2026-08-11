<template>
  <div class="activation-page" data-testid="first-activation-page">
    <header class="topbar activation-topbar">
      <div class="topbar-brand">
        <img class="topbar-logo" src="/logo.svg" alt="Cregis" />
        <span class="topbar-name">Cregis Custody</span>
      </div>
      <div class="topbar-divider"></div>
      <span class="topbar-workspace">First Activation</span>
      <span class="topbar-spacer"></span>
      <div class="topbar-user activation-topbar-user">
        <div class="topbar-avatar">{{ userInitials }}</div>
        <div class="topbar-user-info">
          <span class="topbar-user-name">{{ context?.email || "Internal employee" }}</span>
          <span class="topbar-user-role"></span>
        </div>
      </div>
    </header>
    <main class="activation-main">
      <section class="activation-card">
        <div class="step-header">
          <h1>Account Activation</h1>
          <div class="account-summary">
            {{ context?.displayName || "Internal employee" }}
            <span v-if="context?.email">· {{ context.email }}</span>
          </div>
        </div>

        <template v-if="isErrorState">
          <div class="error-state">
            <div class="icon">!</div>
            <h2>{{ errorTitle }}</h2>
            <p>{{ errorCopy }}</p>
            <button class="btn btn-secondary" type="button" @click="goToLogin">Return to sign in</button>
          </div>
        </template>

        <template v-else>
          <div class="stepper">
            <div class="stepper-label">Step {{ currentStepIndex }} of 6</div>
            <div class="stepper-bar">
              <div v-for="step in 6" :key="step" class="stepper-dot" :class="stepClass(step)"></div>
            </div>
            <div class="stepper-steps">
              <span v-for="label in stepLabels" :key="label" class="stepper-step" :class="stepTextClass(stepLabels.indexOf(label) + 1)">
                {{ label }}
              </span>
            </div>
          </div>

          <section v-if="currentStepIndex === 1" class="checkpoint">
            <div class="email">{{ context?.email }}</div>
            <div class="name">{{ context?.displayName }}</div>
            <p class="checkpoint-desc">
              You've been invited to join Cregis Custody Admin. Please confirm your identity to begin the activation process.
            </p>
            <button class="btn btn-primary" type="button" @click="continueToPasswordSetup">
              Continue to Setup
            </button>
          </section>

          <section v-if="currentStepIndex === 2" class="step-content active">
            <div class="field-group">
              <div class="field">
                <label for="passwordField">Create password</label>
                <input id="passwordField" v-model="password" type="password" placeholder="Create a strong password">
              </div>
              <div class="field">
                <label for="confirmPasswordField">Confirm password</label>
                <input id="confirmPasswordField" v-model="confirmPassword" type="password" placeholder="Confirm password">
              </div>
            </div>
            <div class="password-rules">
              <span v-for="rule in ruleChecklist" :key="rule.rule" class="rule-tag" :class="{ met: rule.met }">
                {{ passwordRuleLabel(rule.rule) }}
              </span>
            </div>
            <div v-if="passwordError" class="inline-feedback danger active">{{ passwordError }}</div>
            <button class="btn btn-primary" type="button" :disabled="submitting" @click="submitPassword">
              {{ submitting ? "Saving..." : "Save password" }}
            </button>
          </section>

          <section v-if="currentStepIndex === 3" class="step-content active">
            <div class="totp-panel">
              <p class="totp-instruction">
                Scan the QR code with your authenticator app (Google Authenticator, 1Password, etc.).
              </p>
              <div class="qr-box">
                <img v-if="totpMaterial.qrCodeUri" :src="totpMaterial.qrCodeUri" alt="Authenticator QR code">
                <div v-else class="qr-placeholder">Preparing QR</div>
              </div>
              <div class="manual-key-reveal">
                <button type="button" @click="toggleManualKey">
                  {{ totpMaterial.manualKeyVisible ? "Hide manual key" : "Can't scan? Show manual key" }}
                </button>
              </div>
              <div class="manual-key-box" :class="{ visible: totpMaterial.manualKeyVisible }">
                {{ totpMaterial.manualKey }}
              </div>
              <div class="field">
                <label>Authenticator code</label>
                <div class="totp-input" @paste="onTotpPaste">
                  <input
                    v-for="(digit, index) in totpDigits"
                    :key="index"
                    ref="totpDigitRefs"
                    class="totp-digit"
                    type="text"
                    maxlength="1"
                    inputmode="numeric"
                    :aria-label="`Digit ${index + 1}`"
                    :value="digit"
                    @input="onTotpInput($event, index)"
                    @keydown="onTotpKeydown($event, index)"
                  >
                </div>
              </div>
              <button class="btn btn-primary" type="button" :disabled="submitting || totpCode.length !== 6" @click="submitTotp">
                {{ submitting ? "Verifying..." : "Verify & Continue" }}
              </button>
            </div>
          </section>

          <section v-if="currentStepIndex === 4" class="step-content active">
            <p class="recovery-copy">
              Save these recovery codes in a secure place. You can use them to regain access if you lose your authenticator.
            </p>
            <div class="recovery-codes">
              <code>{{ recoveryCodes.join("\n") }}</code>
              <button class="copy-btn" type="button" @click="copyRecoveryCodes">Copy to clipboard</button>
            </div>
            <div class="ack-checkbox">
              <input id="ackRecovery" v-model="recoveryAcknowledged" type="checkbox">
              <label for="ackRecovery">I have saved my recovery codes</label>
            </div>
            <button class="btn btn-primary" type="button" :disabled="!recoveryAcknowledged || submitting" @click="acknowledgeRecovery">
              Continue
            </button>
          </section>

          <section v-if="currentStepIndex === 5 && !completion" class="step-content active">
            <div class="passkey-benefit">
              <div class="icon">🔒</div>
              <h2>Set up passkey (recommended)</h2>
              <p>
                Passkey lets you sign in with your device biometrics or PIN — no password needed. It's faster and more secure than traditional credentials.
              </p>
              <ul class="benefits-list">
                <li>Sign in with Face ID, Touch ID, or device PIN</li>
                <li>No password to remember or type</li>
                <li>Phishing-resistant by design</li>
              </ul>
              <button class="btn btn-primary passkey-action" type="button" :disabled="!passkeyAvailable || passkeyState === 'registering'" @click="registerPasskey">
                {{ passkeyState === "registering" ? "Registering..." : "Set up passkey" }}
              </button>
              <div v-if="passkeyHint" class="inline-feedback" :class="passkeyHintToneClass">{{ passkeyHint }}</div>
              <button class="btn btn-link" type="button" @click="skipPasskey">Skip for now</button>
            </div>
          </section>

          <section v-if="completion?.activationCompleted" class="step-content active">
            <div class="completion">
              <div class="check">✓</div>
              <h2>Activation Complete</h2>
              <p>{{ completionCopy }}</p>
              <button class="btn btn-primary" type="button" @click="goToLogin">
                Go to Sign In
              </button>
              <div class="completion-help">
                <button class="btn btn-link" type="button">Need help? Contact your administrator</button>
              </div>
            </div>
          </section>

          <div v-if="inlineError" class="inline-feedback danger active">{{ inlineError }}</div>
        </template>
      </section>
    </main>
    <footer class="page-footer">Custody Admin · First Activation</footer>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useFirstActivationFlow } from "@/features/activation/useFirstActivationFlow";

const {
  loading,
  submitting,
  context,
  currentStepIndex,
  isErrorState,
  password,
  confirmPassword,
  passwordError,
  ruleChecklist,
  totpMaterial,
  totpCode,
  totpDigits,
  recoveryCodes,
  recoveryAcknowledged,
  passkeyState,
  passkeyAvailable,
  passkeyHint,
  passkeyHintTone,
  completion,
  inlineError,
  continueToPasswordSetup,
  submitPassword,
  submitTotp,
  acknowledgeRecovery,
  registerPasskey,
  skipPasskey,
  goToLogin,
  toggleManualKey,
  copyRecoveryCodes,
  setTotpDigit,
  fillTotpDigits,
} = useFirstActivationFlow();

const totpDigitRefs = ref<HTMLInputElement[]>([]);

const stepLabels = ["Verify", "Password", "Authenticator", "Recovery", "Passkey", "Done"];

const userInitials = computed(() => {
  const source = context.value?.email || context.value?.displayName || "IA";
  const parts = source.split(/[\s._@-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
});

const passkeyHintToneClass = computed(() => {
  return passkeyHintTone.value === "warning" ? "warning" : "neutral";
});

const completionCopy = computed(() => {
  if (completion.value?.passkeySetupState === "configured") {
    return completion.value.signInHint
      || "Your account has been set up successfully. You can now sign in to Cregis Custody Admin with your passkey or password.";
  }
  return "Your account has been set up successfully. You can now sign in to Cregis Custody Admin with your password, and add a passkey later from Personal Center.";
});

const errorTitle = computed(() => {
  switch (context.value?.activationLinkStatus) {
    case "already_activated":
      return "This activation link has already been used";
    case "expired":
      return "This activation link expired";
    default:
      return "This activation link is invalid";
  }
});

const errorCopy = computed(() => {
  switch (context.value?.activationLinkStatus) {
    case "already_activated":
      return "Use the formal sign-in entry with your activated account or contact support if you still cannot enter.";
    case "expired":
      return "Ask a system administrator to reissue the activation link before trying again.";
    default:
      return "The activation link could not be verified. Ask a system administrator for a new activation link.";
  }
});

function stepClass(step: number): string {
  if (step < currentStepIndex.value) {
    return "completed";
  }
  if (step === currentStepIndex.value) {
    return "current";
  }
  return "";
}

function stepTextClass(step: number): string {
  if (step < currentStepIndex.value) {
    return "completed";
  }
  if (step === currentStepIndex.value) {
    return "current";
  }
  return "";
}

function passwordRuleLabel(rule: string): string {
  switch (rule) {
    case "min_length_8":
      return "At least 8 characters";
    case "require_uppercase":
      return "Uppercase letter";
    case "require_lowercase":
      return "Lowercase letter";
    case "require_number":
      return "Number";
    default:
      return rule;
  }
}

function onTotpInput(event: Event, index: number): void {
  const input = event.target as HTMLInputElement;
  setTotpDigit(index, input.value);
  input.value = totpDigits.value[index] ?? "";
  if (totpDigits.value[index] && index < totpDigitRefs.value.length - 1) {
    totpDigitRefs.value[index + 1]?.focus();
  }
}

function onTotpKeydown(event: KeyboardEvent, index: number): void {
  const input = event.target as HTMLInputElement;
  if (event.key === "Backspace" && !input.value && index > 0) {
    totpDigitRefs.value[index - 1]?.focus();
  }
}

function onTotpPaste(event: ClipboardEvent): void {
  event.preventDefault();
  const text = event.clipboardData?.getData("text") || "";
  fillTotpDigits(text);
  const nextIndex = Math.min(totpCode.value.length, 5);
  totpDigitRefs.value[nextIndex]?.focus();
}
</script>

<style scoped>
.activation-page {
  min-height: 100vh;
  display: grid;
  grid-template-rows: 1fr auto;
  background: linear-gradient(180deg, #f8fbff 0%, var(--ink-100) 100%);
}

.topbar {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  height: 48px;
  background: var(--ink-950);
  display: flex;
  align-items: center;
  padding: 0 16px;
  z-index: 100;
  gap: 12px;
}

.topbar-brand {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-right: 12px;
}

.topbar-logo {
  width: 24px;
  height: 24px;
  border-radius: 6px;
}

.topbar-name {
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.03em;
  color: #fff;
}

.topbar-divider {
  width: 1px;
  height: 20px;
  background: rgba(255, 255, 255, 0.12);
}

.topbar-workspace {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.55);
}

.topbar-spacer {
  flex: 1;
}

.topbar-user {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px 10px 4px 4px;
  border-radius: 8px;
}

.topbar-avatar {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--accent-600);
  border: 1.5px solid rgba(255, 255, 255, 0.2);
  color: #fff;
  display: grid;
  place-items: center;
  font-size: 11px;
  font-weight: 700;
}

.topbar-user-info {
  display: flex;
  flex-direction: column;
  line-height: 1.2;
}

.topbar-user-name {
  font-size: 12px;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.9);
}

.topbar-user-role {
  font-size: 11px;
  min-height: 13px;
  color: rgba(255, 255, 255, 0.45);
}

.activation-main {
  display: grid;
  place-items: start center;
  padding: 88px 16px 40px;
}

.activation-card {
  width: min(100%, 560px);
  padding: 32px;
  border-radius: 14px;
  border: 1px solid var(--ink-200);
  background: #fff;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
}

.step-header {
  margin-bottom: 28px;
}

.step-header h1 {
  font-size: 22px;
  font-weight: 600;
  color: var(--ink-950);
  margin-bottom: 4px;
}

.account-summary,
.error-state p,
.completion p {
  font-size: 13px;
  line-height: 1.6;
  color: var(--ink-600);
}

.stepper {
  margin-bottom: 28px;
}

.stepper-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-600);
  margin-bottom: 10px;
}

.stepper-bar {
  display: flex;
  gap: 4px;
}

.stepper-dot {
  flex: 1;
  height: 4px;
  border-radius: 2px;
  background: var(--ink-200);
  transition: background 160ms ease;
}

.stepper-dot.completed {
  background: var(--accent-600);
}

.stepper-dot.current {
  background: var(--accent-500);
}

.stepper-steps {
  display: flex;
  gap: 2px;
  flex-wrap: wrap;
  margin-top: 8px;
}

.stepper-step {
  font-size: 11px;
  color: var(--ink-500);
  padding: 2px 6px;
  border-radius: 4px;
}

.stepper-step.completed {
  color: var(--success-700);
}

.stepper-step.current {
  color: var(--accent-700);
  background: var(--accent-50);
  font-weight: 600;
}

.checkpoint,
.error-state {
  text-align: center;
  padding: 16px 0;
}

.completion,
.totp-panel,
.passkey-benefit {
  text-align: center;
}

.passkey-benefit {
  padding: 8px 0 16px;
}

.error-state .icon {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: var(--danger-100);
  color: var(--danger-700);
  display: grid;
  place-items: center;
  font-size: 24px;
  margin: 0 auto 16px;
}

.error-state h2 {
  font-size: 18px;
  font-weight: 600;
  color: var(--ink-950);
  margin-bottom: 8px;
}

.error-state p {
  margin-bottom: 20px;
}

.checkpoint .email {
  font-size: 18px;
  font-weight: 600;
  color: var(--ink-950);
  margin-bottom: 8px;
}

.checkpoint .name {
  font-size: 14px;
  color: var(--ink-600);
  margin-bottom: 8px;
}

.checkpoint-desc {
  font-size: 13px;
  color: var(--ink-600);
  line-height: 1.6;
  margin-bottom: 24px;
}

.checkpoint .btn {
  width: 100%;
}

.completion {
  padding: 20px 0;
}

.completion .check {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: var(--success-500);
  color: #fff;
  display: grid;
  place-items: center;
  font-size: 24px;
  margin: 0 auto 16px;
}

.completion h2 {
  font-size: 20px;
  font-weight: 600;
  color: var(--ink-950);
  margin-bottom: 8px;
}

.completion p {
  margin-bottom: 24px;
}

.completion-help {
  margin-top: 16px;
}

.field-group {
  display: grid;
  gap: 12px;
  margin-bottom: 16px;
}

.field {
  text-align: left;
}

.field label {
  display: block;
  margin-bottom: 6px;
  font-size: 13px;
  font-weight: 500;
  color: var(--ink-700);
}

.field input {
  width: 100%;
  min-height: 44px;
  padding: 10px 14px;
  border-radius: 8px;
  border: 1px solid var(--ink-400);
  background: #fff;
  color: var(--ink-950);
  font-size: 14px;
  font-family: inherit;
}

.field input:focus {
  border-color: var(--accent-600);
  box-shadow: 0 0 0 3px var(--accent-100);
  outline: none;
}

.field input::placeholder {
  color: var(--ink-500);
}

.password-rules {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 16px;
}

.rule-tag {
  padding: 3px 8px;
  border-radius: 4px;
  background: var(--ink-50);
  color: var(--ink-500);
  border: 1px solid var(--ink-200);
  font-size: 11px;
  font-weight: 500;
  transition: all 160ms ease;
}

.rule-tag.met {
  background: var(--success-50);
  color: var(--success-700);
  border-color: rgba(21, 128, 61, 0.2);
}

.totp-panel {
  padding: 8px 0;
}

.totp-instruction {
  margin: 0 0 16px;
  font-size: 13px;
  line-height: 1.6;
  color: var(--ink-600);
}

.qr-box {
  width: 160px;
  height: 160px;
  margin: 0 auto 16px;
  border-radius: 12px;
  border: 2px dashed var(--ink-200);
  display: grid;
  place-items: center;
  overflow: hidden;
  background: #fff;
}

.qr-box img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.qr-placeholder {
  font-size: 13px;
  color: var(--ink-500);
  font-weight: 500;
}

.manual-key-reveal {
  margin-bottom: 12px;
}

.totp-input {
  display: flex;
  justify-content: center;
  gap: 8px;
  margin: 0 0 20px;
}

.totp-input .totp-digit {
  width: 46px;
  height: 56px;
  flex: 0 0 46px;
  min-height: 56px;
  padding: 0;
  text-align: center;
  font-size: 22px;
  font-weight: 600;
  font-family: "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
  border: 1px solid var(--ink-400);
  border-radius: 8px;
  background: #fff;
  color: var(--ink-950);
}

.totp-input .totp-digit:focus {
  border-color: var(--accent-600);
  box-shadow: 0 0 0 3px var(--accent-100);
  outline: none;
}

.manual-key-reveal button,
.copy-btn {
  border: none;
  background: none;
  color: var(--accent-600);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  padding: 0;
}

.manual-key-reveal button:hover,
.copy-btn:hover {
  text-decoration: underline;
}

.manual-key-box {
  display: none;
  margin: 0 0 16px;
  padding: 10px 14px;
  border-radius: 8px;
  border: 1px solid var(--ink-200);
  background: var(--ink-50);
  font-family: "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 14px;
  color: var(--ink-800);
  text-align: center;
  word-break: break-all;
}

.manual-key-box.visible {
  display: block;
}

.recovery-codes {
  padding: 14px 16px;
  margin-bottom: 16px;
  border-radius: 10px;
  border: 1px solid var(--ink-200);
  background: var(--ink-50);
  text-align: left;
}

.recovery-copy {
  margin: 0 0 12px;
  font-size: 13px;
  color: var(--ink-600);
  line-height: 1.6;
}

.recovery-codes code {
  display: block;
  white-space: pre-wrap;
  font-family: "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 13px;
  line-height: 1.8;
  color: var(--ink-800);
  word-break: break-all;
}

.recovery-codes .copy-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: 10px;
  font-size: 12px;
}

.ack-checkbox {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  margin-bottom: 16px;
}

.ack-checkbox label {
  color: var(--ink-700);
  font-size: 13px;
  line-height: 1.5;
}

.passkey-benefit .icon {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: var(--accent-50);
  color: var(--accent-600);
  display: grid;
  place-items: center;
  font-size: 24px;
  margin: 0 auto 16px;
}

.passkey-benefit h2 {
  font-size: 18px;
  font-weight: 600;
  color: var(--ink-950);
  margin-bottom: 8px;
}

.passkey-benefit p {
  font-size: 13px;
  color: var(--ink-600);
  line-height: 1.6;
  margin-bottom: 24px;
}

.passkey-benefit .benefits-list {
  display: inline-block;
  margin: 0 0 24px;
  text-align: left;
}

.passkey-benefit li {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
  list-style: none;
  font-size: 13px;
  color: var(--ink-700);
}

.passkey-benefit li::before {
  content: "✓";
  color: var(--success-500);
  font-size: 14px;
  font-weight: 700;
}

.passkey-action {
  display: block;
  margin: 0 auto 10px;
}

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 48px;
  padding: 10px 20px;
  border-radius: 10px;
  border: none;
  background: #fff;
  color: var(--ink-800);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}

.btn-primary {
  background: var(--ink-950);
  color: #fff;
}

.btn-primary:hover { background: var(--ink-800); }
.btn-primary:disabled { opacity: 0.45; cursor: not-allowed; }

.btn-secondary {
  background: var(--ink-50);
  color: var(--ink-800);
  border: 1px solid var(--ink-200);
}

.btn-secondary:hover { background: var(--ink-200); }

.btn-link {
  border: none;
  background: none;
  color: var(--ink-500);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  padding: 0;
}

.btn-link:hover {
  color: var(--accent-700);
  text-decoration: underline;
}

.btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.inline-feedback {
  display: none;
  margin-top: 12px;
  padding: 10px 12px;
  border-radius: 8px;
  font-size: 13px;
  line-height: 1.5;
}

.inline-feedback.active {
  display: block;
}

.inline-feedback.neutral {
  background: var(--ink-50);
  color: var(--ink-700);
}

.inline-feedback.warning {
  background: var(--warning-100);
  color: var(--warning-700);
}

.inline-feedback.danger {
  border: 1px solid rgba(185, 28, 28, 0.12);
  background: var(--danger-100);
  color: var(--danger-700);
}

.page-footer {
  padding: 16px;
  text-align: center;
  color: var(--ink-500);
  font-size: 12px;
}

@keyframes fade-in {
  from { opacity: 0; transform: translateY(3px); }
  to { opacity: 1; transform: translateY(0); }
}

.step-content.active {
  animation: fade-in 160ms ease;
}

@media (max-width: 600px) {
  .activation-card {
    padding: 24px 20px;
  }

  .stepper-steps {
    display: none;
  }

  .totp-input .totp-digit {
    width: 38px;
    height: 46px;
    flex-basis: 38px;
    min-height: 46px;
    font-size: 18px;
  }
}
</style>
