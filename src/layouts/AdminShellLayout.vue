<template>
  <div class="shell-frame">
    <HeaderBar />
    <SidebarNav />
    <main class="main">
      <div class="content-bounds">
        <slot />
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import { onMounted } from "vue";
import SidebarNav from "@/components/shell/SidebarNav.vue";
import HeaderBar from "@/components/shell/HeaderBar.vue";
import { useNavigationStore } from "@/stores/navigation";

const navigationStore = useNavigationStore();

onMounted(() => {
  void navigationStore.ensureShellMetrics();
});
</script>

<style scoped>
.shell-frame {
  min-height: 100vh;
  background: var(--ink-100);
}

.main {
  margin-left: var(--sidebar-width);
  margin-top: var(--topbar-height);
  min-height: calc(100vh - var(--topbar-height));
  padding: 32px 50px 48px;
}

.content-bounds {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0;
}

@media (max-width: 960px) {
  .main {
    margin-left: 0;
    padding: 88px 16px 20px;
  }
}
</style>
