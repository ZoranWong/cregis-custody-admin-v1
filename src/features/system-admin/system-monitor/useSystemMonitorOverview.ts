import { computed, onMounted, ref } from "vue";
import { ApiError } from "@/api/request";
import { fetchSystemMonitorOverview } from "@/api/systemMonitor";
import { overviewSurfaceState } from "@/features/system-admin/system-monitor/state";
import type {
  SystemMonitorOverviewView,
  SystemMonitorSurfaceState,
} from "@/features/system-admin/system-monitor/types";
import { useUiStore } from "@/stores/ui";

export function useSystemMonitorOverview() {
  const uiStore = useUiStore();
  const loading = ref(false);
  const overview = ref<SystemMonitorOverviewView | null>(null);
  const forbidden = ref(false);

  const surfaceState = computed<SystemMonitorSurfaceState>(() => {
    if (loading.value && !overview.value) {
      return "loading";
    }
    if (forbidden.value) {
      return "forbidden";
    }
    if (!overview.value) {
      return "empty";
    }
    return overviewSurfaceState(overview.value);
  });

  async function load(force = false): Promise<void> {
    if (loading.value && !force) {
      return;
    }
    loading.value = true;
    forbidden.value = false;
    try {
      overview.value = await fetchSystemMonitorOverview();
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 403) {
        forbidden.value = true;
        overview.value = null;
        return;
      }
      uiStore.showToast("error", "Unable to load System Monitor", "System Monitor overview is currently unavailable.");
    } finally {
      loading.value = false;
    }
  }

  onMounted(() => {
    void load();
  });

  return {
    loading,
    overview,
    surfaceState,
    load,
  };
}
