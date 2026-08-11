<template>
  <section>
    <div class="batch-bar" :class="{ visible: selectedCount > 0 }" aria-live="polite">
      <span>{{ selectedCount }} selected</span>
      <div class="batch-actions">
        <button class="btn-batch primary" type="button" :disabled="selectedCount === 0">Send Notice</button>
        <button class="btn-batch secondary" type="button" :disabled="selectedCount === 0" @click="clearSelection">Deselect</button>
      </div>
    </div>

    <div class="table-wrap">
      <div v-if="loading" class="state-block">Loading merchants...</div>
      <div v-else-if="!records.length" class="state-block">No merchants match the current filters.</div>
      <div v-else class="table-scroll">
        <table class="merchant-table">
          <thead>
            <tr>
              <th>
                <input
                  ref="selectAllCheckbox"
                  type="checkbox"
                  aria-label="Select all merchants"
                  :checked="allSelected"
                  @change="toggleAll"
                  @click.stop
                >
              </th>
              <th>Name</th>
              <th>Type</th>
              <th>Status</th>
              <th>Tier</th>
              <th>Activity</th>
              <th>Expiry</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="item in records"
              :key="item.merchantId"
              tabindex="0"
              @click="openDetail(item.merchantId)"
              @keydown.enter.prevent="openDetail(item.merchantId)"
            >
              <td>
                <input
                  type="checkbox"
                  :aria-label="`Select ${item.name}`"
                  :checked="selectedIds.has(item.merchantId)"
                  @change="toggleItem(item.merchantId)"
                  @click.stop
                >
              </td>
              <td><strong>{{ item.name }}</strong></td>
              <td>{{ item.type }}</td>
              <td><span class="status-dot" :class="statusTone(item.status)">{{ statusLabel(item) }}</span></td>
              <td><span class="tier-badge" :class="tierTone(item.tier)">{{ tierLabel(item.tier) }}</span></td>
              <td>{{ item.activityLevel || "-" }}</td>
              <td>{{ item.expiryDate || "-" }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <AppPagination
        :page="pagination.page"
        :page-size="pagination.pageSize"
        :total="pagination.totalCount"
        :total-pages="pagination.totalPages"
        item-label="merchants"
        :page-size-options="[10, 20, 50]"
        @page-change="emit('page-change', $event)"
        @page-size-change="emit('page-size-change', $event)"
      />
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import AppPagination from "@/components/common/AppPagination.vue";
import type { OpsMerchantListItemView, OpsMerchantPaginationView } from "@/types/models";

const props = defineProps<{
  loading: boolean;
  pagination: OpsMerchantPaginationView;
  records: OpsMerchantListItemView[];
}>();

const emit = defineEmits<{
  "open-detail": [merchantId: string];
  "page-change": [page: number];
  "page-size-change": [pageSize: number];
}>();

const selectedIds = ref(new Set<string>());
const selectAllCheckbox = ref<HTMLInputElement | null>(null);

const allSelected = computed(() => props.records.length > 0 && props.records.every((item) => selectedIds.value.has(item.merchantId)));
const partiallySelected = computed(() => selectedIds.value.size > 0 && !allSelected.value);
const selectedCount = computed(() => selectedIds.value.size);

watch(
  () => props.records.map((item) => item.merchantId),
  (ids) => {
    selectedIds.value = new Set([...selectedIds.value].filter((id) => ids.includes(id)));
  }
);

watch(partiallySelected, (value) => {
  if (selectAllCheckbox.value) {
    selectAllCheckbox.value.indeterminate = value;
  }
}, { immediate: true });

function openDetail(merchantId: string): void {
  emit("open-detail", merchantId);
}

function toggleAll(event: Event): void {
  const checked = (event.target as HTMLInputElement).checked;
  selectedIds.value = checked ? new Set(props.records.map((item) => item.merchantId)) : new Set();
}

function toggleItem(merchantId: string): void {
  const next = new Set(selectedIds.value);
  if (next.has(merchantId)) {
    next.delete(merchantId);
  } else {
    next.add(merchantId);
  }
  selectedIds.value = next;
}

function clearSelection(): void {
  selectedIds.value = new Set();
}

function statusTone(status: string): string {
  const normalized = normalizeCode(status);
  if (normalized === "normal" || normalized === "active") return "active";
  if (normalized === "expired" || normalized === "disabled" || normalized === "inactive" || normalized === "cancelled" || normalized === "canceled") return "inactive";
  return "pending";
}

function statusLabel(item: OpsMerchantListItemView): string {
  const normalized = normalizeCode(item.status);
  if (normalized === "normal" || normalized === "active") return "Active";
  if (normalized === "renewal_warning") return "Pending";
  if (normalized === "disabled" || normalized === "inactive") return "Inactive";
  if (normalized === "frozen") return "Frozen";
  if (normalized === "cancelled" || normalized === "canceled") return "Cancelled";
  if (normalized === "expired") return "Expired";
  return item.statusLabel;
}

function tierTone(tier: string): string {
  const normalized = tierLabel(tier).toLowerCase();
  if (normalized.includes("gold")) return "gold";
  if (normalized.includes("silver")) return "silver";
  return "";
}

function tierLabel(tier: string): string {
  const normalized = normalizeCode(tier);
  if (normalized === "strategic") return "Gold";
  if (normalized === "growth") return "Silver";
  return tier || "-";
}

function normalizeCode(value: string): string {
  return (value || "").trim().toLowerCase();
}
</script>

<style scoped>
.batch-bar {
  align-items: center;
  background: var(--accent-50);
  border: 1px solid var(--accent-100);
  border-radius: 8px;
  color: var(--accent-700);
  display: none;
  font-size: 12px;
  font-weight: 500;
  gap: 12px;
  margin-bottom: 12px;
  padding: 10px 16px;
}

.batch-bar.visible {
  display: flex;
}

.batch-actions {
  display: flex;
  gap: 6px;
  margin-left: auto;
}

.btn-batch {
  border: 0;
  border-radius: 6px;
  cursor: pointer;
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  padding: 5px 14px;
}

.btn-batch:disabled {
  cursor: not-allowed;
  opacity: 0.48;
}

.btn-batch.primary {
  background: var(--accent-600);
  color: #fff;
}

.btn-batch.secondary {
  background: #fff;
  border: 1px solid var(--ink-200);
  color: var(--ink-700);
}

.table-wrap {
  background: var(--surface-0);
  border: 1px solid var(--ink-200);
  border-radius: 12px;
  overflow: hidden;
}

.table-scroll {
  overflow-x: auto;
}

.merchant-table {
  border-collapse: collapse;
  min-width: 760px;
  width: 100%;
}

.merchant-table th,
.merchant-table td {
  border-bottom: 1px solid var(--ink-50);
  font-size: 13px;
  padding: 12px 14px;
  text-align: left;
  vertical-align: middle;
  white-space: nowrap;
}

.merchant-table th {
  background: var(--ink-50);
  border-bottom-color: var(--ink-200);
  color: var(--ink-500);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.merchant-table th:first-child {
  width: 40px;
}

.merchant-table tbody tr {
  cursor: pointer;
  transition: background var(--transition-fast);
}

.merchant-table tbody tr:hover {
  background: var(--ink-50);
}

.status-dot {
  align-items: center;
  display: inline-flex;
  gap: 6px;
}

.status-dot::before {
  border-radius: 50%;
  content: "";
  display: inline-block;
  height: 7px;
  width: 7px;
}

.status-dot.active::before {
  background: var(--success-500);
}

.status-dot.pending::before {
  background: var(--warning-500);
}

.status-dot.inactive::before {
  background: var(--ink-400);
}

.tier-badge {
  background: var(--ink-50);
  border: 1px solid var(--ink-200);
  border-radius: 999px;
  color: var(--ink-700);
  display: inline-flex;
  font-size: 12px;
  font-weight: 600;
  padding: 2px 8px;
}

.tier-badge.gold {
  background: var(--warning-50);
  border-color: rgba(245, 158, 11, 0.35);
  color: var(--warning-700);
}

.tier-badge.silver {
  background: var(--accent-50);
  border-color: var(--accent-100);
  color: var(--accent-700);
}

@media (max-width: 820px) {
  .batch-bar,
  .batch-actions {
    align-items: flex-start;
    flex-direction: column;
  }

  .batch-actions {
    margin-left: 0;
  }
}
</style>
