<template>
  <div class="bridge-page" data-testid="session-regate-start-bridge">
    <section class="bridge-card">
      <p class="eyebrow">Security Step-Up</p>
      <h1>Preparing strong-auth verification</h1>
      <p>{{ statusMessage }}</p>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useRoute } from "vue-router";
import { useSessionRegate, type SessionRegateReasonCode } from "@/features/auth/useSessionRegate";

const route = useRoute();
const { beginSessionRegate } = useSessionRegate();
const statusMessage = ref("Checking the current session and redirecting to the verification gate.");

const reasonCode = computed<SessionRegateReasonCode>(() => {
  const candidate = route.query.reason;
  if (
    candidate === "high_risk_action"
    || candidate === "security_step_up"
    || candidate === "explicit_reauth"
  ) {
    return candidate;
  }
  return "security_step_up";
});

const returnTarget = computed(() => {
  return typeof route.query.return === "string" ? route.query.return : "/personal-center";
});

onMounted(async () => {
  const started = await beginSessionRegate({
    reasonCode: reasonCode.value,
    returnTarget: returnTarget.value,
  });
  if (!started) {
    statusMessage.value = "Unable to start the verification step. Check the latest toast message for details.";
  }
});
</script>

<style scoped>
.bridge-page {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 24px;
  background: var(--ink-100);
}

.bridge-card {
  width: min(100%, 420px);
  padding: 28px;
  border-radius: 16px;
  border: 1px solid var(--ink-200);
  background: #fff;
  box-shadow: 0 4px 16px rgba(15, 23, 42, 0.04);
}

.eyebrow {
  color: var(--ink-500);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.bridge-card h1 {
  margin-top: 8px;
  font-size: 24px;
  line-height: 1.2;
  letter-spacing: -0.02em;
  color: var(--ink-950);
}

.bridge-card p:last-child {
  margin-top: 12px;
  color: var(--ink-600);
  font-size: 14px;
  line-height: 1.6;
}
</style>
