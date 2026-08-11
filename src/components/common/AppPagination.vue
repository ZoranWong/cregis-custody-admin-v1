<template>
  <footer class="app-pagination">
    <div class="app-pagination__meta">{{ rangeLabel }}</div>
    <div class="app-pagination__controls">
      <label class="app-pagination__size">
        <span>Rows</span>
        <select class="form-select form-select-sm" :value="String(pageSize)" @change="emitPageSize">
          <option v-for="option in pageSizeOptions" :key="option" :value="String(option)">{{ option }}</option>
        </select>
      </label>
      <div class="app-pagination__nav">
        <button class="app-pagination__button" type="button" :disabled="page <= 1" @click="emit('page-change', 1)">«</button>
        <button class="app-pagination__button" type="button" :disabled="page <= 1" @click="emit('page-change', page - 1)">Prev</button>
        <button
          v-for="(item, idx) in pageButtons"
          :key="idx"
          class="app-pagination__button"
          :class="{ 'app-pagination__button--active': item === page, 'app-pagination__button--muted': false }"
          type="button"
          :disabled="typeof item === 'string'"
          :aria-current="item === page ? 'page' : undefined"
          @click="typeof item === 'number' && emit('page-change', item)"
        >
          {{ item }}
        </button>
        <button class="app-pagination__button" type="button" :disabled="page >= normalizedTotalPages" @click="emit('page-change', page + 1)">Next</button>
        <button class="app-pagination__button" type="button" :disabled="page >= normalizedTotalPages" @click="emit('page-change', normalizedTotalPages)">»</button>
      </div>
    </div>
  </footer>
</template>

<script setup lang="ts">
import { computed } from "vue";

const props = withDefaults(defineProps<{
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  itemLabel?: string;
  pageSizeOptions?: number[];
}>(), {
  itemLabel: "items",
  pageSizeOptions: () => [10, 20, 50]
});

const emit = defineEmits<{
  "page-change": [page: number];
  "page-size-change": [pageSize: number];
}>();

const normalizedTotalPages = computed(() => Math.max(1, props.totalPages || 1));

const pageButtons = computed(() => {
  const total = normalizedTotalPages.value;
  const current = Math.min(Math.max(1, props.page || 1), total);
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1) as (number | string)[];
  }
  const pages: (number | string)[] = [1];
  if (current > 3) pages.push("…");
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let i = start; i <= end; i++) pages.push(i);
  if (current < total - 2) pages.push("…");
  pages.push(total);
  return pages;
});

const rangeLabel = computed(() => {
  if (!props.total) {
    return `0 of 0 ${props.itemLabel}`;
  }
  const current = Math.min(Math.max(1, props.page || 1), normalizedTotalPages.value);
  const start = (current - 1) * props.pageSize + 1;
  const end = Math.min(current * props.pageSize, props.total);
  return `${start}-${end} of ${props.total} ${props.itemLabel}`;
});

function emitPageSize(event: Event): void {
  emit("page-size-change", Number((event.target as HTMLSelectElement).value));
}
</script>

<style scoped>
.app-pagination {
  align-items: center;
  background: var(--ink-50);
  border-top: 1px solid var(--ink-200);
  color: var(--ink-600);
  display: flex;
  font-size: 12px;
  justify-content: space-between;
  padding: 10px 16px;
}

.app-pagination__meta {
  white-space: nowrap;
}

.app-pagination__controls,
.app-pagination__size,
.app-pagination__nav {
  align-items: center;
  display: flex;
}

.app-pagination__controls {
  gap: 12px;
}

.app-pagination__size {
  gap: 6px;
}

.app-pagination__nav {
  gap: 4px;
}

.app-pagination__button {
  align-items: center;
  background: #fff;
  border: 1px solid var(--ink-200);
  border-radius: 6px;
  color: var(--ink-700);
  cursor: pointer;
  display: inline-flex;
  font-size: 12px;
  font-weight: 500;
  height: 28px;
  justify-content: center;
  min-width: 28px;
  padding: 0 6px;
  transition: background var(--transition-fast), border-color var(--transition-fast);
}

.app-pagination__button:hover:not(.app-pagination__button--active):not(:disabled) {
  background: var(--ink-50);
  border-color: var(--ink-400);
}

.app-pagination__button--active {
  background: var(--accent-600);
  border-color: var(--accent-600);
  color: #fff;
}

.app-pagination__button:disabled {
  cursor: default;
  opacity: 0.6;
  background: transparent;
  border-color: transparent;
}

.app-pagination__ellipsis {
  align-items: center;
  color: var(--ink-400);
  display: inline-flex;
  font-size: 12px;
  height: 28px;
  justify-content: center;
  width: 28px;
}

@media (max-width: 720px) {
  .app-pagination,
  .app-pagination__controls {
    align-items: flex-start;
    flex-direction: column;
  }
}
</style>
