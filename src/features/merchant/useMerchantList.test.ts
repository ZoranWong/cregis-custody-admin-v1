import { createPinia, setActivePinia } from "pinia";
import { mount } from "@vue/test-utils";
import { createMemoryHistory, createRouter } from "vue-router";
import { defineComponent, h } from "vue";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchMerchantFilterOptions, fetchMerchantListSummary, fetchMerchants } from "@/api/merchant";
import { useMerchantList } from "@/features/merchant/useMerchantList";

vi.mock("@/api/merchant", () => ({
  fetchMerchantFilterOptions: vi.fn(),
  fetchMerchantListSummary: vi.fn(),
  fetchMerchants: vi.fn()
}));

const mockedFetchMerchantFilterOptions = vi.mocked(fetchMerchantFilterOptions);
const mockedFetchMerchantListSummary = vi.mocked(fetchMerchantListSummary);
const mockedFetchMerchants = vi.mocked(fetchMerchants);

function flushPromises(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 0));
}

function primeMerchantApiMocks(): void {
  mockedFetchMerchantListSummary.mockResolvedValue({
    totalCount: 12,
    activeCount: 8,
    inactiveCount: 4,
    onboardingCount: 3,
    overviewSummary: "12 merchants tracked."
  });
  mockedFetchMerchantFilterOptions.mockResolvedValue({
    views: [{ code: "ALL", label: "All merchants" }],
    statuses: [{ code: "ACTIVE", label: "Active" }],
    merchantTypes: [{ code: "REGULATED_VASP", label: "Regulated VASP" }]
  });
  mockedFetchMerchants.mockResolvedValue({
    records: [{ id: 1, merchantName: "Atlas Pay Network" }],
    total: 1,
    pageNum: 1,
    pageSize: 10,
    pages: 1
  });
}

async function mountSubject(path = "/merchants") {
  const pinia = createPinia();
  setActivePinia(pinia);

  let api: ReturnType<typeof useMerchantList> | null = null;
  const Harness = defineComponent({
    setup() {
      api = useMerchantList();
      return () => h("div");
    }
  });
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/merchants", name: "merchant-list", component: Harness }]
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

describe("useMerchantList", () => {
  beforeEach(() => {
    mockedFetchMerchantFilterOptions.mockReset();
    mockedFetchMerchantListSummary.mockReset();
    mockedFetchMerchants.mockReset();
    primeMerchantApiMocks();
  });

  it("loads the merchant page state from canonical APIs", async () => {
    const { api } = await mountSubject();

    expect(mockedFetchMerchantListSummary).toHaveBeenCalledTimes(1);
    expect(mockedFetchMerchantFilterOptions).toHaveBeenCalledTimes(1);
    expect(mockedFetchMerchants).toHaveBeenCalledTimes(1);
    expect(api.summary.value?.totalCount).toBe(12);
    expect(api.page.value?.records[0]?.merchantName).toBe("Atlas Pay Network");
  });

  it("resets merchant filters back to the default query", async () => {
    const { api, router } = await mountSubject("/merchants?view=ONBOARDING&status=ACTIVE&merchantType=REGULATED_VASP&keyword=atlas");

    await api.resetFilters();
    await flushPromises();

    expect(router.currentRoute.value.query.view).toBe("ALL");
    expect(router.currentRoute.value.query.status).toBeUndefined();
    expect(router.currentRoute.value.query.merchantType).toBeUndefined();
    expect(router.currentRoute.value.query.keyword).toBeUndefined();
  });

  it("updates merchant page size through the route query", async () => {
    const { api, router } = await mountSubject("/merchants?pageSize=10");

    await api.setPageSize(20);
    await flushPromises();

    expect(router.currentRoute.value.query.pageSize).toBe("20");
    expect(router.currentRoute.value.query.pageNum).toBe("1");
  });
});
