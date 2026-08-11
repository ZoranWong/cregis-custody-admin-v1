import { createPinia, setActivePinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import { defineComponent, h } from "vue";
import { mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fetchGasAccountDetail,
  fetchGasConfiguration,
  fetchGasConsumption,
  fetchGasOperationsFoundation,
  fetchGasOverview,
  fetchGasTopUps,
  updateGasConfiguration
} from "@/api/operationsGas";
import { useGasOperations } from "@/features/ops/gas/useGasOperations";

vi.mock("@/api/operationsGas", () => ({
  fetchGasAccountDetail: vi.fn(),
  fetchGasConfiguration: vi.fn(),
  fetchGasConsumption: vi.fn(),
  fetchGasOperationsFoundation: vi.fn(),
  fetchGasOverview: vi.fn(),
  fetchGasTopUps: vi.fn(),
  updateGasConfiguration: vi.fn()
}));

const mockedFetchFoundation = vi.mocked(fetchGasOperationsFoundation);
const mockedFetchOverview = vi.mocked(fetchGasOverview);
const mockedFetchConfiguration = vi.mocked(fetchGasConfiguration);
const mockedFetchConsumption = vi.mocked(fetchGasConsumption);
const mockedFetchTopUps = vi.mocked(fetchGasTopUps);
const mockedFetchAccountDetail = vi.mocked(fetchGasAccountDetail);
const mockedUpdateGasConfiguration = vi.mocked(updateGasConfiguration);

function flushPromises(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 0));
}

async function mountSubject() {
  const pinia = createPinia();
  setActivePinia(pinia);
  let api: ReturnType<typeof useGasOperations> | null = null;
  const Harness = defineComponent({
    setup() {
      api = useGasOperations();
      return () => h("div");
    }
  });
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/gas-operations", name: "gas-operations", component: Harness }]
  });
  await router.push("/gas-operations");
  await router.isReady();
  mount(Harness, { global: { plugins: [pinia, router] } });
  await flushPromises();
  return api!;
}

describe("useGasOperations", () => {
  beforeEach(() => {
    mockedFetchFoundation.mockReset();
    mockedFetchOverview.mockReset();
    mockedFetchConfiguration.mockReset();
    mockedFetchConsumption.mockReset();
    mockedFetchTopUps.mockReset();
    mockedFetchAccountDetail.mockReset();
    mockedUpdateGasConfiguration.mockReset();

    mockedFetchFoundation.mockResolvedValue({
      moduleId: "gas_operations",
      canonicalApiRoot: "/v1/ops/gas",
      defaultRoute: "/gas-operations",
      capabilities: {
        canReadGasOperations: true,
        canUpdateConfiguration: false,
        manualTopUpAvailable: false,
        manualTopUpBlockedReason: "not_confirmed_in_p0_contract"
      },
      filterOptions: {
        networkOptions: ["foundation-network"],
        coinOptions: ["FOUNDATION"],
        healthStateOptions: ["healthy"],
        sourceStatusOptions: ["ok"],
        topUpStatusOptions: ["submitted", "processing", "succeeded", "failed", "fulfilled_recorded", "unknown"],
        taskTypeOptions: ["low_balance", "top_up_failed", "stale_top_up", "source_unavailable", "missing_account", "unknown_evidence"]
      },
      sourceAvailability: []
    });
    mockedFetchOverview.mockResolvedValue({
      summary: {
        actionNeededCount: 0,
        degradedCount: 0,
        unknownCount: 0,
        notAvailableCount: 0,
        allClear: true,
        lastSyncedAt: "2026-05-07T00:00:00Z",
        sourceStatus: "degraded"
      },
      lookup: {
        query: null,
        supportedMatchFields: ["merchant_name", "ecode", "project_id", "project_name", "gas_address", "gas_account_ref", "account_id", "vault_account_id", "network", "coin_id"],
        matchedCount: 0,
        matches: []
      },
      needsAttention: [],
      realtimeStatus: {
        autoTopUpProcessingCount: 0,
        staleTopUpCount: 0,
        lastSourceCheckAt: "2026-05-07T00:00:00Z"
      },
      recentActivity: {
        items: [],
        pagination: { page: 1, pageSize: 10, totalPages: 0, totalCount: 0 }
      },
      accountList: {
        items: [{
          gasAccountRef: "gas-001",
          gasConfigRef: "cfg-001",
          ecode: "M-001",
          merchantName: "Merchant Alpha",
          projectId: 1001,
          accountId: "A-001",
          vaultAccountId: "VA-001",
          coinId: "ETH",
          network: "Ethereum",
          address: "0xabc",
          balance: "300",
          threshold: "100",
          amountPerTopUp: "200",
          usdtBalance: "100",
          autoTopUpEnabled: "not_available",
          lastConsumedAt: null,
          lastTopUpAt: null,
          health: {
            healthState: "healthy",
            healthReason: "balance_above_threshold",
            healthPriority: 100,
            recommendedAction: "No immediate action.",
            evaluatedAt: "2026-05-07T00:00:00Z"
          },
          sourceAvailability: []
        }],
        pagination: { page: 1, pageSize: 10, totalPages: 0, totalCount: 0 },
        filterOptions: {
          networkOptions: ["Ethereum"],
          coinOptions: ["ETH"],
          healthStateOptions: ["healthy"],
          sourceStatusOptions: ["ok"],
          topUpStatusOptions: ["submitted", "processing", "succeeded", "failed", "fulfilled_recorded", "unknown"],
          taskTypeOptions: ["low_balance", "top_up_failed", "stale_top_up", "source_unavailable", "missing_account", "unknown_evidence"]
        }
      },
      sourceAvailability: [{
        sourceFamily: "gas_config",
        sourceStatus: "ok",
        lastCheckedAt: "2026-05-07T00:00:00Z",
        reason: "merchant_gas_address"
      }]
    });
    mockedFetchConfiguration.mockResolvedValue({
      items: [{
        gasConfigRef: "cfg-001",
        ecode: "M-001",
        merchantName: "Merchant Alpha",
        address: "0xabc",
        coinId: "ETH",
        network: "Ethereum",
        threshold: "100",
        amountPerTopUp: "200",
        autoTopUpEnabled: "not_available",
        sourceAvailability: []
      }],
      capabilities: { canUpdateConfiguration: true, canManualTopUp: false },
      sourceAvailability: []
    });
    mockedUpdateGasConfiguration.mockResolvedValue({
      configurationChange: {
        configurationChangeId: "gas-change-1",
        gasConfigRef: "cfg-001",
        state: "applied",
        previousThreshold: "100",
        previousAmountPerTopUp: "200",
        threshold: "120",
        amountPerTopUp: "240",
        operatorId: "admin-session",
        submittedAt: "2026-05-07T00:00:00Z",
        operationTraceRef: "gas-trace-1"
      },
      updatedConfiguration: {
        gasConfigRef: "cfg-001",
        threshold: "120",
        amountPerTopUp: "240"
      }
    });
    mockedFetchConsumption.mockResolvedValue({
      items: [{
        gasCostId: 1,
        ecode: "M-001",
        merchantName: "Merchant Alpha",
        projectId: 1001,
        accountId: "A-001",
        network: "Ethereum",
        coinId: "ETH",
        txId: "0xabc",
        fromAddress: "0xfrom",
        toAddress: "0xto",
        amount: "1",
        amountDisplay: "1",
        createTime: "2026-05-07T00:00:00Z",
        txLinkAvailable: true
      }],
      pagination: { page: 1, pageSize: 10, totalPages: 1, totalCount: 1 },
      sourceAvailability: []
    });
    mockedFetchTopUps.mockResolvedValue({
      items: [{
        topUpRef: "order:1",
        topUpType: "order",
        topUpOrderId: 1,
        topUpRecordId: null,
        ecode: "M-001",
        merchantName: "Merchant Alpha",
        coinId: "ETH",
        network: "Ethereum",
        address: "0xabc",
        txId: null,
        amount: "1",
        cost: null,
        status: "processing",
        isStale: true,
        createdAt: "2026-05-07T00:00:00Z",
        updatedAt: null,
        sourceFamily: "fulfill_order"
      }],
      pagination: { page: 1, pageSize: 10, totalPages: 1, totalCount: 1 },
      filterOptions: {
        networkOptions: ["ethereum-sepolia"],
        coinOptions: ["EVM"],
        healthStateOptions: ["healthy"],
        sourceStatusOptions: ["ok"],
        topUpStatusOptions: ["submitted", "processing", "succeeded", "failed", "fulfilled_recorded", "unknown"],
        taskTypeOptions: ["low_balance", "top_up_failed", "stale_top_up", "source_unavailable", "missing_account", "unknown_evidence"]
      },
      sourceAvailability: []
    });
  });

  it("loads gas operation data and supports filter updates", async () => {
    const api = await mountSubject();

    expect(mockedFetchConsumption).toHaveBeenCalledWith(expect.objectContaining({ page: 1, pageSize: 10, sortDirection: "desc" }));
    expect(mockedFetchTopUps).toHaveBeenCalledWith(expect.objectContaining({ page: 1, pageSize: 10, sortDirection: "desc" }));
    expect(mockedFetchOverview).toHaveBeenCalledWith(expect.objectContaining({ page: 1, pageSize: 10, sortField: "health_priority" }));
    expect(api.overviewRows.value).toHaveLength(1);
    expect(api.overviewRows.value[0].merchantName).toBe("Merchant Alpha");
    expect(api.consumptionRows.value).toHaveLength(1);
    expect(api.topUpRows.value).toHaveLength(1);
    expect(api.topUpRows.value[0].isStale).toBe(true);
    expect(api.filterOptions.value.networkOptions).toEqual(["Ethereum"]);
    expect(api.filterOptions.value.coinOptions).toEqual(["ETH"]);
    expect(api.sourceAvailability.value[0]).toMatchObject({ sourceFamily: "gas_config", sourceStatus: "ok" });
    expect(mockedFetchConfiguration).not.toHaveBeenCalled();
    expect(api.configurationRows.value).toHaveLength(0);

    await api.updateConsumptionFilters({ txId: "0xabc", page: 3 });
    expect(mockedFetchConsumption).toHaveBeenLastCalledWith(expect.objectContaining({ txId: "0xabc", page: 3 }));

    await api.updateOverviewFilters({ query: "Merchant Alpha", page: 2 });
    expect(mockedFetchOverview).toHaveBeenLastCalledWith(expect.objectContaining({ query: "Merchant Alpha", page: 2 }));

    await api.updateTopUpFilters({ status: "failed", page: 2 });
    expect(mockedFetchTopUps).toHaveBeenLastCalledWith(expect.objectContaining({ status: "failed", page: 2 }));

    await api.updateConfigurationFilters({ ecode: "M-001" });
    expect(mockedFetchConfiguration).toHaveBeenCalledWith(expect.objectContaining({ ecode: "M-001" }));
    expect(api.configurationRows.value).toHaveLength(1);

    await api.submitConfigurationUpdate({
      gasConfigRef: "cfg-001",
      threshold: "120",
      amountPerTopUp: "240",
      reason: "Operational review"
    });
    expect(mockedUpdateGasConfiguration).toHaveBeenCalledWith(expect.objectContaining({ reason: "Operational review" }));
    expect(api.lastConfigurationTraceRef.value).toBe("gas-trace-1");
  });
});
