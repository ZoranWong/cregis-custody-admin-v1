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
    <div class="auth-card mfa-card" data-testid="mfa-challenge-page">
      <div class="mfa-stepper">
        <span :class="{ active: pending?.totp }">1. TOTP configured</span>
        <span class="active">2. Verify your identity</span>
        <span>3. Enter admin workspace</span>
      </div>
      <h1>Verify your admin sign-in</h1>
      <p>Enter a fresh 6-digit code from your authenticator app to finish sign-in. {{ pending?.passkey ? "A registered passkey can also be used for this challenge." : "Passkey remains optional and can be added later from Security." }}</p>

      <form class="mfa-inline-form" @submit.prevent="submitTotp">
        <label for="mfaChallengeCode">Authentication code</label>
        <input id="mfaChallengeCode" v-model="code" data-testid="mfa-challenge-code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="123456" required>
        <button class="button button-secondary auth-submit" data-testid="mfa-challenge-submit" type="submit" :disabled="busy">Verify and enter</button>
      </form>

      <template v-if="pending?.passkey">
        <div class="divider">Alternative challenge</div>
        <button class="button button-primary" type="button" :disabled="busy" @click="submitPasskey">Use registered passkey</button>
      </template>
      <div v-else class="mfa-note-card">
        <strong>Optional next step</strong>
        <span>After you enter the portal, open Security from the user menu if you want to add a passkey as an additional second-factor option.</span>
      </div>

      <div class="mfa-secondary-actions">
        <button class="button button-secondary" type="button" :disabled="busy" @click="restartSignIn">Start sign-in again</button>
      </div>
    </div>
  </AuthLayout>
</template>

<script setup lang="ts">
import AuthLayout from "@/layouts/AuthLayout.vue";
import { useMfaChallenge } from "@/features/mfa/useMfaChallenge";
import { watch } from "vue";

const { code, busy, pending, restartSignIn, submitTotp, submitPasskey } = useMfaChallenge();

// 输入满 6 位自动提交
watch(code, (val) => {
  if (val.length === 6 && !busy.value) {
    void submitTotp();
  }
});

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
</script>
