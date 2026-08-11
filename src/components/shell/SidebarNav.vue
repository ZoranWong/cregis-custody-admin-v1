<template>
  <aside class="sidebar">
    <div
      v-for="section in sections"
      :key="section.id"
      class="nav-section"
    >
      <button
        class="nav-section-title"
        :class="{ expanded: isSectionExpanded(section.id) }"
        type="button"
        @click="toggleSection(section.id)"
      >
        {{ section.label }}
      </button>
      <div class="nav-section-items" :class="{ expanded: isSectionExpanded(section.id) }">
        <RouterLink
          v-for="item in section.items"
          :key="item.id"
          class="nav-item"
          :class="{ active: isItemActive(item.id) }"
          :to="item.to"
        >
          <svg class="nav-svg" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" :d="item.icon"></path>
          </svg>
          <span>{{ item.label }}</span>
          <span v-if="item.badge && item.badge > 0" class="nav-badge">{{ item.badge }}</span>
        </RouterLink>
      </div>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { RouterLink, useRoute } from "vue-router";
import { useNavigationStore } from "@/stores/navigation";
import { useAuthBootstrapStore } from "@/stores/authBootstrap";

const SHELL_STATE_STORAGE_KEY = "cregis-shell-state";

interface NavItem {
  id: string;
  label: string;
  to: string;
  icon: string;
  badge?: number;
}

interface NavSection {
  id: string;
  label: string;
  items: NavItem[];
}

const OPERATIONS_ICON = "M3 9h18v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9Z M3 3h18v4H3z M9 14h6 M9 18h2";
const STORE_ICON = "M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z M9 22V12h6v10";
const TICKET_ICON = "M4 5a2 2 0 0 1 2-2h9l5 5v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5Z M14 3v6h6 M8 13h8 M8 17h5";
const GAS_ICON = "M13 2 4 14h7l-1 8 10-13h-7l1-7Z";
const MAIL_ICON = "M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z M22 6l-10 7L2 6";
const WORKFLOW_ICON = "M6 3v6 M6 9h12 M18 9V3 M6 21v-6 M6 15h12 M18 15v6";
const SEARCH_ICON = "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6 M9 15a3 3 0 1 0 6 0 3 3 0 0 0-6 0Z M14.5 17.5 16 19";
const RISK_ICON = "M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z M12 9v4 M12 17h.01";
const STRATEGY_ICON = "M4 19V5 M4 19h16 M8 15l3-3 3 2 5-7 M8 8h.01 M12 8h.01";
const COMPLIANCE_ICON = "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z M9 12l2 2 4-4";
const SYSTEM_ICON = "M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72c0 .63-.33 1.22-.87 1.54l-.1.06a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74c0-.63.33-1.22.87-1.54l.1-.06a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2Z M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z";
const EMPLOYEE_ICON = "M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z M23 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75";
const MONITOR_ICON = "M3 12h4l2-7 4 14 2-7h6 M4 19h16 M4 5h16";

const route = useRoute();
const navigationStore = useNavigationStore();
const authBootstrapStore = useAuthBootstrapStore();
const expandedSectionIds = ref<string[]>(loadExpandedSectionIds());

const authorizedEntryIds = computed(() => authBootstrapStore.postAuthRoute?.authorizedEntryIds ?? []);

const allSections = computed<NavSection[]>(() => [
  {
    id: "operations",
    label: "Operations",
    items: [
      {
        id: "overview",
        label: "Overview",
        to: "/home",
        icon: OPERATIONS_ICON,
      },
      {
        id: "merchant-list",
        label: "Merchant List",
        to: "/merchants",
        icon: STORE_ICON,
        badge: navigationStore.onboardingBadge,
      },
      {
        id: "ops-onboarding",
        label: "Merchant Onboarding",
        to: "/onboarding",
        icon: STORE_ICON,
        badge: navigationStore.onboardingBadge,
      },
      {
        id: "ticket-queue",
        label: "Ticket Queue",
        to: "/tickets",
        icon: TICKET_ICON,
        badge: navigationStore.taskBadge,
      },
      {
        id: "gas-operations",
        label: "Gas Operations",
        to: "/gas-operations",
        icon: GAS_ICON,
      },
      {
        id: "fee-monitor",
        label: "Fee Monitor",
        to: "/fee-monitor",
        icon: GAS_ICON,
      },
      {
        id: "message-notification",
        label: "Message Notifications",
        to: "/merchant-notifications",
        icon: MAIL_ICON,
      },
      {
        id: "business-analytics",
        label: "Business Analytics",
        to: "/business-analytics",
        icon: STRATEGY_ICON,
      },
      {
        id: "service-quality",
        label: "Service Quality",
        to: "/service-quality",
        icon: TICKET_ICON,
      },
    ],
  },
  {
    id: "risk",
    label: "Risk",
    items: [
      {
        id: "risk-overview",
        label: "Risk Queue",
        to: "/risk",
        icon: RISK_ICON,
      },
      {
        id: "risk-outbox",
        label: "Outbox",
        to: "/risk/outbox",
        icon: TICKET_ICON,
      },
      {
        id: "risk-strategy-rules",
        label: "Rule Governance",
        to: "/risk/strategy/rules",
        icon: STRATEGY_ICON,
      },
      {
        id: "risk-strategy-effectiveness",
        label: "Effectiveness Analysis",
        to: "/risk/strategy/effectiveness",
        icon: STRATEGY_ICON,
      },
      {
        id: "risk-strategy-appetite",
        label: "Risk Profile & Appetite",
        to: "/risk/strategy/appetite",
        icon: STRATEGY_ICON,
      },
    ],
  },
  {
    id: "compliance",
    label: "Compliance",
    items: [
      {
        id: "compliance-queue",
        label: "Compliance Queue",
        to: "/compliance",
        icon: COMPLIANCE_ICON,
      },
      {
        id: "compliance-outbox",
        label: "Outbox",
        to: "/compliance/outbox",
        icon: MAIL_ICON,
      },
      {
        id: "travel-rule-workbench",
        label: "Travel Rule Workbench",
        to: "/compliance/travel-rule/workbench",
        icon: WORKFLOW_ICON,
      },
      {
        id: "travel-rule-exchange-status",
        label: "Exchange & Evidence",
        to: "/compliance/travel-rule/exchange-status",
        icon: SEARCH_ICON,
      },
      {
        id: "travel-rule-configuration",
        label: "Travel Rule Configuration",
        to: "/compliance/travel-rule/configuration",
        icon: SYSTEM_ICON,
      },
    ],
  },
  {
    id: "audit",
    label: "Audit",
    items: [
      {
        id: "audit-trail-query",
        label: "Audit Trail Query",
        to: "/audit/trail-query",
        icon: TICKET_ICON,
      },
      {
        id: "audit-supervision-dashboard",
        label: "Supervision Dashboard",
        to: "/audit/supervision-dashboard",
        icon: OPERATIONS_ICON,
      },
      {
        id: "audit-log-export",
        label: "Export",
        to: "/audit/export",
        icon: STRATEGY_ICON,
      },
      {
        id: "audit-plan-management",
        label: "Audit Plan",
        to: "/audit/plan-management",
        icon: TICKET_ICON,
      },
      {
        id: "audit-finding-remediation",
        label: "Audit Finding",
        to: "/audit/finding-remediation",
        icon: RISK_ICON,
      },
      {
        id: "audit-regulatory-report",
        label: "Regulatory Report",
        to: "/audit/regulatory-report",
        icon: STRATEGY_ICON,
      },
    ],
  },
  {
    id: "system",
    label: "System Admin",
    items: [
      {
        id: "employee-management",
        label: "Employee Management",
        to: "/system/employees",
        icon: EMPLOYEE_ICON,
      },
      {
        id: "system-monitor",
        label: "System Monitor",
        to: "/system/monitor",
        icon: MONITOR_ICON,
      },
    ],
  },
]);

const sections = computed<NavSection[]>(() => {
  const authorized = new Set(authorizedEntryIds.value);
  return allSections.value.filter((section) => authorized.has(section.id === "system" ? "system_administration" : section.id));
});

watch(
  () => route.name,
  () => {
    if (route.name === "employee-management" || isSystemMonitorRoute(route.name)) {
      openSection("system");
      return;
    }
    if (route.name === "risk-queue"
      || route.name === "risk-case-detail"
      || route.name === "risk-outbox"
      || isRiskStrategyRoute(route.name)) {
      openSection("risk");
      return;
    }
    if (route.name === "compliance-queue"
      || route.name === "compliance-case-detail"
      || route.name === "compliance-outbox"
      || isTravelRuleRoute(route.name)) {
      openSection("compliance");
      return;
    }
    if (route.name === "merchant-list"
      || route.name === "merchant-detail"
      || route.name === "kyb-workbench"
      || route.name === "kyb-case-detail"
      || route.name === "ticket-queue"
      || route.name === "ticket-detail"
      || route.name === "gas-operations"
      || route.name === "gas-consumption-ledger"
      || route.name === "gas-auto-top-up-records"
      || route.name === "gas-configuration-guardrails"
      || route.name === "gas-account-detail"
      || route.name === "fee-monitor"
      || route.name === "merchant-fee-monitor"
      || route.name === "ops-onboarding-list"
      || route.name === "ops-onboarding-detail"
      || route.name === "business-analytics"
      || route.name === "service-quality"
      || route.name === "merchant-notifications") {
      openSection("operations");
    }
    if (isAuditRoute(route.name)) {
      openSection("audit");
    }
  },
  { immediate: true },
);

watch(
  expandedSectionIds,
  (ids) => {
    writeExpandedSectionIds(ids);
  },
  { deep: true },
);

function toggleSection(id: string): void {
  if (expandedSectionIds.value.includes(id)) {
    expandedSectionIds.value = expandedSectionIds.value.filter((sectionId) => sectionId !== id);
    return;
  }
  expandedSectionIds.value = [...expandedSectionIds.value, id];
}

function loadExpandedSectionIds(): string[] {
  try {
    const raw = localStorage.getItem(SHELL_STATE_STORAGE_KEY);
    const saved = raw ? JSON.parse(raw) as { expandedModules?: Record<string, boolean>; expandedSectionIds?: string[] } : null;
    if (Array.isArray(saved?.expandedSectionIds)) {
      return saved.expandedSectionIds.filter((id): id is string => typeof id === "string");
    }
    if (saved?.expandedModules && typeof saved.expandedModules === "object") {
      const ids = Object.entries(saved.expandedModules)
        .filter(([, expanded]) => expanded !== false)
        .map(([id]) => id);
      return ids.length ? ids : ["operations"];
    }
  } catch {
    // Ignore malformed local shell state and fall back to the default section.
  }
  return [sectionIdForRouteName(route.name) ?? "operations"];
}

function writeExpandedSectionIds(ids: string[]): void {
  try {
    const raw = localStorage.getItem(SHELL_STATE_STORAGE_KEY);
    const current = raw ? JSON.parse(raw) as Record<string, unknown> : {};
    current.expandedSectionIds = ids;
    current.expandedModules = Object.fromEntries(allSections.value.map((section) => [
      section.id,
      ids.includes(section.id),
    ]));
    localStorage.setItem(SHELL_STATE_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Sidebar expansion is a convenience state; storage failures should not block navigation.
  }
}

function openSection(id: string): void {
  if (!expandedSectionIds.value.includes(id)) {
    expandedSectionIds.value = [...expandedSectionIds.value, id];
  }
}

function sectionIdForRouteName(name: unknown): string | null {
  if (name === "employee-management" || isSystemMonitorRoute(name)) {
    return "system";
  }
  if (name === "risk-queue"
    || name === "risk-case-detail"
    || name === "risk-outbox"
    || isRiskStrategyRoute(name)) {
    return "risk";
  }
  if (name === "compliance-queue"
    || name === "compliance-case-detail"
    || name === "compliance-outbox"
    || isTravelRuleRoute(name)) {
    return "compliance";
  }
  if (isAuditRoute(name)) {
    return "audit";
  }
  if (name === "home"
    || name === "merchant-list"
    || name === "merchant-detail"
    || name === "kyb-workbench"
    || name === "kyb-case-detail"
    || name === "ticket-queue"
    || name === "ticket-detail"
    || name === "gas-operations"
    || name === "gas-consumption-ledger"
    || name === "gas-auto-top-up-records"
    || name === "gas-configuration-guardrails"
    || name === "ops-onboarding-list"
    || name === "ops-onboarding-detail"
    || name === "business-analytics"
    || name === "service-quality"
    || name === "merchant-notifications") {
    return "operations";
  }
  return null;
}

function isSectionExpanded(id: string): boolean {
  return expandedSectionIds.value.includes(id);
}

function isItemActive(id: string): boolean {
  if (id === "overview") {
    return route.name === "home";
  }
  if (id === "merchant-list") {
    return route.name === "merchant-list" || route.name === "merchant-detail";
  }
  if (id === "ops-onboarding") {
    return route.name === "ops-onboarding-list" || route.name === "ops-onboarding-detail";
  }
  if (id === "ticket-queue") {
    return route.name === "ticket-queue" || route.name === "ticket-detail";
  }
  if (id === "gas-operations") {
    return route.name === "gas-operations"
      || route.name === "gas-consumption-ledger"
      || route.name === "gas-auto-top-up-records"
      || route.name === "gas-configuration-guardrails"
      || route.name === "gas-account-detail";
  }
  if (id === "fee-monitor") {
    return route.name === "fee-monitor" || route.name === "merchant-fee-monitor";
  }
  if (id === "message-notification") {
    return route.name === "merchant-notifications";
  }
  if (id === "business-analytics") {
    return route.name === "business-analytics";
  }
  if (id === "service-quality") {
    return route.name === "service-quality";
  }
  if (id === "employee-management") {
    return route.name === "employee-management";
  }
  if (id === "system-monitor") {
    return isSystemMonitorRoute(route.name);
  }
  if (id === "risk-overview") {
    return route.name === "risk-queue" || route.name === "risk-case-detail";
  }
  if (id === "risk-outbox") {
    return route.name === "risk-outbox";
  }
  if (id === "risk-strategy-rules") {
    return route.name === "risk-strategy-rules" || route.name === "risk-strategy-reviews";
  }
  if (id === "risk-strategy-effectiveness") {
    return route.name === "risk-strategy-effectiveness";
  }
  if (id === "risk-strategy-appetite") {
    return route.name === "risk-strategy-appetite";
  }
  if (id === "compliance-queue") {
    return route.name === "compliance-queue" || route.name === "compliance-case-detail";
  }
  if (id === "compliance-outbox") {
    return route.name === "compliance-outbox";
  }
  if (id === "travel-rule-workbench") {
    return route.name === "travel-rule-workbench";
  }
  if (id === "travel-rule-exchange-status") {
    return route.name === "travel-rule-exchange-status";
  }
  if (id === "travel-rule-configuration") {
    return route.name === "travel-rule-configuration";
  }
  if (id === "audit-trail-query") {
    return route.name === "audit-trail-query";
  }
  if (id === "audit-supervision-dashboard") {
    return route.name === "audit-supervision-dashboard";
  }
  if (id === "audit-log-export") {
    return route.name === "audit-log-export";
  }
  if (id === "audit-plan-management") {
    return route.name === "audit-plan-management";
  }
  if (id === "audit-finding-remediation") {
    return route.name === "audit-finding-remediation";
  }
  if (id === "audit-regulatory-report") {
    return route.name === "audit-regulatory-report";
  }
  return false;
}

function isSystemMonitorRoute(name: unknown): boolean {
  return name === "system-monitor"
    || name === "system-monitor-service-jobs"
    || name === "system-monitor-integrations"
    || name === "system-monitor-signals";
}

function isRiskStrategyRoute(name: unknown): boolean {
  return name === "risk-strategy-rules"
    || name === "risk-strategy-effectiveness"
    || name === "risk-strategy-reviews"
    || name === "risk-strategy-appetite";
}

function isTravelRuleRoute(name: unknown): boolean {
  return name === "travel-rule-workbench"
    || name === "travel-rule-exchange-status"
    || name === "travel-rule-configuration";
}

function isAuditRoute(name: unknown): boolean {
  return name === "audit-trail-query"
    || name === "audit-supervision-dashboard"
    || name === "audit-log-export"
    || name === "audit-plan-management"
    || name === "audit-finding-remediation"
    || name === "audit-regulatory-report";
}
</script>

<style src="./SidebarNav.css"></style>
