import { computed, onMounted, reactive, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { ApiError } from "@/api/request";
import {
  EMPLOYEE_DOMAIN_OPTIONS,
  EMPLOYEE_ROLE_OPTIONS,
  applyAccessReview,
  createEmployee,
  disableEmployee,
  enableEmployee,
  fetchEmployeePage,
  reissueEmployeeActivation,
  resetEmployeePassword,
} from "@/api/employeeAccess";
import type {
  AuthorizedDomainId,
  EmployeeAccessBindingView,
  EmployeePageQuery,
  EmployeeRowView,
  PageResult,
} from "@/types/models";
import { useUiStore } from "@/stores/ui";
import { useSessionRegate } from "@/features/auth/useSessionRegate";

const DEFAULT_QUERY: EmployeePageQuery = {
  pageNum: 1,
  pageSize: 8,
  status: "all",
  searchQuery: "",
};

export function useEmployeeManagement() {
  const router = useRouter();
  const uiStore = useUiStore();
  const { beginSessionRegate } = useSessionRegate();

  const loading = ref(false);
  const creating = ref(false);
  const accessSaving = ref(false);
  const page = ref<PageResult<EmployeeRowView> | null>(null);
  const rows = computed(() => page.value?.records || []);
  const filters = reactive({ ...DEFAULT_QUERY });
  const createModalOpen = ref(false);
  const accessDrawerOpen = ref(false);
  const createForm = reactive({
    displayName: "",
    email: "",
    initialRoleCode: EMPLOYEE_ROLE_OPTIONS[0].code,
    authorizedDomainIds: ["system_administration"] as AuthorizedDomainId[],
    defaultEntryId: "system_administration" as AuthorizedDomainId,
  });
  const selectedAccess = ref<EmployeeAccessBindingView | null>(null);
  const submittingActionId = ref("");

  async function load(force = false): Promise<void> {
    if (loading.value && !force) {
      return;
    }
    loading.value = true;
    try {
      const employeePage = await fetchEmployeePage(filters);
      page.value = employeePage;
    } catch (caught) {
      uiStore.showToast("error", "Unable to load employees", readMessage(caught, "Unable to load employee bootstrap surface."));
    } finally {
      loading.value = false;
    }
  }

  function openCreateModal(): void {
    createModalOpen.value = true;
  }

  function closeCreateModal(): void {
    createModalOpen.value = false;
    resetCreateForm();
  }

  async function submitCreate(): Promise<void> {
    creating.value = true;
    try {
      const result = await createEmployee({
        displayName: createForm.displayName.trim(),
        email: createForm.email.trim(),
        initialRoleCode: createForm.initialRoleCode,
        authorizedDomainIds: createForm.authorizedDomainIds,
        defaultEntryId: createForm.defaultEntryId,
      });
      closeCreateModal();
      uiStore.showToast(
        "success",
        "Employee created",
        result.activationLinkPath
          ? "Employee is now pending first activation."
          : "Employee was created under the bootstrap flow.",
      );
      await load(true);
    } catch (caught) {
      uiStore.showToast("error", "Create user failed", readMessage(caught, "Unable to create the employee."));
    } finally {
      creating.value = false;
    }
  }

  function openAccessDrawer(row: EmployeeRowView): void {
    selectedAccess.value = {
      accountId: row.accountId,
      displayName: row.displayName,
      email: row.email,
      roleCode: row.roleCode,
      authorizedDomainIds: [...row.authorizedDomainIds],
      defaultEntryId: row.defaultEntryId,
    };
    accessDrawerOpen.value = true;
  }

  function closeAccessDrawer(): void {
    accessDrawerOpen.value = false;
    selectedAccess.value = null;
  }

  async function saveAccessBinding(): Promise<void> {
    if (!selectedAccess.value) {
      return;
    }
    accessSaving.value = true;
    try {
      const result = await applyAccessReview(selectedAccess.value);
      uiStore.showToast(
        "success",
        "Access review submitted",
        result.reviewState === "pending_confirmation"
          ? "The access change is pending confirmation."
          : "The access change request was accepted.",
      );
      closeAccessDrawer();
      await load(true);
    } catch (caught) {
      if (await maybeStartRegate(caught)) {
        return;
      }
      uiStore.showToast("error", "Review Access failed", readMessage(caught, "Unable to submit access review."));
    } finally {
      accessSaving.value = false;
    }
  }

  async function triggerRowAction(row: EmployeeRowView, action: string): Promise<void> {
    submittingActionId.value = `${row.accountId}:${action}`;
    try {
      switch (action) {
        case "reissue_activation_link":
          await reissueEmployeeActivation(row.accountId);
          uiStore.showToast("success", "Activation link reissued", "A new activation link was issued for this employee.");
          break;
        case "disable":
          await disableEmployee(row.accountId);
          uiStore.showToast("success", "Employee disabled", "The account is now disabled.");
          break;
        case "enable":
          await enableEmployee(row.accountId);
          uiStore.showToast("success", "Employee enabled", "The account is now enabled.");
          break;
        case "reset_password":
          await resetEmployeePassword(row.accountId, buildTemporaryPassword(row.displayName));
          uiStore.showToast("success", "Temporary password issued", "A temporary password reset was issued for the employee.");
          break;
        case "review_access":
          openAccessDrawer(row);
          break;
        default:
          break;
      }
      if (action !== "review_access") {
        await load(true);
      }
    } catch (caught) {
      if (await maybeStartRegate(caught)) {
        return;
      }
      uiStore.showToast("error", "Employee action failed", readMessage(caught, "Unable to complete the selected employee action."));
    } finally {
      submittingActionId.value = "";
    }
  }

  async function goToWorkbench(): Promise<void> {
    await router.push({ name: "home" });
  }

  async function maybeStartRegate(caught: unknown): Promise<boolean> {
    if (!isFreshVerificationRequired(caught)) {
      return false;
    }
    await beginSessionRegate({
      reasonCode: "high_risk_action",
      returnTarget: "/system/employees",
    });
    return true;
  }

  function updateSelectedDomains(domainId: AuthorizedDomainId, checked: boolean): void {
    if (!selectedAccess.value) {
      return;
    }
    const next = checked
      ? Array.from(new Set([...selectedAccess.value.authorizedDomainIds, domainId]))
      : selectedAccess.value.authorizedDomainIds.filter((value) => value !== domainId);
    selectedAccess.value.authorizedDomainIds = next;
    if (!next.includes(selectedAccess.value.defaultEntryId || "operations")) {
      selectedAccess.value.defaultEntryId = next[0] || null;
    }
  }

  function updateCreateDomains(domainId: AuthorizedDomainId, checked: boolean): void {
    const next = checked
      ? Array.from(new Set([...createForm.authorizedDomainIds, domainId]))
      : createForm.authorizedDomainIds.filter((value) => value !== domainId);
    createForm.authorizedDomainIds = next.length > 0 ? next : ["system_administration"];
    if (!createForm.authorizedDomainIds.includes(createForm.defaultEntryId)) {
      createForm.defaultEntryId = createForm.authorizedDomainIds[0];
    }
  }

  function isActionPending(row: EmployeeRowView, action: string): boolean {
    return submittingActionId.value === `${row.accountId}:${action}`;
  }

  function resetCreateForm(): void {
    createForm.displayName = "";
    createForm.email = "";
    createForm.initialRoleCode = EMPLOYEE_ROLE_OPTIONS[0].code;
    createForm.authorizedDomainIds = ["system_administration"];
    createForm.defaultEntryId = "system_administration";
  }

  watch(
    () => [filters.status, filters.searchQuery],
    () => {
      filters.pageNum = 1;
    },
  );

  watch(
    () => [filters.status, filters.searchQuery, filters.pageNum, filters.pageSize],
    () => {
      void load(true);
    },
  );

  onMounted(() => {
    void load();
  });

  return {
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
    roleOptions: EMPLOYEE_ROLE_OPTIONS,
    domainOptions: EMPLOYEE_DOMAIN_OPTIONS,
    openCreateModal,
    closeCreateModal,
    submitCreate,
    openAccessDrawer,
    closeAccessDrawer,
    saveAccessBinding,
    triggerRowAction,
    updateSelectedDomains,
    updateCreateDomains,
    isActionPending,
    goToWorkbench,
  };
}

function isFreshVerificationRequired(caught: unknown): boolean {
  return caught instanceof ApiError && caught.message.toLowerCase().includes("fresh")
    || (caught instanceof ApiError && readSemanticCode(caught.payload) === "fresh_verification_required");
}

function readSemanticCode(payload: unknown): string {
  if (!payload || typeof payload !== "object") {
    return "";
  }
  const raw = payload as Record<string, unknown>;
  return typeof raw.semantic_code === "string" ? raw.semantic_code : "";
}

function readMessage(caught: unknown, fallback: string): string {
  return caught instanceof Error ? caught.message : fallback;
}

function buildTemporaryPassword(displayName: string): string {
  const prefix = displayName.replace(/[^A-Za-z]/g, "").slice(0, 4) || "Temp";
  return `${prefix}Temp123`;
}
