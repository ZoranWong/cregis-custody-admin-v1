import { apiRequest } from "@/api/request";

export interface CoinOnChainView {
  coinId: string;
  unit: string;
  coinIconUrl: string;
  prec: number;
  coinType: string;
  decimals: number;
  tokenFlag: number;
  coinIdOnChain: string;
  network: string;
  appendix: string;
  withdrawingFee: string;
}

export function fetchCoinList(): Promise<CoinOnChainView[]> {
  return apiRequest<CoinOnChainView[]>("/coin/list");
}
