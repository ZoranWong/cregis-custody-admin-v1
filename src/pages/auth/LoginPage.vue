<template>
  <div class="page" data-testid="login-page">
    <header class="top-bar">
      <div class="top-bar-brand">
        <img class="top-bar-logo" src="/logo.svg" alt="Cregis" />
        <span class="top-bar-name">Cregis Custody</span>
      </div>
      <div class="top-bar-divider"></div>
      <span class="top-bar-tag">Custody Admin · Internal Access</span>
      <span class="top-bar-spacer"></span>
    </header>

    <main class="main-stage">
      <div class="auth-card">
        <div v-if="reentryReason" class="reason-banner" aria-live="polite">
          <strong>Re-entry reason</strong>
          <span>{{ reentryReason }}</span>
        </div>

        <!-- Passkey mode (default) -->
        <div v-if="passwordRevealState === 'collapsed'" class="card-mode" data-mode="passkey">
          <div class="card-header">
            <h1>Sign in to Custody Admin</h1>
            <p>Use your passkey to sign in quickly.</p>
          </div>

          <button
            class="primary-button"
            type="button"
            data-testid="passkey-signin"
            @click="invokePasskey"
            :disabled="passkeyState === 'invoking' || passkeyState === 'unavailable'"
          >
            {{ passkeyState === 'invoking' ? 'Verifying...' : 'Continue with Passkey' }}
          </button>

          <div v-if="passkeyInlineError" class="inline-feedback danger" aria-live="polite">
            {{ passkeyInlineError }}
          </div>

          <div v-if="passwordFallbackAllowed" class="switch-link">
            <button type="button" data-testid="password-reveal-toggle" @click="revealPassword">Use password instead</button>
          </div>
        </div>

        <!-- Divider -->
        <div v-if="passwordRevealState === 'collapsed'" class="divider">or</div>

        <!-- Password mode -->
        <div v-if="passwordRevealState === 'expanded'" class="card-mode" data-mode="password" data-testid="password-panel">
          <button class="pw-back" type="button" @click="hidePassword">
            <span>←</span> Back to passkey sign-in
          </button>

          <div class="pw-form">
            <div class="form-header">
              <h2>Sign in with password</h2>
              <p>Enter your internal account credentials to continue.</p>
            </div>

            <div class="field-group">
              <div class="field">
                <label for="accountField">Internal account</label>
                <input id="accountField" v-model="form.email" data-testid="login-email" type="text" placeholder="Enter your account" autocomplete="username" required>
              </div>
              <div class="field">
                <label for="passwordField">Password</label>
                <input id="passwordField" v-model="form.password" data-testid="login-password" type="password" placeholder="Enter your password" autocomplete="current-password" required>
              </div>
            </div>

            <button class="pw-submit" type="button" data-testid="login-submit" @click="submit" :disabled="busy">
              {{ busy ? 'Signing in...' : 'Continue' }}
            </button>
            <div v-if="error" class="inline-feedback danger active" data-testid="login-error" aria-live="polite">
              {{ error }}
            </div>
            <p class="pw-hint">Additional authentication may still be required.</p>
            <a class="pw-forgot" href="#" @click.prevent="showNeedAccess">Forgot password?</a>
          </div>
        </div>

        <!-- Route note -->
        <div class="route-note">
          Password or passkey sign-in may still require additional verification before full access.
        </div>
      </div>
    </main>

    <footer class="page-footer">
      Custody Admin · Internal Employee Access
    </footer>
  </div>
</template>

<script setup lang="ts">
import { useLoginForm } from "@/features/auth/useLoginForm";
import { usePasskeyLogin } from "@/features/auth/usePasskeyLogin";
import { useUiStore } from "@/stores/ui";

const { form, busy, error, submit } = useLoginForm();
const {
  passkeyState,
  passwordRevealState,
  passwordFallbackAllowed,
  inlineError,
  reentryReason,
  invokePasskey,
  revealPassword,
  hidePassword,
} = usePasskeyLogin();
const uiStore = useUiStore();

const passkeyInlineError = inlineError;

function showNeedAccess(): void {
  uiStore.showToast("info", "Need access?", "Submit a request to the system administration team. Access is granted after role review and approval.");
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
  margin-right: 12px;
}

.top-bar-logo {
  width: 24px;
  height: 24px;
  border-radius: 6px;
}

.top-bar-name {
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.03em;
  color: #ffffff;
}

.top-bar-divider {
  width: 1px;
  height: 20px;
  background: rgba(255, 255, 255, 0.12);
}

.top-bar-tag {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.55);
}

.top-bar-spacer { flex: 1; }

/* Main stage */
.main-stage {
  display: grid;
  place-items: center;
  padding: 64px 24px;
}

/* Auth card */
.auth-card {
  width: min(100%, 420px);
  background: #ffffff;
  border-radius: 12px;
  border: 1px solid var(--ink-200);
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
  padding: 32px;
}

.card-mode { display: block; }

/* Card header */
.card-header { margin-bottom: 28px; }

.card-header h1 {
  margin: 0;
  font-size: 24px;
  line-height: 1.2;
  letter-spacing: -0.015em;
  font-weight: 600;
  color: var(--ink-950);
}

.card-header p {
  margin-top: 8px;
  color: var(--ink-600);
  font-size: 14px;
  line-height: 1.6;
}

/* Reason banner */
.reason-banner {
  margin-bottom: 20px;
  padding: 10px 14px;
  border-radius: 10px;
  border: 1px solid rgba(180, 83, 9, 0.14);
  background: var(--warning-100);
  color: var(--warning-700);
  font-size: 13px;
  line-height: 1.5;
}

.reason-banner strong {
  display: block;
  margin-bottom: 2px;
  font-size: 10px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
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

/* Error feedback */
.inline-feedback {
  margin-top: 12px;
  padding: 10px 12px;
  border-radius: 8px;
  font-size: 13px;
  line-height: 1.5;
  border: 1px solid transparent;
}

.inline-feedback.active { display: block; }

.inline-feedback.danger {
  border-color: rgba(185, 28, 28, 0.12);
  background: var(--danger-100);
  color: var(--danger-700);
}

/* Switch link */
.switch-link {
  display: flex;
  justify-content: center;
  margin-top: 16px;
}

.switch-link button {
  padding: 0;
  border: none;
  background: transparent;
  color: var(--ink-600);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: color 140ms ease;
}

.switch-link button:hover { color: var(--accent-700); }

/* Divider */
.divider {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 20px 0;
  font-size: 11px;
  color: var(--ink-500);
}

.divider::before,
.divider::after {
  content: "";
  flex: 1;
  height: 1px;
  background: var(--ink-400);
}

/* Route note */
.route-note {
  margin-top: 24px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--ink-500);
  text-align: center;
}

/* Footer */
.page-footer {
  padding: 14px 40px;
  text-align: center;
  font-size: 12px;
  color: var(--ink-500);
}

/* Password mode */
.pw-back {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--ink-600);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  margin-bottom: 20px;
  transition: color 140ms ease;
}

.pw-back:hover { color: var(--ink-950); }
.pw-back span { color: var(--accent-700); font-size: 14px; }

.pw-form .form-header {
  margin-bottom: 20px;
}

.pw-form .form-header h2 {
  margin: 0 0 6px;
  font-size: 20px;
  font-weight: 600;
  color: var(--ink-950);
}

.pw-form .form-header p {
  margin: 0;
  color: var(--ink-600);
  font-size: 13px;
  line-height: 1.55;
}

.field-group {
  display: grid;
  gap: 12px;
  margin-bottom: 16px;
}

.field { display: grid; gap: 6px; }

.field label {
  font-size: 13px;
  font-weight: 500;
  color: var(--ink-700);
}

.field input {
  min-height: 44px;
  padding: 10px 14px;
  border-radius: 8px;
  border: 1px solid var(--ink-400);
  background: #ffffff;
  color: var(--ink-950);
  font-size: 14px;
  font-family: inherit;
}

.field input:focus {
  border-color: var(--accent-600);
  box-shadow: 0 0 0 3px var(--accent-100, rgba(37, 99, 235, 0.1));
  outline: none;
}

.field input::placeholder { color: var(--ink-500); }

.pw-submit {
  min-height: 48px;
  width: 100%;
  border: none;
  border-radius: 10px;
  background: var(--ink-950);
  color: #ffffff;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition: background 140ms ease;
}

.pw-submit:hover { background: var(--ink-800); }
.pw-submit:disabled { opacity: 0.45; cursor: not-allowed; }

.pw-hint {
  margin: 12px 0 0;
  color: var(--ink-500);
  font-size: 12px;
  line-height: 1.5;
}

.pw-forgot {
  display: inline-block;
  margin-top: 12px;
  color: var(--accent-700);
  font-size: 13px;
  font-weight: 500;
}

.pw-forgot:hover { text-decoration: underline; }
</style>
