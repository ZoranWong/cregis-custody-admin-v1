<template>
  <header class="topbar">
    <div class="topbar-brand">
      <img class="topbar-logo" src="/logo.svg" alt="Cregis" />
      <span class="topbar-name">Cregis Custody</span>
    </div>
    <div class="topbar-divider"></div>
    <span class="topbar-workspace">{{ workspaceLabel }}</span>
    <span class="topbar-spacer"></span>
    <div class="topbar-user-shell">
      <button class="topbar-user" data-testid="topbar-user-menu-toggle" type="button" @click="toggleUserMenu">
        <div class="topbar-avatar">{{ userInitials }}</div>
        <div class="topbar-user-info">
          <span class="topbar-user-name">{{ userName }}</span>
          <span class="topbar-user-role">{{ roleLabel }}</span>
        </div>
      </button>
      <div v-if="navigationStore.userMenuOpen" class="user-dropdown">
        <button class="user-dropdown-item" data-testid="user-menu-security" type="button" @click="openPersonalCenter">
          Personal Center
        </button>
        <button class="user-dropdown-item" data-testid="user-menu-signout" type="button" @click="logout">
          Sign out
        </button>
      </div>
    </div>
  </header>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useNavigationStore } from "@/stores/navigation";
import { useSessionStore } from "@/stores/session";
import { useAuthBootstrapStore } from "@/stores/authBootstrap";
import { clearPendingAuthDestination } from "@/api/auth";
import { resolveRoleLabel } from "@/utils/format";

const route = useRoute();
const router = useRouter();
const navigationStore = useNavigationStore();
const sessionStore = useSessionStore();
const authBootstrapStore = useAuthBootstrapStore();

const workspaceLabel = computed(() => {
  if (route.name === "personal-center") {
    return "Personal Center";
  }
  return "Custody Admin";
});

const userName = computed(() => {
  return sessionStore.session?.user.username || sessionStore.session?.user.email || "Admin User";
});

const roleLabel = computed(() => resolveRoleLabel(sessionStore.session?.user.roles));

const userInitials = computed(() => {
  const source = userName.value || "AD";
  const parts = source.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
});

function toggleUserMenu(): void {
  navigationStore.setUserMenuOpen(!navigationStore.userMenuOpen);
}

function openPersonalCenter(): void {
  navigationStore.setUserMenuOpen(false);
  void router.push({ name: "personal-center" });
}

function logout(): void {
  navigationStore.setUserMenuOpen(false);
  navigationStore.resetShellMetrics();
  sessionStore.clearSession();
  authBootstrapStore.clearStrongAuth();
  authBootstrapStore.clearPending();
  authBootstrapStore.clearPostAuthRoute();
  clearPendingAuthDestination();
  void router.push({ name: "login" });
}
</script>

<style scoped>
.topbar {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  height: var(--topbar-height);
  background: var(--ink-950);
  display: flex;
  align-items: center;
  padding: 0 16px;
  z-index: 100;
  gap: 12px;
}

.topbar-brand {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-right: 12px;
}

.topbar-logo {
  width: 24px;
  height: 24px;
  border-radius: 6px;
}

.topbar-name {
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.03em;
  color: #fff;
}

.topbar-divider {
  width: 1px;
  height: 20px;
  background: rgba(255, 255, 255, 0.12);
}

.topbar-workspace {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.55);
}

.topbar-spacer {
  flex: 1;
}

.topbar-user-shell {
  position: relative;
}

.topbar-user {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px 10px 4px 4px;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  background: transparent;
  transition: background 140ms ease;
}

.topbar-user:hover {
  background: rgba(255, 255, 255, 0.08);
}

.topbar-user::after {
  content: "\25BE";
  font-size: 10px;
  color: rgba(255, 255, 255, 0.4);
}

.topbar-user:hover::after {
  color: rgba(255, 255, 255, 0.7);
}

.topbar-avatar {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--accent-600);
  border: 1.5px solid rgba(255, 255, 255, 0.2);
  color: #fff;
  display: grid;
  place-items: center;
  font-size: 11px;
  font-weight: 700;
}

.topbar-user-info {
  display: flex;
  flex-direction: column;
  line-height: 1.2;
  text-align: left;
}

.topbar-user-name {
  font-size: 12px;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.9);
}

.topbar-user-role {
  font-size: 11px;
  color: rgba(255, 255, 255, 0.45);
}

.user-dropdown {
  position: absolute;
  top: calc(100% + 10px);
  right: 0;
  min-width: 200px;
  padding: 8px;
  border: 1px solid var(--ink-200);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.98);
  box-shadow: 0 12px 28px rgba(15, 23, 42, 0.12);
}

.user-dropdown-item {
  width: 100%;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--ink-700);
  font-size: 13px;
  font-weight: 500;
  text-align: left;
  padding: 10px 12px;
  cursor: pointer;
}

.user-dropdown-item:hover {
  background: var(--ink-50);
  color: var(--ink-950);
}
</style>
