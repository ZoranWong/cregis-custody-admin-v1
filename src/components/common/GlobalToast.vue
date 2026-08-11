<template>
  <div v-if="toast" class="toast-stack">
    <div class="toast" :class="toast.type">
      <strong>{{ toast.title }}</strong>
      <span>{{ toast.message }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { storeToRefs } from "pinia";
import { useUiStore } from "@/stores/ui";

const uiStore = useUiStore();
const { toast } = storeToRefs(uiStore);
</script>
