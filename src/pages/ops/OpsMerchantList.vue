<template>
  <AdminShellLayout>
    <div class="workbench-page" data-testid="ops-merchant-list-page">
      <header class="page-header">
        <div class="page-header__main">
          <div class="page-header-row">
            <h1 class="page-title">Merchant List</h1>
            <span class="badge badge--accent">{{ pagination.totalCount }} merchants</span>
          </div>
          <p class="page-subtitle">Browse, filter, and search merchants. Click any row to view details or trigger notifications.</p>
        </div>
      </header>

      <OpsMerchantFilterPanel
        :filter-options="filterOptions"
        :filters="filters"
        @filters-change="updateFilters"
      />
      <OpsMerchantQueueTable
        :loading="loading"
        :pagination="pagination"
        :records="records"
        @open-detail="openDetail"
        @page-change="goToPage"
        @page-size-change="setPageSize"
      />
    </div>
  </AdminShellLayout>
</template>

<script setup lang="ts">
import OpsMerchantFilterPanel from "@/components/ops/OpsMerchantFilterPanel.vue";
import OpsMerchantQueueTable from "@/components/ops/OpsMerchantQueueTable.vue";
import { useOpsMerchantList } from "@/features/ops/useMerchantList";
import AdminShellLayout from "@/layouts/AdminShellLayout.vue";

const {
  loading,
  filters,
  records,
  pagination,
  filterOptions,
  updateFilters,
  openDetail,
  goToPage,
  setPageSize
} = useOpsMerchantList();
</script>

<style scoped>
.page-header-row {
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.badge {
  align-items: center;
  border-radius: 999px;
  display: inline-flex;
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
  padding: 5px 9px;
  white-space: nowrap;
}

.badge--accent {
  background: var(--accent-50);
  border: 1px solid var(--accent-100);
  color: var(--accent-700);
}
</style>
