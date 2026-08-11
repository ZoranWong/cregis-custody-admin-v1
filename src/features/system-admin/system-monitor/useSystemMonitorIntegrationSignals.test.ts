import { computed, defineComponent, h, nextTick } from "vue";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  useSystemMonitorIntegrations,
  useSystemMonitorSignals,
} from "./useSystemMonitorIntegrationSignals";
import * as api from "@/api/systemMonitor";
import type {
  SystemMonitorIncidentSignalView,
  SystemMonitorIntegrationHealthItemView,
  SystemMonitorListView,
  SystemMonitorSignalDetailView,
} from "./types";

vi.mock("@/api/systemMonitor", () => ({
  fetchSystemMonitorIntegrations: vi.fn(),
  fetchSystemMonitorSignals: vi.fn(),
  fetchSystemMonitorSignalDetail: vi.fn(),
}));

describe("useSystemMonitorIntegrationSignals", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    vi.mocked(api.fetchSystemMonitorIntegrations).mockResolvedValue(list("integrations", [integrationItem()]));
    vi.mocked(api.fetchSystemMonitorSignals).mockResolvedValue(list("signals", [signalItem()]));
    vi.mocked(api.fetchSystemMonitorSignalDetail).mockResolvedValue(signalDetail());
  });

  it("loads integration health filters and source state", async () => {
    const wrapper = mount(defineComponent({
      setup() {
        const state = useSystemMonitorIntegrations();
        return () => h("div", [
          h("span", { id: "surface" }, state.surfaceState.value),
          h("span", { id: "count" }, computed(() => String(state.pagination.value.totalCount)).value),
          h("button", { id: "filter", onClick: () => state.updateFilter({ integrationType: "provider", sourceStatus: "stale" }) }, "filter"),
        ]);
      },
    }));

    await nextTick();
    await nextTick();

    expect(wrapper.get("#surface").text()).toBe("ready");
    expect(wrapper.get("#count").text()).toBe("1");
    await wrapper.get("#filter").trigger("click");

    expect(api.fetchSystemMonitorIntegrations).toHaveBeenLastCalledWith(expect.objectContaining({
      integrationType: "provider",
      sourceStatus: "stale",
      page: 1,
    }));
  });

  it("loads signal list, selected detail, filters and return context", async () => {
    type SignalsState = ReturnType<typeof useSystemMonitorSignals>;
    let state: SignalsState | undefined;
    mount(defineComponent({
      setup() {
        state = useSystemMonitorSignals();
        return () => h("div");
      },
    }));

    await nextTick();
    await nextTick();
    if (!state) {
      throw new Error("Signal state was not initialized");
    }

    expect(api.fetchSystemMonitorSignals).toHaveBeenCalledWith(expect.objectContaining({ sortField: "detected_at" }));
    expect(api.fetchSystemMonitorSignalDetail).toHaveBeenCalledWith("integration-provider-stale", expect.objectContaining({
      returnTo: "signals",
      returnFilterContext: expect.stringContaining("detected_at"),
    }));

    await state.updateFilter({ severity: "major", affectedArea: "integrations" });
    expect(api.fetchSystemMonitorSignals).toHaveBeenLastCalledWith(expect.objectContaining({
      severity: "major",
      affectedArea: "integrations",
      page: 1,
    }));

    await state.selectSignal("another-signal");
    expect(api.fetchSystemMonitorSignalDetail).toHaveBeenLastCalledWith("another-signal", expect.objectContaining({
      returnTo: "signals",
    }));
  });
});

function list<T>(target: string, items: T[]): SystemMonitorListView<T> {
  return {
    items,
    pagination: { page: 1, pageSize: 20, totalPages: 1, totalCount: items.length },
    filterOptions: {},
    sourceAvailability: [{
      sourceFamily: "integrations",
      sourceStatus: "stale",
      sourceMode: "in_memory",
      freshnessState: "stale",
      lastCheckedAt: "2026-05-18T00:00:00Z",
      lastSuccessAt: null,
      reason: "source_stale",
      displayMessage: "Integration source is stale.",
      residualRisk: "source_mode=in_memory",
    }],
    returnContext: { target_route_ref: target },
  };
}

function integrationItem(): SystemMonitorIntegrationHealthItemView {
  return {
    integrationKey: "provider-ledger",
    displayName: "Provider Ledger",
    integrationType: "provider",
    status: "degraded",
    severity: "major",
    lastSuccessAt: "2026-05-18T00:00:00Z",
    lastFailureAt: "2026-05-18T00:10:00Z",
    latencyMs: 420,
    failureSummary: "Provider heartbeat stale.",
    ownerHint: "Platform",
    sourceStatus: "stale",
    summary: "Read-only provider posture.",
    sourceAvailability: [],
  };
}

function signalItem(): SystemMonitorIncidentSignalView {
  return {
    signalKey: "integration-provider-stale",
    signalType: "source_stale",
    affectedArea: "integrations",
    affectedObjectType: "integration",
    affectedObjectRef: "provider-ledger",
    status: "stale",
    severity: "major",
    detectedAt: "2026-05-18T00:10:00Z",
    lastCheckedAt: "2026-05-18T00:12:00Z",
    summary: "Provider heartbeat stale.",
    recommendedRouting: [{
      routingHintKey: "inspect-integrations",
      routingType: "read_only_drilldown",
      targetRouteRef: "integrations",
      targetLabel: "Integration Health",
      availability: "available_read_only",
      readOnly: true,
      requiredPermission: "system_monitor_read_permission",
      reason: "Inspect integration health.",
    }],
    acknowledgementProjection: { read_only: true, available: false },
    sourceStatus: "stale",
    sourceAvailability: [],
  };
}

function signalDetail(): SystemMonitorSignalDetailView {
  return {
    signal: signalItem(),
    relatedSourceAvailability: [],
    relatedObjects: [{ objectType: "integration", objectRef: "provider-ledger", readOnly: true }],
    returnContext: { return_to: "signals" },
  };
}
