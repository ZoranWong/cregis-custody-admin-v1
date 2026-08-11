<template>
  <span class="status-pill-inline" :class="toneClass">{{ label }}</span>
</template>

<script setup lang="ts">
import { computed } from "vue";

const props = defineProps<{
  label: string;
  tone?: "success" | "warn" | "danger" | "info" | "neutral";
}>();

const toneClass = computed(() => props.tone || "neutral");
</script>

<style scoped>
.status-pill-inline {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border-radius: 999px;
  padding: 4px 10px;
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
}

.status-pill-inline.success { background: rgba(5, 150, 105, 0.12); color: #047857; }
.status-pill-inline.warn { background: rgba(217, 119, 6, 0.12); color: #b45309; }
.status-pill-inline.danger { background: rgba(220, 38, 38, 0.12); color: #b91c1c; }
.status-pill-inline.info { background: rgba(14, 165, 233, 0.12); color: #0369a1; }
.status-pill-inline.neutral { background: rgba(148, 163, 184, 0.16); color: #475569; }
</style>
