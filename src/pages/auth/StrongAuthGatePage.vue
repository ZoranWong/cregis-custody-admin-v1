<template>
  <div class="page" data-testid="strong-auth-gate">
    <header class="top-bar">
      <div class="top-bar-brand">
        <img class="top-bar-logo" src="/logo.svg" alt="Cregis" />
        <span class="top-bar-name">Cregis Custody</span>
      </div>
      <div class="top-bar-divider"></div>
      <span class="top-bar-tag">Custody Admin · Internal Access</span>
    </header>

    <main class="main-stage">
      <div class="auth-card">
        <!-- Identity strip: always visible -->
        <div class="identity-strip">
          <div class="avatar">{{ avatarInitials }}</div>
          <div>
            <div class="name">{{ displayName }}</div>
            <div class="role">Internal employee · Identified</div>
          </div>
        </div>

        <!-- Reason banner: conditional -->
        <div v-if="verificationReason" class="reason-banner" aria-live="polite">
          <strong>{{ verificationReason.label }}</strong>
          <span>{{ verificationReason.message }}</span>
        </div>

        <!-- Setup mode: TOTP bootstrap + recovery codes -->
        <div v-if="isSetupMode" class="card-mode active" data-testid="strong-auth-setup">
          <div v-if="!qrCodeBase64" class="loading-state">
            Preparing authenticator setup...
          </div>
          <template v-else>
            <div class="card-header">
              <div class="status-row">
                <span class="status-pill">Strong authentication</span>
                <span class="method-pill">TOTP setup required</span>
              </div>
              <h1>Set up your authenticator</h1>
              <p>Scan the QR code or enter the secret key manually to enable two-factor authentication.</p>
            </div>

            <div class="setup-section">
              <div class="challenge-label">
                <span class="label">Scan QR code</span>
              </div>
              <div class="qr-container">
                <img :src="qrCodeBase64" alt="TOTP QR code" class="qr-image">
              </div>
            </div>

            <div class="setup-section">
              <div class="challenge-label">
                <span class="label">Or enter secret key</span>
              </div>
              <div class="secret-row">
                <code class="secret-code">{{ secretKey }}</code>
                <button class="copy-btn" type="button" @click="copySecret">Copy</button>
              </div>
            </div>

            <div class="setup-section">
              <div class="challenge-label">
                <span class="label">Verification code</span>
                <span class="status-chip" :class="totpChallengeState">{{ totpChallengeStateLabel }}</span>
              </div>
              <div v-if="inlineError" class="inline-feedback danger is-visible" aria-live="polite">
                {{ inlineError }}
              </div>
              <div class="code-input-row">
                <input
                  v-model="code"
                  type="text"
                  inputmode="numeric"
                  pattern="[0-9]*"
                  placeholder="123456"
                  class="code-input"
                  data-testid="totp-setup-code"
                  :disabled="busy || isChallengeLocked"
                >
                <button
                  class="primary-button"
                  type="button"
                  data-testid="totp-setup-submit"
                  @click="submitTotpSetup"
                  :disabled="busy || isChallengeLocked || !code.trim()"
                >
                  {{ busy ? "Activating..." : isChallengeLocked ? "Try later" : "Activate" }}
                </button>
              </div>
            </div>

            <!-- Recovery codes display -->
            <div v-if="isRecoveryDisplay" class="recovery-section" data-testid="strong-auth-recovery-ack">
              <div class="challenge-label">
                <span class="label">Recovery codes</span>
              </div>
              <p class="recovery-desc">Save these codes securely. Each can be used once if you lose access to your authenticator.</p>
              <div class="recovery-grid">
                <code v-for="c in recoveryCodes" :key="c" class="recovery-code">{{ c }}</code>
              </div>
              <div class="recovery-actions">
                <button class="copy-btn" type="button" @click="copyRecovery">Copy all</button>
                <label class="ack-label">
                  <input type="checkbox" :checked="recoveryAcknowledged" @change="acknowledgeRecovery(($event.target as HTMLInputElement).checked)">
                  I have saved my recovery codes
                </label>
              </div>
              <button
                v-if="recoveryAcknowledged"
                class="primary-button"
                type="button"
                data-testid="strong-auth-recovery-continue"
                @click="continueToChallenge"
              >
                Continue
              </button>
            </div>
          </template>
        </div>

        <!-- Challenge mode: TOTP verify or recovery -->
        <template v-if="isChallengeMode">
          <!-- TOTP challenge -->
          <div v-if="!isRecoveryMode" class="card-mode active" data-testid="strong-auth-challenge">
            <div class="card-header">
              <div class="status-row">
                <span class="status-pill">Strong authentication</span>
                <span class="method-pill">TOTP required</span>
              </div>
              <h1>Verify your identity</h1>
              <p>Enter the 6-digit code from your authenticator app to complete authentication.</p>
            </div>

            <div v-if="inlineError" class="inline-feedback danger is-visible" aria-live="polite">
              {{ inlineError }}
            </div>

            <div class="challenge-area">
              <div class="challenge-label">
                <span class="label">Authentication code</span>
                <span class="status-chip" :class="totpChallengeState">{{ totpChallengeStateLabel }}</span>
              </div>

              <div class="totp-input-row" id="totpInputs">
                <input
                  v-for="idx in 6"
                  :key="idx"
                  ref="totpDigitRefs"
                  class="totp-digit"
                  type="text"
                  maxlength="1"
                  inputmode="numeric"
                  pattern="[0-9]"
                  :autocomplete="idx === 1 ? 'one-time-code' : 'off'"
                  :aria-label="'Digit ' + idx"
                  :data-index="idx - 1"
                  :disabled="busy || isChallengeLocked"
                  @input="onTotpInput($event, idx - 1)"
                  @keydown="onTotpKeydown($event, idx - 1)"
                  @paste="onTotpPaste"
                >
              </div>

              <button
                class="primary-button"
                type="button"
                data-testid="strong-auth-challenge-submit"
                @click="submitTotpChallenge"
                :disabled="busy || isChallengeLocked || totpCode.length !== 6"
              >
                {{ busy ? "Verifying..." : isChallengeLocked ? "Try later" : "Verify" }}
              </button>
            </div>

            <div class="recovery-toggle">
              <button type="button" data-testid="strong-auth-recovery-toggle" @click="switchToRecovery">Use recovery code instead <span>→</span></button>
            </div>
          </div>

          <!-- Recovery code mode -->
          <div v-else class="card-mode active" data-testid="strong-auth-recovery-substep">
            <button class="recovery-back" type="button" @click="switchToTotp">
              <span>←</span> Back to TOTP verification
            </button>

            <div class="recovery-header">
              <h2>Use a recovery code</h2>
              <p>Enter one of your unused recovery codes. This is an emergency path when your authenticator is not available.</p>
            </div>

            <div class="recovery-field">
              <label for="recoveryCodeInput">Recovery code</label>
              <input
                id="recoveryCodeInput"
                v-model="code"
                type="text"
                placeholder="Enter your recovery code"
                autocomplete="off"
                data-testid="recovery-code-input"
                :disabled="busy || isChallengeLocked"
              >
            </div>

            <button
              class="primary-button"
              type="button"
              data-testid="recovery-submit"
              @click="submitRecoveryCode"
              :disabled="busy || isChallengeLocked || !code.trim()"
            >
              {{ busy ? "Verifying..." : isChallengeLocked ? "Try later" : "Verify recovery code" }}
            </button>

            <div class="recovery-note">
              <strong>Important</strong>
              Each recovery code can only be used once. Unused codes are displayed in your Personal Center. If you have no remaining codes, contact your system administrator.
            </div>

            <div v-if="inlineError" class="inline-feedback danger is-visible" aria-live="polite">
              {{ inlineError }}
            </div>
          </div>
        </template>

        <!-- Bottom auxiliary -->
        <div class="bottom-aux">
          <a href="#" class="primary-link" @click.prevent="restartSignIn">Back to sign in</a>
          <a href="#" @click.prevent="contactSupport">Contact support</a>
        </div>
      </div>
    </main>

    <footer class="page-footer">
      Custody Admin · Internal Employee Access
    </footer>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import { useStrongAuthGate } from "@/features/strongauth/useStrongAuthGate";
import { useUiStore } from "@/stores/ui";

const {
  code,
  busy,
  isSetupMode,
  isChallengeMode,
  displayName,
  avatarInitials,
  verificationReason,
  inlineError,
  totpChallengeState,
  isChallengeLocked,
  isRecoveryMode,
  qrCodeBase64,
  secretKey,
  recoveryCodes,
  recoveryAcknowledged,
  isRecoveryDisplay,
  submitTotpSetup,
  submitTotpChallenge,
  submitRecoveryCode,
  acknowledgeRecovery,
  switchToRecovery,
  switchToTotp,
  continueToChallenge,
  restartSignIn,
  copySecret,
  copyRecovery,
} = useStrongAuthGate();

const uiStore = useUiStore();

// 6-digit TOTP input handling
const totpDigitRefs = ref<HTMLInputElement[]>([]);
const totpCode = ref("");

const totpChallengeStateLabel = computed(() => {
  const state = totpChallengeState.value;
  if (state === "invalid_code") return "Invalid code";
  if (state === "expired_code") return "Code expired";
  if (state === "too_many_attempts") return "Try later";
  return "Ready";
});

function onTotpInput(event: Event, index: number) {
  const input = event.target as HTMLInputElement;
  const val = input.value.replace(/[^0-9]/g, "");
  input.value = val;
  input.classList.toggle("filled", !!val);
  if (val && index < 5) {
    totpDigitRefs.value[index + 1]?.focus();
  }
  updateTotpCode();
}

function onTotpKeydown(event: KeyboardEvent, index: number) {
  if (event.key === "Backspace" && !(event.target as HTMLInputElement).value && index > 0) {
    const prev = totpDigitRefs.value[index - 1];
    prev?.focus();
    if (prev) {
      prev.value = "";
      prev.classList.remove("filled");
    }
    updateTotpCode();
  }
  if (event.key === "Enter") {
    const btn = document.querySelector(".challenge-area .primary-button") as HTMLButtonElement;
    if (btn && !btn.disabled) btn.click();
  }
}

function onTotpPaste(event: ClipboardEvent) {
  event.preventDefault();
  const data = event.clipboardData;
  if (!data) return;
  const paste = data.getData("text").replace(/[^0-9]/g, "");
  paste.split("").slice(0, 6).forEach((ch: string, i: number) => {
    const input = totpDigitRefs.value[i];
    if (input) {
      input.value = ch;
      input.classList.add("filled");
    }
  });
  if (paste.length > 0) {
    totpDigitRefs.value[Math.min(paste.length, 6) - 1]?.focus();
  }
  updateTotpCode();
}

function updateTotpCode() {
  totpCode.value = totpDigitRefs.value.map((d) => d.value).join("");
  // Sync to the composable's code field
  code.value = totpCode.value;
}

// 输入满 6 位自动提交（仅 Challenge 模式）
watch(totpCode, (val) => {
  if (val.length === 6 && isChallengeMode.value && !isRecoveryMode.value && !busy.value && !isChallengeLocked.value) {
    void nextTick(() => submitTotpChallenge());
  }
});

function contactSupport() {
  uiStore.showToast("info", "Contact support", "Reach out to your system administrator for assistance.");
}
</script>

<style scoped>
.page {
  min-height: 100vh;
  display: grid;
  grid-template-rows: auto 1fr;
  background: var(--ink-100);
}

/* Top bar */
.top-bar {
  height: 48px;
  background: var(--ink-950);
  display: flex;
  align-items: center;
  padding: 0 16px;
  gap: 12px;
}

.top-bar-brand {
  display: flex;
  align-items: center;
  gap: 8px;
}

.top-bar-logo {
  width: 24px;
  height: 24px;
  border-radius: 6px;
}

.top-bar-name {
  color: #fff;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.03em;
}

.top-bar-divider {
  width: 1px;
  height: 20px;
  background: rgba(255, 255, 255, 0.12);
}

.top-bar-tag {
  color: rgba(255, 255, 255, 0.55);
  font-size: 12px;
}

/* Main stage */
.main-stage {
  display: grid;
  place-items: center;
  padding-top: calc(48px + 48px);
  padding-left: 24px;
  padding-right: 24px;
  padding-bottom: 48px;
}

/* Auth card */
.auth-card {
  width: min(100%, 480px);
  background: #ffffff;
  border-radius: 16px;
  border: 1px solid var(--ink-200);
  box-shadow: 0 4px 16px rgba(15, 23, 42, 0.04);
  padding: 32px;
}

.card-mode { display: block; }

/* Header */
.card-header { margin-bottom: 22px; }

.card-header .status-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.status-pill {
  display: inline-flex;
  align-items: center;
  min-height: 28px;
  padding: 5px 11px;
  border-radius: 999px;
  background: var(--accent-100);
  color: var(--accent-700);
  font-size: 11px;
  font-weight: 700;
}

.method-pill {
  font-size: 12px;
  color: var(--ink-500);
}

.card-header h1 {
  margin: 0;
  font-size: 26px;
  line-height: 1.15;
  letter-spacing: -0.02em;
  font-weight: 600;
  color: var(--ink-950);
}

.card-header p {
  margin: 8px 0 0;
  color: var(--ink-600);
  font-size: 14px;
  line-height: 1.6;
}

/* Identity strip */
.identity-strip {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border-radius: 10px;
  background: rgba(148, 163, 184, 0.06);
  margin-bottom: 18px;
  font-size: 13px;
  color: var(--ink-700);
}

.identity-strip .avatar {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--accent-100);
  color: var(--accent-700);
  display: grid;
  place-items: center;
  font-size: 12px;
  font-weight: 700;
  flex-shrink: 0;
}

.identity-strip .name { font-weight: 600; }
.identity-strip .role { color: var(--ink-500); font-size: 12px; }

/* Reason banner */
.reason-banner {
  margin-bottom: 18px;
  padding: 12px 14px;
  border-radius: 12px;
  border: 1px solid rgba(180, 83, 9, 0.16);
  background: rgba(255, 251, 235, 0.96);
  color: var(--warning-700);
  font-size: 13px;
  line-height: 1.55;
}

.reason-banner strong {
  display: block;
  margin-bottom: 3px;
  font-size: 11px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

/* Challenge area */
.challenge-area { margin-bottom: 16px; }

.challenge-label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.challenge-label .label {
  font-size: 13px;
  font-weight: 600;
  color: var(--ink-700);
}

.status-chip {
  display: inline-flex;
  align-items: center;
  min-height: 24px;
  padding: 4px 10px;
  border-radius: 999px;
  background: #dbeafe;
  color: var(--accent-700);
  font-size: 11px;
  font-weight: 700;
}

.status-chip.warning { background: var(--warning-100); color: var(--warning-700); }
.status-chip.danger { background: var(--danger-100); color: var(--danger-700); }
.status-chip.success { background: var(--success-100); color: var(--success-700); }

/* TOTP input row */
.totp-input-row {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 8px;
  margin-bottom: 16px;
}

.totp-digit {
  width: 100%;
  min-height: 56px;
  border-radius: 10px;
  border: 1px solid rgba(100, 116, 139, 0.28);
  background: #ffffff;
  text-align: center;
  font-size: 22px;
  font-weight: 600;
  font-family: inherit;
  color: var(--ink-950);
  letter-spacing: 0.05em;
  caret-color: var(--accent-600);
  transition: border-color 140ms ease, box-shadow 140ms ease;
}

.totp-digit:focus {
  outline: none;
  border-color: rgba(37, 99, 235, 0.42);
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.1);
}

.totp-digit.filled {
  border-color: var(--accent-600);
  background: rgba(239, 246, 255, 0.8);
}

/* Primary button */
.primary-button {
  width: 100%;
  min-height: 48px;
  border: none;
  border-radius: 10px;
  padding: 13px 20px;
  background: var(--ink-950);
  color: #ffffff;
  text-align: center;
  cursor: pointer;
  font-size: 15px;
  font-weight: 600;
  transition: background 140ms ease;
}

.primary-button:hover { background: var(--ink-800); }
.primary-button:disabled { opacity: 0.45; cursor: not-allowed; }

/* Inline feedback */
.inline-feedback {
  margin-top: 12px;
  padding: 10px 12px;
  border-radius: 8px;
  font-size: 13px;
  line-height: 1.5;
  border: 1px solid transparent;
  display: none;
}

.inline-feedback.is-visible { display: block; }

.inline-feedback.danger {
  border-color: rgba(185, 28, 28, 0.14);
  background: rgba(254, 242, 242, 0.96);
  color: var(--danger-700);
}

/* Recovery toggle */
.recovery-toggle {
  display: flex;
  justify-content: center;
  margin-top: 16px;
}

.recovery-toggle button {
  padding: 0;
  border: none;
  background: transparent;
  color: var(--ink-600);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.recovery-toggle button span { color: var(--accent-700); }

/* Recovery back */
.recovery-back {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--ink-600);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  margin-bottom: 18px;
}

.recovery-back span { color: var(--accent-700); font-size: 16px; }

.recovery-header { margin-bottom: 18px; }
.recovery-header h2 { margin: 0 0 6px; font-size: 22px; font-weight: 600; color: var(--ink-950); }
.recovery-header p { margin: 0; color: var(--ink-600); font-size: 14px; line-height: 1.58; }

.recovery-field { margin-bottom: 14px; }
.recovery-field label {
  display: block;
  font-size: 13px;
  font-weight: 600;
  color: var(--ink-700);
  margin-bottom: 6px;
}

.recovery-field input {
  width: 100%;
  min-height: 48px;
  padding: 12px 14px;
  border-radius: 10px;
  border: 1px solid rgba(100, 116, 139, 0.28);
  background: #ffffff;
  color: var(--ink-950);
  font-size: 14px;
  font-family: "SF Mono", "Fira Code", "Cascadia Code", monospace;
  letter-spacing: 0.08em;
}

.recovery-field input:focus {
  outline: none;
  border-color: rgba(37, 99, 235, 0.42);
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.1);
}

.recovery-field input::placeholder { color: var(--ink-500); letter-spacing: 0.06em; }

.recovery-note {
  margin: 10px 0 0;
  padding: 10px 12px;
  border-radius: 8px;
  background: rgba(180, 83, 9, 0.06);
  color: var(--warning-700);
  font-size: 12px;
  line-height: 1.55;
}

.recovery-note strong { display: block; margin-bottom: 2px; }

/* Bottom auxiliary */
.bottom-aux {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid var(--ink-200);
}

.bottom-aux a {
  font-size: 13px;
  color: var(--ink-600);
  font-weight: 500;
  transition: color 140ms ease;
}

.bottom-aux a:hover { color: var(--accent-700); }
.bottom-aux a.primary-link { color: var(--accent-700); font-weight: 600; }

/* Footer */
.page-footer {
  padding: 14px 40px;
  text-align: center;
  font-size: 12px;
  color: var(--ink-500);
}

/* Setup sections */
.setup-section, .recovery-section {
  margin-bottom: 20px;
}

.setup-section h2, .recovery-section h2 {
  font-size: 15px;
  font-weight: 600;
  margin-bottom: 6px;
  color: var(--ink-950);
}

.recovery-desc {
  margin: 0 0 12px;
  color: var(--ink-600);
  font-size: 13px;
  line-height: 1.55;
}

.loading-state {
  text-align: center;
  padding: 2rem 0;
  color: var(--ink-500);
  font-size: 14px;
}

.qr-container {
  display: flex;
  justify-content: center;
  padding: 16px;
  background: white;
  border-radius: 10px;
  margin-bottom: 12px;
}

.qr-image { max-width: 160px; height: auto; }

.secret-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.secret-code {
  flex: 1;
  font-size: 13px;
  padding: 8px 10px;
  background: var(--ink-100);
  border: 1px solid var(--ink-200);
  border-radius: 8px;
  word-break: break-all;
}

.copy-btn {
  font-size: 13px;
  color: var(--accent-700);
  background: transparent;
  border: none;
  cursor: pointer;
  padding: 6px 8px;
  font-weight: 600;
}

.code-input-row {
  display: flex;
  gap: 8px;
}

.code-input {
  flex: 1;
  padding: 12px 14px;
  border: 1px solid rgba(100, 116, 139, 0.28);
  border-radius: 10px;
  font-size: 18px;
  font-family: inherit;
  background: #ffffff;
  text-align: center;
  letter-spacing: 0.15em;
  color: var(--ink-950);
}

.code-input:focus {
  outline: none;
  border-color: rgba(37, 99, 235, 0.42);
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.1);
}

.recovery-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 6px;
  margin-bottom: 12px;
}

.recovery-code {
  font-size: 12px;
  padding: 6px 8px;
  background: var(--ink-100);
  border: 1px solid var(--ink-200);
  border-radius: 8px;
  text-align: center;
  font-family: "SF Mono", "Fira Code", "Cascadia Code", monospace;
}

.recovery-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.ack-label {
  font-size: 13px;
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--ink-700);
}
</style>
