import { computed, defineComponent, h, reactive, ref } from "vue";
import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SystemMonitorServiceJobStatusPage from "@/pages/system/SystemMonitorServiceJobStatusPage.vue";
import * as serviceJobs from "@/features/system-admin/system-monitor/useSystemMonitorServiceJobs";

vi.mock("vue-router", () => ({
  RouterLink: defineComponent({
    props: { to: { type: [String, Object], required: true } },
    setup(props, { slots }) {
      return () => h("a", { href: typeof props.to === "string" ? props.to : "/system/monitor" }, slots.default?.());
    }
  }),
  useRoute: () => ({ query: { tab: "jobs", status: "degraded", source_status: "degraded" } }),
}));

vi.mock("@/layouts/AdminShellLayout.vue", () => ({
  default: defineComponent({
    setup(_, { slots }) {
      return () => h("main", slots.default?.());
    }
  })
}));

vi.mock("@/features/system-admin/system-monitor/useSystemMonitorServiceJobs", async () => {
  const actual = await vi.importActual<typeof serviceJobs>("@/features/system-admin/system-monitor/useSystemMonitorServiceJobs");
  return {
    ...actual,
    useSystemMonitorServiceJobs: vi.fn(),
  };
});

const mockedUseServiceJobs = vi.mocked(serviceJobs.useSystemMonitorServiceJobs);

describe("SystemMonitorServiceJobStatusPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedUseServiceJobs.mockReturnValue({
      activeTab: ref("jobs"),
      current: computed(() => ({
        items: [{
          jobKey: "settlement-refresh",
          displayName: "Settlement Refresh",
          jobType: "scheduled",
          status: "degraded",
          severity: "major",
          lastRunAt: "2026-05-18T00:00:00Z",
          nextRunAt: null,
          lastSuccessAt: null,
          lastFailureAt: "2026-05-18T00:00:00Z",
          lastFailureSummary: "Delayed dependency evidence.",
          overdueBySeconds: 480,
          ownerHint: "Finance Platform",
          sourceStatus: "degraded",
          summary: "Read-only job posture.",
          sourceAvailability: [],
        }],
        pagination: { page: 1, pageSize: 20, totalPages: 1, totalCount: 1 },
        filterOptions: {},
        sourceAvailability: [],
        returnContext: { target_route_ref: "jobs" },
      })),
      filters: reactive({ status: "degraded", sourceStatus: "degraded", page: 1, pageSize: 20 }),
      forbidden: ref(false),
      loading: ref(false),
      pagination: computed(() => ({ page: 1, pageSize: 20, totalPages: 1, totalCount: 1 })),
      returnContext: computed(() => ({ target_route_ref: "jobs" })),
      services: ref(null),
      jobs: ref(null),
      tasks: ref(null),
      sourceAvailability: computed(() => []),
      surfaceState: computed(() => "ready" as const),
      load: vi.fn(),
      setTab: vi.fn(),
      updateFilter: vi.fn(),
    });
  });

  it("renders low-fi read-only service and job status surface", () => {
    const wrapper = mount(SystemMonitorServiceJobStatusPage);

    expect(wrapper.text()).toContain("Service And Job Status");
    expect(wrapper.text()).toContain("Settlement Refresh");
    expect(wrapper.text()).toContain("Delayed dependency evidence");
    expect(wrapper.text()).toContain("Back to Overview");
    expect(wrapper.text()).not.toMatch(/retry|rerun|worker control|queue mutation/i);
  });
});
