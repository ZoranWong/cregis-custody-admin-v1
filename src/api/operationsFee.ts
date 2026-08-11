import { apiRequest } from "@/api/request";
import type {
    FeeOverviewView,
    FeeRankingResponseView,
    FeeMerchantDailyResponseView,
    NativeCoinConsumptionView,
    PlatformGasConfigView,
    MerchantGasConfigView,
    GasCostResponseView,
    GasTopupRecordResponseView,
    TopUpOverviewView,
    MerchantBillingRecordResponseView
} from '@/features/ops/fee/types'

export interface FeeOverviewQuery {
  startDate?: string;
  endDate?: string;
  ecode?: string;
  network?: string;
}

export interface FeeRankingQuery {
  startDate?: string;
  endDate?: string;
  pageNum?: number;
  pageSize?: number;
  network?: string;
}

export interface FeeMerchantDailyQuery {
  startDate?: string;
  endDate?: string;
  ecode: string;
  pageNum?: number;
  pageSize?: number;
  network?: string;
}

export interface FeeNativeCoinQuery {
  startDate?: string;
  endDate?: string;
  ecode: string;
  network?: string;
}

export interface MerchantGasConfigQuery {
  ecode: string;
  network?: string;
}

export interface GasTopupRecordQuery {
  ecode?: string;
  pageNum?: number;
  pageSize?: number;
}

export interface GasCostListQuery {
  pageNum?: number;
  pageSize?: number;
  projectId?: number;
  accountId?: number;
  startTime?: string;
  endTime?: string;
  network?: string;
  ecode?: string;
  sort?: number;
}

function toQueryString<T extends object>(values: T): string {
  const params = new URLSearchParams();
  Object.entries(values as Record<string, unknown>).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      params.set(key, String(value));
    }
  });
  const query = params.toString();
  return query ? `?${query}` : "";
}

export function fetchFeeOverview(query: FeeOverviewQuery = {}): Promise<FeeOverviewView> {
  return apiRequest<FeeOverviewView>(`/feeCenter/feeMonitorMerchantDailyStat/overview${toQueryString(query)}`);
}

export function fetchFeeRanking(query: FeeRankingQuery = {}): Promise<FeeRankingResponseView> {
  return apiRequest<FeeRankingResponseView>(`/feeCenter/feeMonitorMerchantDailyStat/ranking${toQueryString(query)}`);
}

export function fetchMerchantFeeDaily(query: FeeMerchantDailyQuery): Promise<FeeMerchantDailyResponseView> {
  return apiRequest<FeeMerchantDailyResponseView>(`/feeCenter/feeMonitorMerchantDailyStat/merchantFeeDailyPage${toQueryString(query)}`);
}

export function fetchNativeCoinConsumption(query: FeeNativeCoinQuery): Promise<NativeCoinConsumptionView[]> {
  return apiRequest<NativeCoinConsumptionView[]>(`/feeCenter/feeMonitorMerchantDailyStat/nativeCoinConsumption${toQueryString(query)}`);
}

export function fetchPlatformGasConfigList(): Promise<PlatformGasConfigView[]> {
  return apiRequest<PlatformGasConfigView[]>("/feeCenter/platformGasConfig/list");
}

export function updatePlatformGasConfig(payload: PlatformGasConfigView): Promise<void> {
  return apiRequest<void>("/feeCenter/platformGasConfig/update", {
    method: "POST",
    body: payload
  });
}

export function addPlatformGasConfig(payload: PlatformGasConfigView): Promise<void> {
  return apiRequest<void>("/feeCenter/platformGasConfig/add", {
    method: "POST",
    body: payload
  });
}

// ==================== Merchant Gas Config APIs ====================

export function fetchMerchantGasConfigList(query: MerchantGasConfigQuery): Promise<MerchantGasConfigView[]> {
  return apiRequest<MerchantGasConfigView[]>(`/feeCenter/merchant/gas/config/list${toQueryString(query)}`);
}

export function updateMerchantGasConfig(payload: MerchantGasConfigView): Promise<void> {
  return apiRequest<void>("/feeCenter/merchant/gas/config/update", {
    method: "POST",
    body: payload
  });
}

export function addMerchantGasConfig(payload: MerchantGasConfigView): Promise<void> {
  return apiRequest<void>("/feeCenter/merchant/gas/config/add", {
    method: "POST",
    body: payload
  });
}

// ==================== Gas Cost & Topup Record APIs ====================

export function fetchGasCostList(query: GasCostListQuery = {}): Promise<GasCostResponseView> {
  return apiRequest<GasCostResponseView>(`/gas/cost/list${toQueryString(query)}`);
}

export function fetchGasTopupRecords(query: GasTopupRecordQuery = {}): Promise<GasTopupRecordResponseView> {
  return apiRequest<GasTopupRecordResponseView>("/merchantGas/record/page", {
    method: "POST",
    body: {
      pageNum: query.pageNum ?? 1,
      pageSize: query.pageSize ?? 10,
      queryList: query.ecode ? [{ key: "ecode", value: query.ecode }] : []
    }
  });
}

// ==================== Top-up (USDT Record) APIs ====================

export interface USDTRecordQuery {
  startDate: string;
  endDate: string;
  ecode: string;
  coinId?: string;
  pageNum?: number;
  pageSize?: number;
}

export interface TopUpOverviewQuery {
  startDate: string;
  endDate: string;
  ecode: string;
  coinId?: string;
}

export function fetchUSDTRecord(query: USDTRecordQuery): Promise<MerchantBillingRecordResponseView> {
  return apiRequest<MerchantBillingRecordResponseView>(`/feeCenter/feeMonitorMerchantDailyStat/getUSDTRecord${toQueryString(query)}`);
}

export function fetchTopUpOverview(query: TopUpOverviewQuery): Promise<TopUpOverviewView> {
  return apiRequest<TopUpOverviewView>(`/feeCenter/feeMonitorMerchantDailyStat/topUp/overview${toQueryString(query)}`);
}
