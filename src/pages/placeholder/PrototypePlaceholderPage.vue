<template>
  <AdminShellLayout>
    <div class="workbench-page">
      <header class="page-header">
        <div class="page-header__main">
          <p class="page-eyebrow">{{ eyebrow }}</p>
          <h1 class="page-title">{{ title }}</h1>
          <p class="page-subtitle">{{ description }}</p>
        </div>
      </header>

      <section class="detail-panel">
        <h2>Prototype route placeholder</h2>
        <p class="muted">This navigation entry is visible to match the current prototype shell. The production workflow for this surface has not been implemented in this frontend slice.</p>
      </section>
    </div>
  </AdminShellLayout>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useRoute } from "vue-router";
import AdminShellLayout from "@/layouts/AdminShellLayout.vue";

const route = useRoute();

const title = computed(() => String(route.meta.title || "Prototype Route"));
const eyebrow = computed(() => String(route.meta.subtitle || "Admin"));
const description = computed(() => String(route.meta.description || "This route is reserved by the prototype navigation."));
</script>
