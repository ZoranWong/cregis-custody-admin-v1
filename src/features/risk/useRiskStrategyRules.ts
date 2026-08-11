import { computed, onMounted, reactive, ref } from "vue";
import {
  fetchRiskStrategyRuleDetail,
  fetchRiskStrategyRules,
  runRiskStrategyRuleTest,
  upsertRiskStrategyDraft
} from "@/api/risk";
import { useUiStore } from "@/stores/ui";
import type {
  RiskStrategyDraftUpsertRequest,
  RiskStrategyRuleDetailResponse,
  RiskStrategyRuleListItem,
  RiskStrategyRuleListRequest,
  RiskStrategyRuleListResponse,
  RiskStrategyRuleTestRequest
} from "@/features/risk/strategyTypes";

export function useRiskStrategyRules(initial: RiskStrategyRuleListRequest = {}) {
  const uiStore = useUiStore();
  const loading = ref(false);
  const saving = ref(false);
  const testing = ref(false);
  const errorMessage = ref("");
  const list = ref<RiskStrategyRuleListResponse | null>(null);
  const detail = ref<RiskStrategyRuleDetailResponse | null>(null);
  const filters = reactive<RiskStrategyRuleListRequest>({ page: 1, pageSize: 20, ...initial });

  const rules = computed<RiskStrategyRuleListItem[]>(() => list.value?.items ?? []);
  const selectedRule = computed(() => detail.value?.rule ?? rules.value[0] ?? null);
  const pagination = computed(() => list.value?.pagination ?? { page: 1, pageSize: 20, totalPages: 0, totalCount: 0 });

  async function load(): Promise<void> {
    loading.value = true;
    errorMessage.value = "";
    try {
      list.value = await fetchRiskStrategyRules(filters);
      if (!detail.value && rules.value[0]) {
        await openRule(rules.value[0].ruleId);
      }
    } catch (caught) {
      errorMessage.value = caught instanceof Error ? caught.message : "Risk strategy rules unavailable.";
      uiStore.showToast("error", "Unable to load strategy rules", errorMessage.value);
    } finally {
      loading.value = false;
    }
  }

  async function openRule(ruleId: string): Promise<void> {
    detail.value = await fetchRiskStrategyRuleDetail(ruleId);
  }

  async function saveDraft(request: RiskStrategyDraftUpsertRequest): Promise<void> {
    if (!detail.value) {
      return;
    }
    saving.value = true;
    try {
      await upsertRiskStrategyDraft(detail.value.rule.ruleId, request);
      await openRule(detail.value.rule.ruleId);
      await load();
      uiStore.showToast("success", "Draft saved", "Rule draft version has been updated.");
    } finally {
      saving.value = false;
    }
  }

  async function runTest(request: RiskStrategyRuleTestRequest): Promise<void> {
    if (!detail.value) {
      return;
    }
    testing.value = true;
    try {
      await runRiskStrategyRuleTest(detail.value.rule.ruleId, detail.value.currentVersion.versionId, request);
      await openRule(detail.value.rule.ruleId);
      await load();
      uiStore.showToast("success", "Rule test passed", "Submit-review entry is now available for this version.");
    } finally {
      testing.value = false;
    }
  }

  function updateFilter(next: Partial<RiskStrategyRuleListRequest>): void {
    Object.assign(filters, next, { page: next.page ?? 1 });
    void load();
  }

  onMounted(() => {
    void load();
  });

  return {
    filters,
    loading,
    saving,
    testing,
    errorMessage,
    list,
    detail,
    rules,
    selectedRule,
    pagination,
    load,
    openRule,
    saveDraft,
    runTest,
    updateFilter
  };
}
