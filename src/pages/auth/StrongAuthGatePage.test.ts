import { nextTick } from "vue";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import { describe, expect, it } from "vitest";
import StrongAuthGatePage from "@/pages/auth/StrongAuthGatePage.vue";
import { useAuthBootstrapStore } from "@/stores/authBootstrap";
import type { StrongAuthState } from "@/types/models";

function buildStrongAuthState(partial: Partial<StrongAuthState> = {}): StrongAuthState {
  return {
    clearanceToken: "tok-abc",
    clearanceState: "strong_auth_challenge_required",
    displayNameOrEmail: "Ops User",
    identifiedEmail: "ops@cregis.com",
    primaryFactorMode: "passkey_preferred",
    fallbackFactorMode: "password_then_totp_or_recovery",
    totpChallengeState: "ready",
    recoveryModeState: "totp_primary",
    ...partial,
  };
}

async function mountPage(strongAuthState: StrongAuthState) {
  const pinia = createPinia();
  setActivePinia(pinia);
  const authBootstrapStore = useAuthBootstrapStore();
  authBootstrapStore.setStrongAuth(strongAuthState);

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/auth/strong-auth/gate", name: "strong-auth-gate", component: StrongAuthGatePage },
      { path: "/login", name: "login", component: { template: "<div />" } },
      { path: "/home", name: "home", component: { template: "<div />" } },
    ],
  });
  await router.push("/auth/strong-auth/gate");
  await router.isReady();

  const wrapper = mount(StrongAuthGatePage, {
    global: {
      plugins: [pinia, router],
    },
  });
  await nextTick();

  return { wrapper };
}

describe("StrongAuthGatePage", () => {
  it("disables TOTP and recovery verification controls while too_many_attempts is active", async () => {
    const { wrapper } = await mountPage(buildStrongAuthState({
      clearanceState: "strong_auth_challenge_required",
      totpChallengeState: "too_many_attempts",
      inlineErrorMessage: "Too many attempts. Wait briefly before trying again.",
    }));

    expect(wrapper.get('[data-testid="strong-auth-challenge-submit"]').attributes("disabled")).toBeDefined();
    expect(wrapper.findAll(".totp-digit")).toHaveLength(6);
    expect(wrapper.findAll(".totp-digit").every((input) => input.attributes("disabled") !== undefined)).toBe(true);
    expect(wrapper.text()).toContain("Try later");

    await wrapper.get('[data-testid="strong-auth-recovery-toggle"]').trigger("click");
    await nextTick();

    expect(wrapper.get('[data-testid="recovery-code-input"]').attributes("disabled")).toBeDefined();
    expect(wrapper.get('[data-testid="recovery-submit"]').attributes("disabled")).toBeDefined();
    expect(wrapper.text()).toContain("Too many attempts. Wait briefly before trying again.");
  });

  it("disables TOTP setup activation while too_many_attempts is active", async () => {
    const { wrapper } = await mountPage(buildStrongAuthState({
      clearanceState: "strong_auth_setup_required",
      totpChallengeState: "too_many_attempts",
      totpSetupId: "setup-1",
      qrCodeBase64: "data:image/png;base64,abc",
      secretKeyMasked: "MASKED-SECRET",
      accountName: "ops@cregis.com",
      inlineErrorMessage: "Too many attempts. Wait briefly before trying again.",
    }));

    expect(wrapper.get('[data-testid="totp-setup-code"]').attributes("disabled")).toBeDefined();
    expect(wrapper.get('[data-testid="totp-setup-submit"]').attributes("disabled")).toBeDefined();
    expect(wrapper.text()).toContain("Try later");
  });
});
