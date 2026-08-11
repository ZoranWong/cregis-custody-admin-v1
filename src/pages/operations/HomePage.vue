<template>
  <AdminShellLayout>
    <div class="workbench-entry-page" data-testid="operations-home-page">
      <header class="page-header">
        <div class="page-header__main">
          <p class="page-eyebrow">Operations Home</p>
          <h1 class="page-title">{{ entry.entryTitle }}</h1>
          <p class="page-subtitle">{{ entry.landingReasonOrActiveRole }}</p>
        </div>
      </header>

      <div class="status-block">
        <div class="sb-row">
          <span class="sb-label">Workspace Status</span>
          <span class="sb-dot" :class="entry.workspaceStatusTone"></span>
          <span class="sb-value" :class="entry.workspaceStatusTone">{{ entry.workspaceStatusLabel }}</span>
        </div>
        <span class="sb-desc">{{ entry.workspaceStatusDescription }}</span>
      </div>

      <div class="primary-card">
        <h2>{{ entry.primaryAction.label }}</h2>
        <button class="btn btn-primary" type="button" @click="acknowledgePrimaryAction">
          Open Workspace →
        </button>
      </div>

      <div v-if="entry.secondaryRoutes.length" class="secondary-routes" aria-label="Secondary routes">
        <article
          v-for="secondary in entry.secondaryRoutes"
          :key="secondary.entryId"
          class="secondary-card"
        >
          <h3>{{ secondary.title }} Center</h3>
          <p>{{ secondaryCopy(secondary.entryId) }}</p>
        </article>
      </div>

      <div v-if="entry.systemAdminBootstrapActions?.length" class="primary-card system-admin-card">
        <h2>Bootstrap actions</h2>
        <p class="pc-desc">Employee access setup remains the only active bootstrap action in this entry.</p>
        <div class="system-actions">
          <button
            v-for="action in entry.systemAdminBootstrapActions"
            :key="action.actionId"
            class="btn btn-secondary"
            type="button"
            @click="goTo(action.destinationOrIntent)"
          >
            {{ action.label }}
          </button>
        </div>
      </div>
    </div>
  </AdminShellLayout>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useRouter } from "vue-router";
import AdminShellLayout from "@/layouts/AdminShellLayout.vue";
import { useAuthBootstrapStore } from "@/stores/authBootstrap";
import { useUiStore } from "@/stores/ui";
import { buildWorkbenchEntryViewModel, type WorkbenchEntryId } from "@/features/workbench/workbenchEntry";

const router = useRouter();
const authBootstrapStore = useAuthBootstrapStore();
const uiStore = useUiStore();

const entry = computed(() => buildWorkbenchEntryViewModel(authBootstrapStore.postAuthRoute));

function goTo(target: string): void {
  if (target.startsWith("/")) {
    void router.push(target);
  }
}

function acknowledgePrimaryAction(): void {
  if (entry.value.primaryAction.destinationOrIntent.startsWith("/")) {
    void router.push(entry.value.primaryAction.destinationOrIntent);
    return;
  }
  uiStore.showToast(
    "info",
    "Workbench entry ready",
    `${entry.value.primaryAction.label} will open once the domain page is available.`,
  );
}

function secondaryCopy(entryId: WorkbenchEntryId): string {
  switch (entryId) {
    case "risk":
      return "Switch to the risk management perspective for alert review and incident handling.";
    case "compliance":
      return "Access compliance governance, review, and audit tracking.";
    case "audit":
      return "Review audit evidence and historical control activity.";
    case "system_administration":
      return "Prepare bootstrap employee access and initial role assignment.";
    default:
      return "Switch to another authorized workspace perspective.";
  }
}
</script>

<style src="./HomePage.css"></style>
