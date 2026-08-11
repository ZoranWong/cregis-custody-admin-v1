<template>
  <AdminShellLayout>
    <div class="workbench-page ops-home" data-testid="ops-home-page">
      <header class="page-header">
        <div class="page-header__main">
          <p class="page-eyebrow">Operations Home</p>
          <h1 class="page-title">Merchant Lifecycle</h1>
        </div>
        <button class="btn btn-secondary" type="button" @click="load(true)">Refresh</button>
      </header>

      <section v-if="!allCardsZero" class="summary-strip" aria-label="Merchant lifecycle summary">
        <button class="summary-card summary-card--accent" type="button" @click="goTo('/onboarding')">
          <span class="summary-card__label">Onboarding pending</span>
          <strong class="summary-card__value">{{ summaryCards.onboardingCount }}</strong>
        </button>
        <button class="summary-card summary-card--warning" type="button" @click="goTo('/onboarding?stage=supplement_requested')">
          <span class="summary-card__label">Supplement follow-up</span>
          <strong class="summary-card__value">{{ summaryCards.supplementPendingCount }}</strong>
        </button>
        <button class="summary-card summary-card--danger" type="button" @click="goTo('/onboarding?blockingOnly=true')">
          <span class="summary-card__label">SLA warnings</span>
          <strong class="summary-card__value">{{ summaryCards.slaWarningCount }}</strong>
        </button>
        <button class="summary-card summary-card--success" type="button" @click="goTo('/merchants?status=INACTIVE')">
          <span class="summary-card__label">Inactive merchants</span>
          <strong class="summary-card__value">{{ summaryCards.expiryCount }}</strong>
        </button>
      </section>

      <section class="workbench-panel">
        <div class="panel-header">
          <div>
            <h2>Priority todos</h2>
            <p>{{ todoTotal }} merchant lifecycle items</p>
          </div>
        </div>

        <div v-if="loading" class="state-block">Loading merchant lifecycle summary...</div>
        <div v-else-if="!todoItems.length" class="state-block empty-state">
          <strong>Current merchant lifecycle queue is clear.</strong>
          <div class="quick-actions-grid">
            <button v-for="module in quickActions" :key="module.moduleId" class="btn btn-ghost" type="button" @click="goTo(module.target)">
              {{ module.label }}
            </button>
          </div>
        </div>
        <div v-else class="todo-list">
          <article v-for="item in todoItems" :key="`${item.sourceModule}-${item.title}`" class="todo-item">
            <span class="priority-tag" :class="`priority-tag--${item.priority.toLowerCase()}`">{{ item.priority }}</span>
            <div>
              <h3 class="todo-title">{{ item.title }}</h3>
              <p class="todo-context">{{ item.context }}</p>
            </div>
            <div class="todo-actions">
              <button class="btn btn-secondary btn-sm" type="button" @click="goTo(item.viewAction)">View</button>
              <button class="btn btn-primary btn-sm" type="button" @click="goTo(item.processAction)">Process</button>
            </div>
          </article>
        </div>
      </section>

      <section class="data-source-strip" aria-label="Data source status">
        <span v-for="source in dataSourceStatus" :key="source.name" class="data-source-chip" :class="source.state">
          {{ source.label }} · {{ sourceStateLabel(source.state) }}
        </span>
      </section>
    </div>
  </AdminShellLayout>
</template>

<script setup lang="ts">
import AdminShellLayout from "@/layouts/AdminShellLayout.vue";
import { useOpsHome } from "@/features/ops/useOpsHome";

const {
  loading,
  summaryCards,
  todoItems,
  todoTotal,
  quickActions,
  dataSourceStatus,
  allCardsZero,
  load,
  goTo,
  sourceStateLabel
} = useOpsHome();
</script>

<style scoped></style>
