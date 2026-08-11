import { computed, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { fetchOpsHomeSurface } from "@/api/operations";
import { useUiStore } from "@/stores/ui";
import type { OpsHomeDataSourceStatusView, OpsHomeSurfaceView } from "@/types/models";

export function useOpsHome() {
  const router = useRouter();
  const uiStore = useUiStore();
  const loading = ref(false);
  const surface = ref<OpsHomeSurfaceView | null>(null);

  const summaryCards = computed(() => surface.value?.summaryCards ?? {
    onboardingCount: 0,
    supplementPendingCount: 0,
    slaWarningCount: 0,
    expiryCount: 0
  });
  const todoItems = computed(() => surface.value?.todoList.items ?? []);
  const todoTotal = computed(() => surface.value?.todoList.totalCount ?? 0);
  const quickActions = computed(() => surface.value?.quickActions.modules ?? []);
  const dataSourceStatus = computed(() => surface.value?.dataSourceStatus ?? []);
  const allCardsZero = computed(() => Object.values(summaryCards.value).every((value) => value === 0));

  async function load(force = false): Promise<void> {
    if (!force && surface.value) {
      return;
    }
    loading.value = true;
    try {
      surface.value = await fetchOpsHomeSurface();
    } catch (caught) {
      uiStore.showToast("error", "Unable to load operations home", caught instanceof Error ? caught.message : "Operations home unavailable.");
    } finally {
      loading.value = false;
    }
  }

  function goTo(target: string): void {
    if (target.startsWith("/")) {
      void router.push(target);
    }
  }

  function sourceStateLabel(state: OpsHomeDataSourceStatusView["state"]): string {
    if (state === "deferred") {
      return "deferred";
    }
    if (state === "unavailable") {
      return "unavailable";
    }
    if (state === "degraded") {
      return "degraded";
    }
    return "ok";
  }

  onMounted(() => {
    void load();
  });

  return {
    loading,
    surface,
    summaryCards,
    todoItems,
    todoTotal,
    quickActions,
    dataSourceStatus,
    allCardsZero,
    load,
    goTo,
    sourceStateLabel
  };
}
