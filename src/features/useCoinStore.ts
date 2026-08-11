import { ref, onMounted } from "vue";
import { fetchCoinList, type CoinOnChainView } from "@/api/coin";

const coins = ref<CoinOnChainView[]>([]);
const loaded = ref(false);
const loading = ref(false);

export function useCoins() {
  async function ensureLoaded(): Promise<void> {
    if (loaded.value || loading.value) return;
    loading.value = true;
    try {
      coins.value = await fetchCoinList();
      loaded.value = true;
    } catch {
      // Coin list is non-critical; pages handle missing decimals gracefully.
    } finally {
      loading.value = false;
    }
  }

  function getCoin(coinId: string, network: string): CoinOnChainView | undefined {
    return coins.value.find((c) => c.coinId === coinId && c.network === network);
  }

  function getCoinDecimals(coinId: string, network: string): number {
    return getCoin(coinId, network)?.decimals ?? 0;
  }

  function getCoinUnit(coinId: string, network: string): string {
    return getCoin(coinId, network)?.unit ?? coinId;
  }

  onMounted(() => {
    void ensureLoaded();
  });

  return { coins, ensureLoaded, getCoin, getCoinDecimals, getCoinUnit };
}
