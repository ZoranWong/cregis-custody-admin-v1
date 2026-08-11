<template>
  <AdminShellLayout>
    <div class="workbench-page employee-page" data-testid="employee-management-page">
      <header class="page-header">
        <div class="page-header__main">
          <h1 class="page-title">Employee Management</h1>
          <p class="page-subtitle">Create employees, reissue activation links, and bind bootstrap page domains.</p>
        </div>
        <div class="page-header__actions">
          <button class="btn btn-secondary" type="button" @click="goToWorkbench">
            Back to Workbench
          </button>
          <button class="btn btn-primary" type="button" @click="openCreateModal">
            Create User
          </button>
        </div>
      </header>

      <section class="filter-bar filter-bar--queue">
        <label>
          <span>Status</span>
          <select v-model="filters.status">
            <option value="all">All Status</option>
            <option value="pending_activation">Pending Activation</option>
            <option value="active">Active</option>
            <option value="disabled">Disabled</option>
            <option value="expired">Expired Activation</option>
          </select>
        </label>
        <label class="queue-search">
          <span>Search</span>
          <input
            v-model="filters.searchQuery"
            type="text"
            placeholder="Search name or email..."
          >
        </label>
      </section>

      <section class="table-wrap employee-table-wrap">
        <LoadingOverlay :show="loading && rows.length > 0" label="Loading employees..." />
        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Activation</th>
                <th>Account</th>
                <th>Role</th>
                <th>Last Sign-in</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody v-if="rows.length">
              <tr v-for="row in rows" :key="String(row.accountId)">
                <td>
                  <div class="employee-name">{{ row.displayName }}</div>
                </td>
                <td>
                  <div class="employee-email">{{ row.email }}</div>
                </td>
                <td>
                  <span class="status-chip" :class="activationClass(row.activationStatus)">
                    <span class="dot"></span>
                    {{ activationLabel(row.activationStatus) }}
                  </span>
                </td>
                <td>
                  <span class="status-chip" :class="row.accountStatus">
                    <span class="dot"></span>
                    {{ row.accountStatus === "enabled" ? "Enabled" : "Disabled" }}
                  </span>
                </td>
                <td>
                  <span class="role-badge" :class="roleBadgeClass(row)">
                    {{ roleLabel(row.roleCode || row.initialRole) }}
                  </span>
                </td>
                <td>
                  <span class="last-signin">{{ lastSignInLabel(row.lastSignIn) }}</span>
                </td>
                <td>
                  <div class="actions-cell">
                    <button
                      v-for="action in visibleActions(row)"
                      :key="action"
                      class="btn-icon"
                      type="button"
                      :title="actionTitle(action, isActionPending(row, action))"
                      :aria-label="actionTitle(action, isActionPending(row, action))"
                      :disabled="isActionPending(row, action)"
                      @click="triggerRowAction(row, action)"
                    >
                      <svg
                        class="action-svg"
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="1.5"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        aria-hidden="true"
                      >
                        <path :d="actionIconPath(action)" />
                      </svg>
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
            <tbody v-else>
              <tr>
                <td colspan="7" class="empty-state">
                  {{
                    loading
                      ? "Loading employee bootstrap surface..."
                      : "No employees match the current filter."
                  }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="pagination-strip">
          <div class="pagination-info">{{ pageRangeLabel }}</div>
          <div class="pagination-controls">
            <button
              class="page-btn"
              type="button"
              :disabled="currentPage <= 1"
              @click="setPage(currentPage - 1)"
            >
              ‹
            </button>
            <button
              v-for="pageNumber in pageButtons"
              :key="`page-${pageNumber}`"
              class="page-btn"
              :class="{ ellipsis: pageNumber === '…', active: pageNumber === currentPage }"
              type="button"
              :disabled="pageNumber === '…'"
              @click="pageNumber !== '…' && setPage(pageNumber)"
            >
              {{ pageNumber }}
            </button>
            <button
              class="page-btn"
              type="button"
              :disabled="currentPage >= totalPages"
              @click="setPage(currentPage + 1)"
            >
              ›
            </button>
          </div>
        </div>
      </section>

      <section class="governance-notice">
        <strong>Governance Notice:</strong>
        High-risk changes (password reset, role or domain changes) may trigger re-authentication on
        the user's next sensitive action. This surface covers only the bootstrap minimum.
      </section>

    </div>

    <div class="cu-overlay" :class="{ open: createModalOpen }" @click.self="closeCreateModal">
      <div class="cu-modal" role="dialog" aria-modal="true" aria-label="Create User">
        <div class="cu-modal-header">
          <h2>Create User</h2>
          <button class="cu-close" type="button" aria-label="Close Create User" @click="closeCreateModal">
            ×
          </button>
        </div>
        <div class="cu-modal-body">
          <div class="cu-form-group">
            <label>
              Full Name
              <span class="req">*</span>
            </label>
            <input
              v-model="createForm.displayName"
              class="cu-input"
              type="text"
              placeholder="Enter full name"
            >
          </div>
          <div class="cu-form-group">
            <label>
              Email
              <span class="req">*</span>
            </label>
            <input
              v-model="createForm.email"
              class="cu-input"
              type="email"
              placeholder="Enter work email"
            >
          </div>
          <div class="cu-form-group">
            <label>
              Initial Role
              <span class="req">*</span>
            </label>
            <select v-model="createForm.initialRoleCode" class="cu-select">
              <option v-for="role in roleOptions" :key="role.code" :value="role.code">
                {{ roleLabel(role.code) }}
              </option>
            </select>
          </div>
        </div>
        <div class="cu-modal-footer">
          <button class="btn btn-secondary btn-sm" type="button" @click="closeCreateModal">
            Cancel
          </button>
          <button class="btn btn-primary btn-sm" type="button" :disabled="creating" @click="submitCreate">
            {{ creating ? "Creating..." : "Create & Send Invite" }}
          </button>
        </div>
      </div>
    </div>

    <div class="ra-overlay" :class="{ open: accessDrawerOpen }" @click="closeAccessDrawer"></div>
    <aside class="ra-drawer" :class="{ open: accessDrawerOpen }" aria-label="Review Access">
      <div class="ra-header">
        <div>
          <h2>Review Access</h2>
          <div class="ra-user">{{ selectedAccess?.displayName }} · {{ selectedAccess?.email }}</div>
        </div>
        <button class="ra-close-btn" type="button" aria-label="Close Review Access" @click="closeAccessDrawer">
          ×
        </button>
      </div>
      <div v-if="selectedAccess" class="ra-body">
        <section class="ra-section">
          <label for="review-access-role">Role Assignment</label>
          <select id="review-access-role" v-model="selectedAccess.roleCode" class="ra-select">
            <option v-for="role in roleOptions" :key="role.code" :value="role.code">
              {{ roleLabel(role.code) }}
            </option>
          </select>
        </section>
        <section class="ra-section">
          <label>Authorized Page Domains</label>
          <div class="ra-domain-list">
            <label v-for="domain in domainOptions" :key="domain.id" class="ra-domain-item">
              <input
                :checked="selectedAccess.authorizedDomainIds.includes(domain.id)"
                type="checkbox"
                @change="updateSelectedDomains(domain.id, ($event.target as HTMLInputElement).checked)"
              >
              <span>{{ domainLabel(domain.id) }}</span>
            </label>
          </div>
        </section>
        <div class="ra-boundary-note">
          <strong>Scope Boundary:</strong>
          Minimum role + domain binding for bootstrap access only. Long-term permission matrices,
          approval flows, and HR integrations are out of scope.
        </div>
        <div class="ra-actions">
          <button class="btn btn-primary btn-sm" type="button" :disabled="accessSaving" @click="saveAccessBinding">
            {{ accessSaving ? "Saving..." : "Save Changes" }}
          </button>
          <button class="btn btn-secondary btn-sm" type="button" @click="closeAccessDrawer">
            Cancel
          </button>
        </div>
      </div>
    </aside>
  </AdminShellLayout>
</template>

<script setup lang="ts">
import { computed } from "vue";
import LoadingOverlay from "@/components/common/LoadingOverlay.vue";
import AdminShellLayout from "@/layouts/AdminShellLayout.vue";
import { useEmployeeManagement } from "@/features/system-admin/useEmployeeManagement";
import { formatDateTime } from "@/utils/format";
import type { AuthorizedDomainId, EmployeeRowView } from "@/types/models";

const ACTION_ORDER = [
  "reissue_activation_link",
  "reset_password",
  "enable",
  "disable",
  "review_access",
] as const;

const ACTION_ICON_PATHS: Record<string, string> = {
  reissue_activation_link:
    "M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71 M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71",
  reset_password:
    "M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4",
  enable: "M20 6L9 17l-5-5",
  disable: "M18 6L6 18 M6 6l12 12",
  review_access: "M11 17.25a6.25 6.25 0 1 1 0-12.5 6.25 6.25 0 0 1 0 12.5Z M16 16l4.5 4.5",
};

const ROLE_LABELS: Record<string, string> = {
  SYSTEM_STAFF: "System Staff",
  ADMIN: "Administrator",
  SYSTEM_ADMIN: "System Administrator",
  OPERATIONS: "Operations",
  RISK: "Risk",
  COMPLIANCE: "Compliance",
  AUDIT: "Audit",
};

const DOMAIN_LABELS: Record<AuthorizedDomainId, string> = {
  operations: "Operations Center",
  risk: "Risk Center",
  compliance: "Compliance Center",
  audit: "Audit Center",
  system_administration: "System Administration",
};

const {
  loading,
  rows,
  page,
  filters,
  createModalOpen,
  accessDrawerOpen,
  createForm,
  selectedAccess,
  creating,
  accessSaving,
  roleOptions,
  domainOptions,
  openCreateModal,
  closeCreateModal,
  submitCreate,
  closeAccessDrawer,
  saveAccessBinding,
  triggerRowAction,
  updateSelectedDomains,
  isActionPending,
  goToWorkbench,
} = useEmployeeManagement();

const currentPage = computed(() => page.value?.pageNum || 1);

const totalPages = computed(() => Math.max(page.value?.pages || 1, 1));

const pageButtons = computed<Array<number | "…">>(() => buildPageButtons(currentPage.value, totalPages.value));

const pageRangeLabel = computed(() => {
  const total = page.value?.total || 0;
  if (total <= 0) {
    return "No employees found";
  }
  const pageSize = page.value?.pageSize || filters.pageSize || rows.value.length || 0;
  const start = (currentPage.value - 1) * pageSize + 1;
  const end = Math.min(start + rows.value.length - 1, total);
  return `Showing ${start}-${end} of ${total} employees`;
});

function setPage(nextPage: number): void {
  filters.pageNum = Math.min(Math.max(nextPage, 1), totalPages.value);
}

function buildPageButtons(activePage: number, pageCount: number): Array<number | "…"> {
  if (pageCount <= 7) {
    return Array.from({ length: pageCount }, (_, index) => index + 1);
  }
  const pages = new Set([1, pageCount]);
  for (let pageNumber = activePage - 1; pageNumber <= activePage + 1; pageNumber += 1) {
    if (pageNumber > 1 && pageNumber < pageCount) {
      pages.add(pageNumber);
    }
  }
  const sortedPages = Array.from(pages).sort((left, right) => left - right);
  return sortedPages.flatMap((pageNumber, index) => {
    const previousPage = sortedPages[index - 1];
    if (previousPage && pageNumber - previousPage > 1) {
      return ["…" as const, pageNumber];
    }
    return [pageNumber];
  });
}

function activationLabel(status: EmployeeRowView["activationStatus"]): string {
  switch (status) {
    case "pending_activation":
      return "Pending";
    case "expired_activation":
      return "Expired";
    default:
      return "Activated";
  }
}

function activationClass(status: EmployeeRowView["activationStatus"]): string {
  switch (status) {
    case "pending_activation":
      return "pending";
    case "expired_activation":
      return "expired";
    default:
      return "active";
  }
}

function roleLabel(role: string | null): string {
  if (!role) {
    return "Pending";
  }
  const normalized = role.toUpperCase();
  if (ROLE_LABELS[normalized]) {
    return ROLE_LABELS[normalized];
  }
  const matchedOption = roleOptions.find((item) => item.code === normalized || item.label === role);
  if (matchedOption) {
    return ROLE_LABELS[matchedOption.code] || matchedOption.label;
  }
  return role
    .toLowerCase()
    .split("_")
    .filter(Boolean)
    .map((segment) => `${segment.charAt(0).toUpperCase()}${segment.slice(1)}`)
    .join(" ");
}

function roleBadgeClass(row: EmployeeRowView): Record<string, boolean> {
  const normalized = (row.roleCode || row.initialRole || "").toUpperCase();
  return {
    placeholder: !normalized,
    admin: normalized === "ADMIN" || normalized === "SYSTEM_OWNER",
  };
}

function domainLabel(domain: AuthorizedDomainId): string {
  return DOMAIN_LABELS[domain];
}

function lastSignInLabel(value: string | null): string {
  return value ? formatDateTime(value) : "Never";
}

function visibleActions(row: EmployeeRowView): string[] {
  const supportedActions = new Set(row.availableActions);
  const preferredActions = row.activationStatus === "pending_activation" || row.activationStatus === "expired_activation"
    ? ["reissue_activation_link"]
    : ["reset_password", row.accountStatus === "disabled" ? "enable" : "disable", "review_access"];
  const alignedActions = preferredActions.filter((action) => supportedActions.has(action));
  if (alignedActions.length > 0) {
    return alignedActions;
  }
  return ACTION_ORDER.filter((action) => supportedActions.has(action));
}

function actionTitle(action: string, pending: boolean): string {
  if (pending) {
    return "Working...";
  }
  switch (action) {
    case "reissue_activation_link":
      return "Reissue Activation Link";
    case "reset_password":
      return "Reset Password";
    case "enable":
      return "Enable Account";
    case "disable":
      return "Disable Account";
    case "review_access":
      return "Review Access";
    default:
      return action;
  }
}

function actionIconPath(action: string): string {
  return ACTION_ICON_PATHS[action] || ACTION_ICON_PATHS.review_access;
}
</script>

<style scoped>
.employee-page {
  max-width: none;
}

.actions-cell,
.pagination-controls,
.ra-actions {
  display: flex;
  align-items: center;
}

.btn-icon {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 6px;
  background: none;
  color: var(--ink-600);
  cursor: pointer;
  transition: background var(--transition-fast), color var(--transition-fast);
}

.btn-icon:hover:not(:disabled) {
  background: var(--ink-50);
  color: var(--ink-950);
}

.btn-icon:disabled,
.btn:disabled,
.page-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.action-svg {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
}

.ra-select,
.cu-input,
.cu-select {
  font-family: inherit;
  font-size: 13px;
  color: var(--ink-800);
  background: #fff;
  border: 1px solid var(--ink-200);
  border-radius: 7px;
  transition: border-color var(--transition-fast), box-shadow var(--transition-fast);
}

.ra-select,
.cu-input,
.cu-select {
  padding: 8px 12px;
}

.ra-select:focus,
.cu-input:focus,
.cu-select:focus {
  outline: none;
  border-color: var(--accent-500);
  box-shadow: 0 0 0 3px var(--accent-50);
}

.employee-table-wrap {
  position: relative;
}

.employee-name {
  font-weight: 600;
  color: var(--ink-950);
}

.employee-email {
  font-size: 12px;
  color: var(--ink-600);
}

.status-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 10px;
  border-radius: 999px;
  white-space: nowrap;
  font-size: 11px;
  font-weight: 600;
}

.status-chip .dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  flex-shrink: 0;
}

.status-chip.pending {
  background: var(--warning-50);
  color: var(--warning-700);
}

.status-chip.pending .dot {
  background: var(--warning-500);
}

.status-chip.active,
.status-chip.enabled {
  background: var(--success-50);
  color: var(--success-700);
}

.status-chip.active .dot,
.status-chip.enabled .dot {
  background: var(--success-500);
}

.status-chip.disabled {
  background: var(--ink-50);
  color: var(--ink-500);
}

.status-chip.disabled .dot {
  background: var(--ink-400);
}

.status-chip.expired {
  background: var(--danger-50);
  color: var(--danger-700);
}

.status-chip.expired .dot {
  background: var(--danger-500);
}

.role-badge {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 5px;
  white-space: nowrap;
  font-size: 11px;
  font-weight: 600;
  background: var(--accent-50);
  color: var(--accent-700);
}

.role-badge.placeholder {
  background: var(--ink-50);
  color: var(--ink-500);
}

.role-badge.admin {
  background: var(--warning-50);
  color: var(--warning-700);
}

.last-signin {
  white-space: nowrap;
  font-size: 12px;
  color: var(--ink-600);
}

.actions-cell {
  gap: 2px;
}

.pagination-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 16px;
  border-top: 1px solid var(--ink-200);
  background: var(--ink-50);
  font-size: 12px;
  color: var(--ink-600);
}

.pagination-info {
  white-space: nowrap;
}

.pagination-controls {
  gap: 4px;
}

.page-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 28px;
  height: 28px;
  padding: 0 6px;
  border: 1px solid var(--ink-200);
  border-radius: 6px;
  background: #fff;
  color: var(--ink-700);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: background var(--transition-fast), border-color var(--transition-fast);
}

.page-btn:hover:not(.active):not(:disabled) {
  background: var(--ink-50);
  border-color: var(--ink-400);
}

.page-btn.active {
  background: var(--accent-600);
  border-color: var(--accent-600);
  color: #fff;
}

.page-btn.ellipsis {
  border-color: transparent;
  background: transparent;
  color: var(--ink-400);
}

.governance-notice {
  max-width: 640px;
  padding: 10px 14px;
  border-radius: 8px;
  border: 1px solid rgba(245, 158, 11, 0.2);
  background: var(--warning-50);
  font-size: 12px;
  color: var(--warning-700);
  line-height: 1.5;
}

.empty-state {
  padding: 36px 16px;
  text-align: center;
  color: var(--ink-500);
}

.ra-overlay {
  display: none;
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.25);
  z-index: 200;
}

.ra-overlay.open {
  display: block;
}

.ra-drawer {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  width: 400px;
  max-width: 100vw;
  overflow-y: auto;
  background: var(--ink-100);
  border-left: 1px solid var(--ink-200);
  box-shadow: -8px 0 32px rgba(15, 23, 42, 0.12);
  transform: translateX(100%);
  transition: transform 200ms ease;
  z-index: 210;
}

.ra-drawer.open {
  transform: translateX(0);
}

.ra-header {
  position: sticky;
  top: 0;
  z-index: 5;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 20px;
  background: #fff;
  border-bottom: 1px solid var(--ink-200);
}

.ra-header h2 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--ink-950);
}

.ra-user {
  margin-top: 1px;
  font-size: 12px;
  color: var(--ink-500);
}

.ra-close-btn,
.cu-close {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 28px;
  height: 28px;
  border: 1px solid var(--ink-200);
  border-radius: 999px;
  background: #fff;
  color: var(--ink-500);
  font-size: 14px;
  cursor: pointer;
  transition: background var(--transition-fast);
}

.ra-close-btn:hover,
.cu-close:hover {
  background: var(--ink-50);
}

.ra-body {
  padding: 16px 20px 28px;
}

.ra-section {
  margin-bottom: 12px;
  padding: 16px;
  background: #fff;
  border: 1px solid var(--ink-200);
  border-radius: 10px;
}

.ra-section label,
.cu-form-group label {
  display: block;
  margin-bottom: 8px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--ink-500);
}

.ra-select,
.cu-input,
.cu-select {
  width: 100%;
}

.ra-domain-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.ra-domain-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 6px;
  background: var(--ink-50);
  font-size: 13px;
  color: var(--ink-800);
}

.ra-domain-item input[type="checkbox"] {
  width: 16px;
  height: 16px;
  accent-color: var(--accent-600);
}

.ra-boundary-note {
  padding: 10px 14px;
  border-radius: 8px;
  border: 1px solid var(--ink-200);
  background: var(--ink-50);
  font-size: 11px;
  color: var(--ink-600);
  line-height: 1.55;
}

.ra-boundary-note strong {
  color: var(--ink-800);
}

.ra-actions {
  gap: 8px;
  margin-top: 16px;
}

.cu-overlay {
  display: none;
  position: fixed;
  inset: 0;
  z-index: 300;
  place-items: center;
  background: rgba(15, 23, 42, 0.35);
}

.cu-overlay.open {
  display: grid;
}

.cu-modal {
  width: 480px;
  max-width: calc(100vw - 32px);
  overflow: hidden;
  background: #fff;
  border-radius: 10px;
  box-shadow: 0 16px 48px rgba(15, 23, 42, 0.15);
}

.cu-modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border-bottom: 1px solid var(--ink-200);
}

.cu-modal-header h2 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--ink-950);
}

.cu-modal-body {
  padding: 20px;
}

.cu-form-group {
  margin-bottom: 14px;
}

.cu-form-group:last-child {
  margin-bottom: 0;
}

.req {
  margin-left: 2px;
  color: var(--danger-500);
}

.cu-modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 20px;
  border-top: 1px solid var(--ink-200);
  background: var(--ink-50);
}

@media (max-width: 900px) {
  .pagination-strip {
    flex-direction: column;
    align-items: stretch;
  }
}

@media (max-width: 640px) {
  .ra-drawer {
    width: min(400px, 100vw);
  }
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation: none !important;
    transition: none !important;
  }
}
</style>
