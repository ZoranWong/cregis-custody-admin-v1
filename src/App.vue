<template>
  <RouterView />
  <GlobalToast />
</template>

<script setup lang="ts">
import { RouterView } from "vue-router";
import GlobalToast from "@/components/common/GlobalToast.vue";
</script>
