import { computed, onMounted, reactive, ref } from "vue";
import { ApiError } from "@/api/request";
import {
  fetchSystemMonitorJobs,
  fetchSystemMonitorServices,
  fetchSystemMonitorTasks,
} from "@/api/systemMonitor";
import type {
  SystemMonitorJobHealthItemView,
  SystemMonitorListQuery,
  SystemMonitorListView,
  SystemMonitorServiceHealthItemView,
  SystemMonitorTaskHealthItemView,
} from "./types";
import { useUiStore } from "@/stores/ui";

export type ServiceJobTab = "services" | "jobs" | "tasks";

const emptyPage = { page: 1, pageSize: 20, totalPages: 1, totalCount: 0 };

export function useSystemMonitorServiceJobs(initialTab: ServiceJobTab = "services") {
  const uiStore = useUiStore();
  const activeTab = ref<ServiceJobTab>(initialTab);
  const loading = ref(false);
  const forbidden = ref(false);
  const filters = reactive<SystemMonitorListQuery>({ page: 1, pageSize: 20, sortField: "severity", sortDirection: "desc" });
  const services = ref<SystemMonitorListView<SystemMonitorServiceHealthItemView> | null>(null);
  const jobs = ref<SystemMonitorListView<SystemMonitorJobHealthItemView> | null>(null);
  const tasks = ref<SystemMonitorListView<SystemMonitorTaskHealthItemView> | null>(null);

  const current = computed(() => {
    if (activeTab.value === "jobs") return jobs.value;
    if (activeTab.value === "tasks") return tasks.value;
    return services.value;
  });

  const surfaceState = computed(() => {
    if (loading.value && !current.value) return "loading";
    if (forbidden.value) return "forbidden";
    if (!current.value || current.value.items.length === 0) return "empty";
    return "ready";
  });

  async function load(): Promise<void> {
    loading.value = true;
    forbidden.value = false;
    try {
      const query = { ...filters };
      if (activeTab.value === "jobs") jobs.value = await fetchSystemMonitorJobs(query);
      else if (activeTab.value === "tasks") tasks.value = await fetchSystemMonitorTasks(query);
      else services.value = await fetchSystemMonitorServices(query);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 403) {
        forbidden.value = true;
        return;
      }
      uiStore.showToast("error", "Unable to load System Monitor status", "The read-only service/job/task view is unavailable.");
    } finally {
      loading.value = false;
    }
  }

  async function setTab(tab: ServiceJobTab): Promise<void> {
    activeTab.value = tab;
    filters.page = 1;
    await load();
  }

  async function updateFilter(patch: Partial<SystemMonitorListQuery>): Promise<void> {
    Object.assign(filters, patch, { page: patch.page ?? 1 });
    await load();
  }

  const pagination = computed(() => current.value?.pagination ?? emptyPage);
  const sourceAvailability = computed(() => current.value?.sourceAvailability ?? []);
  const returnContext = computed(() => current.value?.returnContext ?? {});

  onMounted(() => {
    void load();
  });

  return {
    activeTab,
    current,
    filters,
    forbidden,
    loading,
    pagination,
    returnContext,
    services,
    jobs,
    tasks,
    sourceAvailability,
    surfaceState,
    load,
    setTab,
    updateFilter,
  };
}

export function serviceJobTab(value: unknown): ServiceJobTab {
  return value === "jobs" || value === "tasks" ? value : "services";
}
