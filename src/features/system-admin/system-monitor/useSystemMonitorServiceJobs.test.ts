import { computed, defineComponent, h, nextTick } from "vue";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useSystemMonitorServiceJobs } from "./useSystemMonitorServiceJobs";
import * as api from "@/api/systemMonitor";
import type {
  SystemMonitorJobHealthItemView,
  SystemMonitorListView,
  SystemMonitorServiceHealthItemView,
  SystemMonitorTaskHealthItemView,
} from "./types";

vi.mock("@/api/systemMonitor", () => ({
  fetchSystemMonitorServices: vi.fn(),
  fetchSystemMonitorJobs: vi.fn(),
  fetchSystemMonitorTasks: vi.fn(),
}));

describe("useSystemMonitorServiceJobs", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    vi.mocked(api.fetchSystemMonitorServices).mockResolvedValue(serviceList("services", []));
    vi.mocked(api.fetchSystemMonitorJobs).mockResolvedValue(jobList("jobs", []));
    vi.mocked(api.fetchSystemMonitorTasks).mockResolvedValue(taskList("tasks", []));
  });

  it("handles filters, pagination, empty inventory and return context", async () => {
    const wrapper = mount(defineComponent({
      setup() {
        const state = useSystemMonitorServiceJobs();
        return () => h("div", [
          h("span", { id: "surface" }, state.surfaceState.value),
          h("span", { id: "target" }, computed(() => String(state.returnContext.value.target_route_ref || "")).value),
          h("button", { id: "filter", onClick: () => state.updateFilter({ status: "down" }) }, "filter"),
        ]);
      },
    }));

    await nextTick();
    await nextTick();

    expect(wrapper.get("#surface").text()).toBe("empty");
    await wrapper.get("#filter").trigger("click");

    expect(api.fetchSystemMonitorServices).toHaveBeenLastCalledWith(expect.objectContaining({ status: "down", page: 1 }));
  });

  it("loads each service/job/task family independently", async () => {
    type ServiceJobsState = ReturnType<typeof useSystemMonitorServiceJobs>;
    let state: ServiceJobsState | undefined;
    mount(defineComponent({
      setup() {
        state = useSystemMonitorServiceJobs();
        return () => h("div");
      },
    }));

    await nextTick();
    if (!state) {
      throw new Error("Service jobs state was not initialized");
    }
    await state.load();
    await state.setTab("jobs");
    await state.setTab("tasks");

    expect(api.fetchSystemMonitorServices).toHaveBeenCalled();
    expect(api.fetchSystemMonitorJobs).toHaveBeenCalled();
    expect(api.fetchSystemMonitorTasks).toHaveBeenCalled();
  });
});

function serviceList(
  target: string,
  items: SystemMonitorServiceHealthItemView[],
): SystemMonitorListView<SystemMonitorServiceHealthItemView> {
  return list(target, items);
}

function jobList(
  target: string,
  items: SystemMonitorJobHealthItemView[],
): SystemMonitorListView<SystemMonitorJobHealthItemView> {
  return list(target, items);
}

function taskList(
  target: string,
  items: SystemMonitorTaskHealthItemView[],
): SystemMonitorListView<SystemMonitorTaskHealthItemView> {
  return list(target, items);
}

function list<T>(target: string, items: T[]): SystemMonitorListView<T> {
  return {
    items,
    pagination: { page: 1, pageSize: 20, totalPages: 1, totalCount: items.length },
    filterOptions: {},
    sourceAvailability: [],
    returnContext: { target_route_ref: target },
  };
}
