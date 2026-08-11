import { describe, expect, it } from "vitest";
import {
  buildWorkbenchEntryViewModel,
  resolveAuthorizedEntryIds,
  resolveAuthorizedEntryIdsFromRoles,
} from "@/features/workbench/workbenchEntry";

describe("workbenchEntry view model", () => {
  it("uses operations as the stable default entry without expanding into a dashboard model", () => {
    const vm = buildWorkbenchEntryViewModel();

    expect(vm.currentEntryId).toBe("operations");
    expect(vm.entryTitle).toBe("Operations");
    expect(vm.workspaceStatusLabel).toBe("All systems normal");
    expect(vm.primaryAction.actionId).toBe("enter_operations_workspace");
    expect(vm.secondaryRoutes).toHaveLength(2);
    expect(vm.systemAdminBootstrapActions).toBeUndefined();
  });

  it("hides unauthorized entry ids and keeps the current entry inside the authorized set", () => {
    const vm = buildWorkbenchEntryViewModel({
      routeTarget: "workbench_entry",
      authorizedEntryIds: ["risk", "unknown", "audit"],
      currentEntryId: "operations",
      handoffReasonSummary: null,
    });

    expect(resolveAuthorizedEntryIds({
      routeTarget: "workbench_entry",
      authorizedEntryIds: ["risk", "unknown", "audit"],
      currentEntryId: "operations",
      handoffReasonSummary: null,
    })).toEqual(["risk", "audit"]);
    expect(vm.currentEntryId).toBe("risk");
    expect(vm.authorizedEntryIds).toEqual(["risk", "audit"]);
    expect(vm.secondaryRoutes.map((route) => route.entryId)).toEqual(["audit"]);
  });

  it("keeps an explicit empty authorization set for controlled handoff", () => {
    expect(resolveAuthorizedEntryIds({
      routeTarget: "controlled_handoff",
      authorizedEntryIds: [],
      currentEntryId: null,
      handoffReasonSummary: "No entry available.",
    })).toEqual([]);
  });

  it("only exposes bootstrap actions for the system administration variant", () => {
    const vm = buildWorkbenchEntryViewModel({
      routeTarget: "workbench_entry",
      authorizedEntryIds: ["system_administration"],
      currentEntryId: "system_administration",
      handoffReasonSummary: null,
    });

    expect(vm.currentEntryId).toBe("system_administration");
    expect(vm.systemAdminBootstrapActions?.map((action) => action.actionId)).toEqual([
      "employee_access_bootstrap",
      "initial_role_assignment",
    ]);
  });

  it("maps global administrator to every entry and system administrator only to ML-009 system administration", () => {
    expect(resolveAuthorizedEntryIdsFromRoles(["ADMIN"])).toEqual([
      "operations",
      "risk",
      "compliance",
      "audit",
      "system_administration",
    ]);
    expect(resolveAuthorizedEntryIdsFromRoles(["SYSTEM_OWNER"])).toEqual([
      "operations",
      "risk",
      "compliance",
      "audit",
      "system_administration",
    ]);
    expect(resolveAuthorizedEntryIdsFromRoles(["SYSTEM_ADMIN"])).toEqual(["system_administration"]);
    expect(resolveAuthorizedEntryIdsFromRoles(["SYSTEM_STAFF"])).toEqual([]);
  });
});
