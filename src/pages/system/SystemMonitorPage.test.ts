import { mount } from "@vue/test-utils";
import { computed, defineComponent, h, ref } from "vue";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SystemMonitorPage from "@/pages/system/SystemMonitorPage.vue";
import * as overviewModule from "@/features/system-admin/system-monitor/useSystemMonitorOverview";

vi.mock("@/layouts/AdminShellLayout.vue", () => ({
  default: defineComponent({
    setup(_, { slots }) {
      return () => h("main", slots.default?.());
    }
  })
}));

vi.mock("@/features/system-admin/system-monitor/useSystemMonitorOverview", () => ({
  useSystemMonitorOverview: vi.fn(),
}));

const mockedUseOverview = vi.mocked(overviewModule.useSystemMonitorOverview);

describe("SystemMonitorPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders loading and forbidden states distinctly", () => {
    mockedUseOverview.mockReturnValue({
      loading: ref(true),
      overview: ref(null),
      surfaceState: computed(() => "loading" as const),
      load: vi.fn(),
    });
    expect(mount(SystemMonitorPage).get('[data-testid="system-monitor-state-loading"]').text()).toContain("Loading");

    mockedUseOverview.mockReturnValue({
      loading: ref(false),
      overview: ref(null),
      surfaceState: computed(() => "forbidden" as const),
      load: vi.fn(),
    });
    expect(mount(SystemMonitorPage).get('[data-testid="system-monitor-state-forbidden"]').text())
      .toContain("Access unavailable");
  });
});
