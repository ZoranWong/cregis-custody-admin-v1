<template>
  <main class="page login-page" :class="{ 'mfa-page': kind !== 'login' }">
    <section class="shell" :class="{ 'shell-single': kind !== 'login' }">
      <aside v-if="kind === 'login'" class="brand-panel">
        <div class="brand-inner">
          <div class="brand-mark">Cregis Custody</div>
          <div class="eyebrow">{{ eyebrow }}</div>
          <h1 class="brand-title">{{ title }}</h1>
          <p class="brand-copy">{{ copy }}</p>
          <div class="principle-stack">
            <article v-for="item in principles" :key="item.title" class="principle-card">
              <div class="principle-icon">
                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" :d="item.iconPath"></path>
                </svg>
              </div>
              <div class="principle-copy">
                <strong>{{ item.title }}</strong>
                <span>{{ item.copy }}</span>
              </div>
            </article>
          </div>
        </div>
        <div class="brand-footer">
          <div v-for="chip in chips" :key="chip" class="footer-chip">{{ chip }}</div>
        </div>
      </aside>

      <section class="auth-panel" :class="{ 'auth-panel-single': kind !== 'login' }">
        <div class="auth-shell" :class="{ 'auth-shell-single': kind !== 'login' }">
          <div class="auth-topbar">
            <div class="status-pill">{{ topbarStatus }}</div>
            <small>{{ topbarCopy }}</small>
          </div>
          <slot />
        </div>
      </section>
    </section>
  </main>
</template>

<script setup lang="ts">
defineProps<{
  kind: "login" | "mfa";
  eyebrow: string;
  title: string;
  copy: string;
  topbarStatus: string;
  topbarCopy: string;
  chips: string[];
  principles: Array<{ title: string; copy: string; iconPath: string }>;
}>();
</script>
