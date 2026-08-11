import { createPinia, setActivePinia } from "pinia";
import { mount } from "@vue/test-utils";
import { createMemoryHistory, createRouter } from "vue-router";
import { defineComponent, h } from "vue";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/api/request";
import {
  fetchCaseFilterOptions,
  fetchCaseSummary,
  fetchCases
} from "@/api/kyb";
import { useKybWorkbench } from "@/features/kyb-workbench/useKybWorkbench";
import { useUiStore } from "@/stores/ui";

vi.mock("@/api/kyb", () => ({
  fetchCaseFilterOptions: vi.fn(),
  fetchCaseSummary: vi.fn(),
  fetchCases: vi.fn()
}));

const mockedFetchCaseFilterOptions = vi.mocked(fetchCaseFilterOptions);
const mockedFetchCaseSummary = vi.mocked(fetchCaseSummary);
const mockedFetchCases = vi.mocked(fetchCases);

function flushPromises(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 0));
}

function primeKybApiMocks(): void {
  mockedFetchCaseFilterOptions.mockResolvedValue({
    views: [{ code: "PENDING", label: "Pending" }]
  });
  mockedFetchCases.mockResolvedValue({
    records: [{ id: 11, merchantName: "Acme" }],
    total: 1
  });
  mockedFetchCaseSummary.mockResolvedValue({
    pendingReview: 3,
    overviewSummary: "3 cases need attention."
  });
}

async function mountSubject(path = "/kyb") {
  const pinia = createPinia();
  setActivePinia(pinia);

  let api: ReturnType<typeof useKybWorkbench> | null = null;
  const Harness = defineComponent({
    setup() {
      api = useKybWorkbench();
      return () => h("div");
    }
  });
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/kyb", name: "kyb", component: Harness }]
  });
  await router.push(path);
  await router.isReady();
  mount(Harness, {
    global: {
      plugins: [pinia, router]
    }
  });
  await flushPromises();
  return {
    api: api!,
    router
  };
}

describe("useKybWorkbench", () => {
  beforeEach(() => {
    mockedFetchCaseFilterOptions.mockReset();
    mockedFetchCaseSummary.mockReset();
    mockedFetchCases.mockReset();
    primeKybApiMocks();
  });

  it("loads case filter options, summary, and page for the workbench", async () => {
    const { api } = await mountSubject("/kyb");

    expect(mockedFetchCaseFilterOptions).toHaveBeenCalledTimes(1);
    expect(mockedFetchCases).toHaveBeenCalledTimes(1);
    expect(mockedFetchCaseSummary).toHaveBeenCalledTimes(1);
    expect(api.caseSummary.value?.pendingReview).toBe(3);
    expect(api.casePage.value?.records[0]?.id).toBe(11);
  });

  it("resets case filters back to the canonical defaults", async () => {
    const { api, router } = await mountSubject("/kyb?tab=cases&view=SUPPLEMENT_REQUIRED&caseOwner=alice&caseNo=C-1&processingStatus=UNDER_REVIEW");

    await api.resetCaseFilters();
    await flushPromises();

    expect(router.currentRoute.value.query.tab).toBe("cases");
    expect(router.currentRoute.value.query.view).toBe("PENDING");
    expect(router.currentRoute.value.query.caseOwner).toBeUndefined();
    expect(router.currentRoute.value.query.caseNo).toBeUndefined();
    expect(router.currentRoute.value.query.processingStatus).toBeUndefined();
  });

  it("uses provider-neutral semantic error messages for load failures", async () => {
    mockedFetchCases.mockRejectedValue(new ApiError(
      "state_conflict: stale_onboarding_case",
      409,
      409,
      { code: 409, message: "state_conflict: stale_onboarding_case" }
    ));

    await mountSubject("/kyb");

    expect(useUiStore().toast?.message).toBe("state_conflict: stale_onboarding_case");
  });
});
