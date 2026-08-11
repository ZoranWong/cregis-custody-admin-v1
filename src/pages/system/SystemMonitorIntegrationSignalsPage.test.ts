import { computed, defineComponent, h, reactive, ref } from "vue";
import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SystemMonitorIncidentSignalsPage from "@/pages/system/SystemMonitorIncidentSignalsPage.vue";
import SystemMonitorIntegrationHealthPage from "@/pages/system/SystemMonitorIntegrationHealthPage.vue";
import * as integrationSignals from "@/features/system-admin/system-monitor/useSystemMonitorIntegrationSignals";
import type {
  SystemMonitorIncidentSignalView,
  SystemMonitorIntegrationHealthItemView,
  SystemMonitorListView,
  SystemMonitorSignalDetailView,
} from "@/features/system-admin/system-monitor/types";

vi.mock("vue-router", () => ({
  RouterLink: defineComponent({
    props: { to: { type: [String, Object], required: true } },
    setup(props, { slots }) {
      return () => h("a", { href: typeof props.to === "string" ? props.to : "/system/monitor" }, slots.default?.());
    },
  }),
  useRoute: () => ({
    query: {
      severity: "major",
      affected_area: "integrations",
      integration_type: "provider",
      source_status: "stale",
    },
  }),
}));

vi.mock("@/layouts/AdminShellLayout.vue", () => ({
  default: defineComponent({
    setup(_, { slots }) {
      return () => h("main", slots.default?.());
    },
  }),
}));

vi.mock("@/features/system-admin/system-monitor/useSystemMonitorIntegrationSignals", () => ({
  useSystemMonitorIntegrations: vi.fn(),
  useSystemMonitorSignals: vi.fn(),
}));

const mockedUseIntegrations = vi.mocked(integrationSignals.useSystemMonitorIntegrations);
const mockedUseSignals = vi.mocked(integrationSignals.useSystemMonitorSignals);

describe("SystemMonitorIntegrationSignals pages", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedUseIntegrations.mockReturnValue({
      filters: reactive({ page: 1, pageSize: 20, sortField: "severity", sortDirection: "desc" }),
      forbidden: ref(false),
      integrations: ref(list("integrations", [integrationItem()])),
      loading: ref(false),
      pagination: computed(() => ({ page: 1, pageSize: 20, totalPages: 1, totalCount: 1 })),
      sourceAvailability: computed(() => list("integrations", []).sourceAvailability),
      surfaceState: computed(() => "ready" as const),
      load: vi.fn(),
      updateFilter: vi.fn(),
    });
    mockedUseSignals.mockReturnValue({
      filters: reactive({ page: 1, pageSize: 20, sortField: "detected_at", sortDirection: "desc" }),
      forbidden: ref(false),
      loading: ref(false),
      pagination: computed(() => ({ page: 1, pageSize: 20, totalPages: 1, totalCount: 1 })),
      selected: ref(signalDetail()),
      signals: ref(list("signals", [signalItem()])),
      sourceAvailability: computed(() => list("signals", []).sourceAvailability),
      surfaceState: computed(() => "ready" as const),
      load: vi.fn(),
      selectSignal: vi.fn(),
      updateFilter: vi.fn(),
    });
  });

  it("renders read-only integration health with inline detail and source freshness", () => {
    const wrapper = mount(SystemMonitorIntegrationHealthPage);

    expect(wrapper.text()).toContain("Integration Health");
    expect(wrapper.text()).toContain("Provider Ledger");
    expect(wrapper.text()).toContain("Provider heartbeat stale.");
    expect(wrapper.text()).toContain("source_mode=in_memory");
    expect(wrapper.text()).toContain("Back to Overview");
    expect(wrapper.text()).not.toMatch(/credential|retry|callback|enable|disable|configuration write/i);
  });

  it("renders signal timeline, detail, routing hints and read-only boundary", () => {
    const wrapper = mount(SystemMonitorIncidentSignalsPage);

    expect(wrapper.text()).toContain("Incident Signals");
    expect(wrapper.text()).toContain("Provider heartbeat stale.");
    expect(wrapper.text()).toContain("Routing: Integration Health");
    expect(wrapper.text()).toContain("Acknowledgement disabled");
    expect(wrapper.text()).toContain("No acknowledgement, assignment, alert delivery, escalation, recovery, retry, or configuration write");
    expect(wrapper.text()).toContain("source_mode=in_memory");
    expect(wrapper.text()).not.toMatch(/acknowledge now|assign incident|send alert|escalate now|retry provider/i);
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
