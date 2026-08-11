import { ref } from "vue";
import { defineStore } from "pinia";
import { fetchOperationsSummary } from "@/api/operations";

export const useNavigationStore = defineStore("navigation", () => {
  const userMenuOpen = ref(false);
  const onboardingBadge = ref(0);
  const taskBadge = ref(0);
  const shellMetricsLoaded = ref(false);
  const shellMetricsLoading = ref(false);

  function setUserMenuOpen(open: boolean): void {
    userMenuOpen.value = open;
  }

  async function ensureShellMetrics(force = false): Promise<void> {
    if (shellMetricsLoading.value) {
      return;
    }
    if (!force && shellMetricsLoaded.value) {
      return;
    }
    shellMetricsLoading.value = true;
    try {
      const summary = await fetchOperationsSummary();
      onboardingBadge.value = summary.onboardingPendingReviewCount || 0;
      taskBadge.value = summary.collaborationPendingCount || 0;
      shellMetricsLoaded.value = true;
    } catch {
      if (force) {
        shellMetricsLoaded.value = false;
      }
    } finally {
      shellMetricsLoading.value = false;
    }
  }

  function resetShellMetrics(): void {
    onboardingBadge.value = 0;
    taskBadge.value = 0;
    shellMetricsLoaded.value = false;
    shellMetricsLoading.value = false;
  }

  return {
    userMenuOpen,
    onboardingBadge,
    taskBadge,
    shellMetricsLoaded,
    shellMetricsLoading,
    setUserMenuOpen,
    ensureShellMetrics,
    resetShellMetrics
  };
});
