<template>
  <AdminShellLayout>
    <div class="workbench-page" data-testid="ops-message-notification-page">
      <header class="page-header">
        <div class="page-header__main">
          <p class="page-eyebrow">Merchant Management</p>
          <h1 class="page-title">Message Notifications</h1>
        </div>
        <RouterLink class="btn btn-secondary" to="/merchants">Back to merchants</RouterLink>
      </header>

    <section class="table-wrap">
      <div v-if="loading" class="state-block">Loading notification history...</div>
      <div v-else-if="!records.length" class="state-block">No merchant notifications have been recorded.</div>
      <div v-else class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>Title</th>
              <th>Type</th>
              <th>Sent at</th>
              <th>Receivers</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="record in records" :key="record.id">
              <td><strong class="cell-title">{{ record.title }}</strong></td>
              <td><span class="type-tag">{{ label(record.type) }}</span></td>
              <td>{{ record.sentAt }}</td>
              <td>{{ record.receiverCount }}</td>
              <td><span class="status-tag status-tag--success">{{ record.status }}</span></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
    </div>
  </AdminShellLayout>
</template>

<script setup lang="ts">
import { RouterLink } from "vue-router";
import AdminShellLayout from "@/layouts/AdminShellLayout.vue";
import { useOpsMessageNotification } from "@/features/ops/useMessageNotification";

const { loading, records } = useOpsMessageNotification();

function label(value: string): string {
  return value.replaceAll("_", " ");
}
</script>

<style scoped></style>
