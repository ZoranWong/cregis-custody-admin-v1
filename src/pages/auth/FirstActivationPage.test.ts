import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { createPinia, setActivePinia } from "pinia";
import { mount } from "@vue/test-utils";
import { ref, reactive } from "vue";
import FirstActivationPage from "@/pages/auth/FirstActivationPage.vue";
import type { ActivationCompleteResult } from "@/types/models";

const flowState = {
  loading: ref(false),
  submitting: ref(false),
  context: ref({
    displayName: "Aaron Activation",
    email: "aaron.first.activation@cregis.com",
    activationLinkStatus: "valid" as const,
  }),
  currentStepIndex: ref(3),
  isErrorState: ref(false),
  password: ref(""),
  confirmPassword: ref(""),
  passwordError: ref(""),
  ruleChecklist: ref([]),
  totpMaterial: reactive({
    qrCodeUri: "data:image/png;base64,abc",
    manualKey: "JBSWY3DPEHPK3PXP",
    manualKeyVisible: false,
  }),
  totpCode: ref(""),
  totpDigits: ref(["", "", "", "", "", ""]),
  recoveryCodes: ref<string[]>([]),
  recoveryAcknowledged: ref(false),
  passkeyState: ref("idle"),
  passkeyAvailable: ref(false),
  passkeyHint: ref(""),
  passkeyHintTone: ref("neutral"),
  completion: ref<ActivationCompleteResult | null>(null),
  inlineError: ref(""),
  continueToPasswordSetup: vi.fn(),
  submitPassword: vi.fn(),
  submitTotp: vi.fn(),
  acknowledgeRecovery: vi.fn(),
  registerPasskey: vi.fn(),
  skipPasskey: vi.fn(),
  goToLogin: vi.fn(),
  toggleManualKey: vi.fn(),
  copyRecoveryCodes: vi.fn(),
  setTotpDigit: vi.fn((index: number, value: string) => {
    flowState.totpDigits.value[index] = value.replace(/\D+/g, "").slice(-1);
    flowState.totpCode.value = flowState.totpDigits.value.join("");
  }),
  fillTotpDigits: vi.fn((value: string) => {
    const normalized = value.replace(/\D+/g, "").slice(0, 6);
    flowState.totpDigits.value = Array.from({ length: 6 }, (_, index) => normalized[index] ?? "");
    flowState.totpCode.value = flowState.totpDigits.value.join("");
  }),
};

vi.mock("@/features/activation/useFirstActivationFlow", () => ({
  useFirstActivationFlow: () => flowState,
}));

async function mountSubject() {
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/auth/first-activation", component: FirstActivationPage, name: "first-activation" },
      { path: "/login", component: { template: "<div />" }, name: "login" },
    ],
  });
  await router.push("/auth/first-activation?token=test-token");
  await router.isReady();
  return mount(FirstActivationPage, {
    global: {
      plugins: [pinia, router],
    },
  });
}

describe("FirstActivationPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    flowState.currentStepIndex.value = 3;
    flowState.totpCode.value = "";
    flowState.totpDigits.value = ["", "", "", "", "", ""];
    flowState.totpMaterial.qrCodeUri = "data:image/png;base64,abc";
    flowState.passkeyHint.value = "";
    flowState.passkeyHintTone.value = "neutral";
    flowState.passkeyAvailable.value = false;
    flowState.completion.value = null;
  });

  it("renders six OTP inputs on step 3", async () => {
    const wrapper = await mountSubject();
    expect(wrapper.findAll(".totp-digit")).toHaveLength(6);
  });

  it("renders QR image when qrCodeUri is available", async () => {
    const wrapper = await mountSubject();
    expect(wrapper.find(".qr-box img").exists()).toBe(true);
    expect(wrapper.find(".qr-box img").attributes("src")).toBe("data:image/png;base64,abc");
  });

  it("renders prototype-aligned step 3 copy", async () => {
    const wrapper = await mountSubject();
    expect(wrapper.text()).toContain("Account Activation");
    expect(wrapper.text()).toContain("Scan the QR code with your authenticator app");
    expect(wrapper.text()).toContain("Can't scan? Show manual key");
    expect(wrapper.find(".btn-primary").text()).toBe("Verify & Continue");
  });

  it("renders topbar-only shell without personal center entry", async () => {
    const wrapper = await mountSubject();
    expect(wrapper.find(".topbar").exists()).toBe(true);
    expect(wrapper.text()).toContain("Cregis Custody");
    expect(wrapper.text()).toContain("First Activation");
    expect(wrapper.text()).not.toContain("Personal Center");
  });

  it("renders prototype-aligned recovery step copy", async () => {
    flowState.currentStepIndex.value = 4;
    flowState.recoveryCodes.value = ["RC-1", "RC-2"];
    const wrapper = await mountSubject();
    expect(wrapper.text()).toContain("Save these recovery codes in a secure place.");
    expect(wrapper.find(".copy-btn").text()).toBe("Copy to clipboard");
    expect(wrapper.text()).toContain("I have saved my recovery codes");
    expect(wrapper.find(".btn-primary").text()).toBe("Continue");
  });

  it("renders passkey localhost warning hint", async () => {
    flowState.currentStepIndex.value = 5;
    flowState.passkeyAvailable.value = true;
    flowState.passkeyHint.value = "Passkey setup requires a localhost origin. Open this activation page on localhost instead of 127.0.0.1.";
    flowState.passkeyHintTone.value = "warning";
    const wrapper = await mountSubject();
    expect(wrapper.text()).toContain("Set up passkey (recommended)");
    expect(wrapper.text()).toContain("Passkey setup requires a localhost origin.");
    expect(wrapper.find(".inline-feedback.warning").exists()).toBe(true);
  });

  it("renders completion copy for skipped passkey", async () => {
    flowState.currentStepIndex.value = 6;
    flowState.completion.value = {
      activationCompleted: true,
      passkeySetupState: "skipped",
      nextRoute: "internal_auth_entry",
      signInHint: null,
    };

    const wrapper = await mountSubject();

    expect(wrapper.text()).toContain("Activation Complete");
    expect(wrapper.text()).toContain("add a passkey later from Personal Center");
    expect(wrapper.text()).toContain("Go to Sign In");
  });
});
