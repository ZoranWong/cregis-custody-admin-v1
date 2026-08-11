import { createPinia, setActivePinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import { defineComponent, h } from "vue";
import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchOpsMerchants } from "@/api/operations";
import { useOpsMerchantList } from "@/features/ops/useMerchantList";

vi.mock("@/api/operations", () => ({
  fetchOpsMerchants: vi.fn()
}));

const mockedFetchOpsMerchants = vi.mocked(fetchOpsMerchants);

function flushPromises(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 0));
}

async function mountSubject() {
  const pinia = createPinia();
  setActivePinia(pinia);

  let api: ReturnType<typeof useOpsMerchantList> | null = null;
  const Harness = defineComponent({
    setup() {
      api = useOpsMerchantList();
      return () => h("div");
    }
  });
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/merchants", name: "merchant-list", component: Harness },
      { path: "/merchants/:merchantId", name: "merchant-detail", component: { template: "<div />" } }
    ]
  });
  await router.push("/merchants");
  await router.isReady();
  mount(Harness, {
    global: {
      plugins: [pinia, router]
    }
  });
  await flushPromises();
  return { api: api!, router };
}

describe("useOpsMerchantList", () => {
  beforeEach(() => {
    mockedFetchOpsMerchants.mockReset();
    mockedFetchOpsMerchants.mockResolvedValue({
      records: [{
        merchantId: "42",
        name: "Zenith Treasury",
        type: "Institution",
        status: "ACTIVE",
        statusLabel: "Active",
        tier: "-",
        activityLevel: "Approved",
        expiryDate: "-"
      }],
      pagination: {
        page: 1,
        pageSize: 10,
        totalCount: 1,
        totalPages: 1
      },
      summary: {
        total: 1,
        renewalWarning: 0,
        expired: 0
      },
      filterOptions: {
        statusOptions: [{ code: "all", label: "All statuses" }, { code: "ACTIVE", label: "Active" }],
        tierOptions: [{ code: "all", label: "All tiers" }],
        expiryRangeOptions: [{ code: "all", label: "All expiry" }],
        sortOptions: [{ code: "expiry_asc", label: "Expiry soonest" }]
      }
    });
  });

  it("loads merchant management state from the operations endpoint", async () => {
    const { api } = await mountSubject();

    expect(mockedFetchOpsMerchants).toHaveBeenCalledTimes(1);
    expect(mockedFetchOpsMerchants).toHaveBeenCalledWith(expect.objectContaining({
      search: "",
      status: "all",
      tier: "all",
      expiryRange: "all",
      sort: "expiry_asc",
      page: 1,
      pageSize: 10
    }));
    expect(api.records.value[0]?.name).toBe("Zenith Treasury");
    expect(api.records.value[0]?.status).toBe("ACTIVE");
    expect(api.records.value[0]?.tier).toBe("-");
    expect(api.records.value[0]?.expiryDate).toBe("-");
    expect(api.summary.value.total).toBe(1);
  });

  it("updates filters with ops merchant query fields", async () => {
    const { api } = await mountSubject();

    await api.updateFilters({
      search: "zenith",
      status: "normal",
      tier: "Strategic",
      expiryRange: "30d",
      sort: "name_asc"
    });

    expect(mockedFetchOpsMerchants).toHaveBeenLastCalledWith(expect.objectContaining({
      search: "zenith",
      status: "normal",
      tier: "Strategic",
      expiryRange: "30d",
      sort: "name_asc",
      page: 1
    }));
  });

  it("routes to merchant detail", async () => {
    const { api, router } = await mountSubject();

    api.openDetail("M-2001");
    await flushPromises();

    expect(router.currentRoute.value.name).toBe("merchant-detail");
    expect(router.currentRoute.value.params.merchantId).toBe("M-2001");
  });
});
