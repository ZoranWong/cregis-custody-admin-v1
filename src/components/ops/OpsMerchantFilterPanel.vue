<template>
  <section class="ops-merchant-filter" aria-label="Merchant filters">
    <select :value="filters.status" aria-label="Status" @change="emitStatus">
      <option v-for="option in filterOptions.statusOptions" :key="option.code" :value="option.code">{{ statusOptionLabel(option) }}</option>
    </select>
    <select :value="filters.tier" aria-label="Tier" @change="emitTier">
      <option v-for="option in filterOptions.tierOptions" :key="option.code" :value="option.code">{{ tierOptionLabel(option) }}</option>
    </select>
    <select :value="filters.expiryRange" aria-label="Expiry range" @change="emitExpiryRange">
      <option v-for="option in filterOptions.expiryRangeOptions" :key="option.code" :value="option.code">{{ expiryRangeOptionLabel(option) }}</option>
    </select>
    <input :value="filters.search" type="text" placeholder="Search merchant name..." @change="emitSearch">
    <div class="sort-control">
      <span>Sort:</span>
      <select :value="filters.sort" aria-label="Sort" @change="emitSort">
        <option v-for="option in filterOptions.sortOptions" :key="option.code" :value="option.code">{{ sortOptionLabel(option) }}</option>
      </select>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { OpsMerchantQuery } from "@/api/operations";
import type { OpsMerchantFilterOptionsView, OpsMerchantOptionView } from "@/types/models";

defineProps<{
  filters: OpsMerchantQuery;
  filterOptions: OpsMerchantFilterOptionsView;
}>();

const emit = defineEmits<{
  "filters-change": [patch: Partial<OpsMerchantQuery>];
}>();

function emitSearch(event: Event): void {
  emit("filters-change", { search: (event.target as HTMLInputElement).value.trim() });
}

function emitStatus(event: Event): void {
  emit("filters-change", { status: (event.target as HTMLSelectElement).value });
}

function emitTier(event: Event): void {
  emit("filters-change", { tier: (event.target as HTMLSelectElement).value });
}

function emitExpiryRange(event: Event): void {
  emit("filters-change", { expiryRange: (event.target as HTMLSelectElement).value });
}

function emitSort(event: Event): void {
  emit("filters-change", { sort: (event.target as HTMLSelectElement).value });
}

function statusOptionLabel(option: OpsMerchantOptionView): string {
  const code = option.code.toLowerCase();
  if (code === "all") return "All Status";
  if (code === "normal") return "Active";
  if (code === "active") return "Active";
  if (code === "renewal_warning") return "Pending";
  if (code === "disabled") return "Inactive";
  if (code === "inactive") return "Inactive";
  if (code === "frozen") return "Frozen";
  if (code === "cancelled" || code === "canceled") return "Cancelled";
  if (code === "expired") return "Expired";
  return option.label;
}

function tierOptionLabel(option: OpsMerchantOptionView): string {
  const code = option.code.toLowerCase();
  if (code === "all") return "All Tiers";
  if (code === "strategic" || code === "gold") return "Gold";
  if (code === "growth" || code === "silver") return "Silver";
  if (code === "standard") return "Standard";
  return option.label;
}

function expiryRangeOptionLabel(option: OpsMerchantOptionView): string {
  const code = option.code.toLowerCase();
  if (code === "all") return "Expiry Range";
  if (code === "7d") return "Within 7 days";
  if (code === "30d") return "Within 30 days";
  if (code === "90d") return "Within 90 days";
  return option.label;
}

function sortOptionLabel(option: OpsMerchantOptionView): string {
  const code = option.code.toLowerCase();
  if (code === "expiry_asc") return "Expiry ↑";
  if (code === "name_asc") return "Name A-Z";
  if (code === "activity_desc") return "Recent submission";
  return option.label;
}
</script>

<style scoped>
.ops-merchant-filter {
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  padding: 14px 0;
}

.ops-merchant-filter select,
.ops-merchant-filter input[type="text"] {
  background: #fff;
  border: 1px solid var(--ink-200);
  border-radius: 7px;
  color: var(--ink-700);
  font: inherit;
  font-size: 13px;
  min-height: 38px;
  padding: 7px 12px;
}

.ops-merchant-filter input[type="text"] {
  flex: 1;
  min-width: 200px;
}

.ops-merchant-filter select:focus,
.ops-merchant-filter input:focus {
  border-color: var(--accent-600);
  box-shadow: 0 0 0 3px var(--accent-100);
  outline: none;
}

.sort-control {
  align-items: center;
  color: var(--ink-500);
  display: flex;
  font-size: 12px;
  gap: 4px;
  margin-left: auto;
}

.sort-control select {
  border-radius: 5px;
  font-size: 12px;
  min-height: 32px;
  padding: 5px 8px;
}

@media (max-width: 840px) {
  .ops-merchant-filter,
  .sort-control {
    align-items: stretch;
    flex-direction: column;
    margin-left: 0;
  }

  .ops-merchant-filter input[type="text"] {
    min-width: 0;
    width: 100%;
  }
}
</style>
