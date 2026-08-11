<template>
  <div
    v-if="show"
    class="loading-overlay"
    role="status"
    aria-live="polite"
    aria-busy="true"
  >
    <div class="loading-card">
      <span class="loading-spinner" aria-hidden="true"></span>
      <span>{{ label }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    show: boolean;
    label?: string;
  }>(),
  {
    label: "Loading...",
  },
);
</script>

<style scoped>
.loading-overlay {
  position: absolute;
  inset: 0;
  z-index: 20;
  display: grid;
  place-items: center;
  min-height: 120px;
  background: rgba(248, 250, 252, 0.74);
  backdrop-filter: blur(2px);
}

.loading-card {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border: 1px solid var(--ink-200);
  border-radius: 999px;
  background: #fff;
  box-shadow: 0 14px 34px rgba(15, 23, 42, 0.12);
  color: var(--ink-700);
  font-size: 12px;
  font-weight: 600;
}

.loading-spinner {
  width: 16px;
  height: 16px;
  border: 2px solid var(--ink-200);
  border-top-color: var(--accent-600);
  border-radius: 50%;
  animation: loading-spin 0.8s linear infinite;
}

@keyframes loading-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .loading-spinner {
    animation-duration: 1.6s;
  }
}
</style>
