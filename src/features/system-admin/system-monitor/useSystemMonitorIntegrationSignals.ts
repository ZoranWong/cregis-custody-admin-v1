import { computed, onMounted, reactive, ref } from "vue";
import { ApiError } from "@/api/request";
import {
  fetchSystemMonitorIntegrations,
  fetchSystemMonitorSignalDetail,
  fetchSystemMonitorSignals,
} from "@/api/systemMonitor";
import { useUiStore } from "@/stores/ui";
import type {
  SystemMonitorIncidentSignalView,
  SystemMonitorIntegrationHealthItemView,
  SystemMonitorListQuery,
  SystemMonitorListView,
  SystemMonitorSignalDetailView,
} from "./types";

const emptyPage = { page: 1, pageSize: 20, totalPages: 1, totalCount: 0 };

export function useSystemMonitorIntegrations() {
  const uiStore = useUiStore();
  const loading = ref(false);
  const forbidden = ref(false);
  const filters = reactive<SystemMonitorListQuery>({ page: 1, pageSize: 20, sortField: "severity", sortDirection: "desc" });
  const integrations = ref<SystemMonitorListView<SystemMonitorIntegrationHealthItemView> | null>(null);

  const surfaceState = computed(() => {
    if (loading.value && !integrations.value) return "loading";
    if (forbidden.value) return "forbidden";
    if (!integrations.value || integrations.value.items.length === 0) return "empty";
    return "ready";
  });

  async function load(): Promise<void> {
    loading.value = true;
    forbidden.value = false;
    try {
      integrations.value = await fetchSystemMonitorIntegrations({ ...filters });
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 403) {
        forbidden.value = true;
        return;
      }
      uiStore.showToast("error", "Unable to load integration health", "The read-only integration health view is unavailable.");
    } finally {
      loading.value = false;
    }
  }

  async function updateFilter(patch: Partial<SystemMonitorListQuery>): Promise<void> {
    Object.assign(filters, patch, { page: patch.page ?? 1 });
    await load();
  }

  onMounted(() => {
    void load();
  });

  return {
    filters,
    forbidden,
    integrations,
    loading,
    pagination: computed(() => integrations.value?.pagination ?? emptyPage),
    sourceAvailability: computed(() => integrations.value?.sourceAvailability ?? []),
    surfaceState,
    load,
    updateFilter,
  };
}

export function useSystemMonitorSignals() {
  const uiStore = useUiStore();
  const loading = ref(false);
  const forbidden = ref(false);
  const filters = reactive<SystemMonitorListQuery>({ page: 1, pageSize: 20, sortField: "detected_at", sortDirection: "desc" });
  const signals = ref<SystemMonitorListView<SystemMonitorIncidentSignalView> | null>(null);
  const selected = ref<SystemMonitorSignalDetailView | null>(null);

  const surfaceState = computed(() => {
    if (loading.value && !signals.value) return "loading";
    if (forbidden.value) return "forbidden";
    if (!signals.value || signals.value.items.length === 0) return "empty";
    return "ready";
  });

  async function load(): Promise<void> {
    loading.value = true;
    forbidden.value = false;
    try {
      signals.value = await fetchSystemMonitorSignals({ ...filters });
      if (!selected.value && signals.value.items[0]) {
        selected.value = await fetchSystemMonitorSignalDetail(signals.value.items[0].signalKey, {
          returnTo: "signals",
          returnFilterContext: JSON.stringify({ ...filters }),
        });
      }
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 403) {
        forbidden.value = true;
        return;
      }
      uiStore.showToast("error", "Unable to load incident signals", "The read-only signal timeline is unavailable.");
    } finally {
      loading.value = false;
    }
  }

  async function selectSignal(signalKey: string): Promise<void> {
    selected.value = await fetchSystemMonitorSignalDetail(signalKey, {
      returnTo: "signals",
      returnFilterContext: JSON.stringify({ ...filters }),
    });
  }

  async function updateFilter(patch: Partial<SystemMonitorListQuery>): Promise<void> {
    Object.assign(filters, patch, { page: patch.page ?? 1 });
    selected.value = null;
    await load();
  }

  onMounted(() => {
    void load();
  });

  return {
    filters,
    forbidden,
    loading,
    pagination: computed(() => signals.value?.pagination ?? emptyPage),
    selected,
    signals,
    sourceAvailability: computed(() => signals.value?.sourceAvailability ?? []),
    surfaceState,
    load,
    selectSignal,
    updateFilter,
  };
}
