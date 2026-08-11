import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { defineComponent, h } from "vue";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { ApiError } from "@/api/request";
import { useFirstActivationFlow } from "@/features/activation/useFirstActivationFlow";

vi.mock("@/api/employeeAccess", () => ({
  fetchActivationContext: vi.fn(),
  completeActivationPassword: vi.fn(),
  bootstrapActivationTotp: vi.fn(),
  completeActivationTotp: vi.fn(),
  acknowledgeActivationRecoveryCodes: vi.fn(),
  fetchActivationPasskeyOptions: vi.fn(),
  completeActivationPasskey: vi.fn(),
  completeActivation: vi.fn(),
}));

vi.mock("@/stores/ui", () => ({
  useUiStore: () => ({
    showToast: vi.fn(),
  }),
}));

vi.mock("@/utils/webauthn", () => ({
  runPasskeyRegistration: vi.fn(),
}));

import {
  acknowledgeActivationRecoveryCodes,
  bootstrapActivationTotp,
  completeActivation,
  completeActivationPasskey,
  fetchActivationPasskeyOptions,
  completeActivationPassword,
  fetchActivationContext,
} from "@/api/employeeAccess";
import { runPasskeyRegistration } from "@/utils/webauthn";

const mockedFetchActivationContext = vi.mocked(fetchActivationContext);
const mockedCompleteActivationPassword = vi.mocked(completeActivationPassword);
const mockedBootstrapActivationTotp = vi.mocked(bootstrapActivationTotp);
const mockedAcknowledgeActivationRecoveryCodes = vi.mocked(acknowledgeActivationRecoveryCodes);
const mockedFetchActivationPasskeyOptions = vi.mocked(fetchActivationPasskeyOptions);
const mockedCompleteActivationPasskey = vi.mocked(completeActivationPasskey);
const mockedCompleteActivation = vi.mocked(completeActivation);
const mockedRunPasskeyRegistration = vi.mocked(runPasskeyRegistration);

function flushPromises(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 0));
}

async function mountSubject(path: string) {
  const pinia = createPinia();
  setActivePinia(pinia);

  let exposed!: ReturnType<typeof useFirstActivationFlow>;
  const Harness = defineComponent({
    setup() {
      exposed = useFirstActivationFlow();
      return () => h("div");
    },
  });

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/auth/first-activation", component: Harness, name: "first-activation" },
      { path: "/login", component: { template: "<div />" }, name: "login" },
    ],
  });

  router.push(path);
  await router.isReady();

  mount(Harness, {
    global: {
      plugins: [pinia, router],
    },
  });

  await flushPromises();
  return exposed;
}

describe("useFirstActivationFlow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
  });

  it("maps invalid activation token api error to error-state context", async () => {
    mockedFetchActivationContext.mockRejectedValue(
      new ApiError(
        "Activation token is invalid or expired.",
        401,
        undefined,
        { semantic_code: "activation_token_invalid_or_expired", message: "Activation token is invalid or expired." },
      ),
    );

    sessionStorage.setItem("FIRST_ACTIVATION_TOKEN", "invalid-token");

    const exposed = await mountSubject("/auth/first-activation?token=invalid-token");

    expect(exposed.context.value?.activationLinkStatus).toBe("invalid_token");
    expect(exposed.isErrorState.value).toBe(true);
    expect(exposed.currentStepIndex.value).toBe(0);
    expect(exposed.inlineError.value).toBe("");
  });

  it("persists clearance token and enters Step 3 after password success", async () => {
    mockedFetchActivationContext.mockResolvedValue({
      displayName: "FND004 Runtime",
      email: "fnd004.runtime@cregis.com",
      activationLinkStatus: "valid",
      currentStepIndex: 1,
      activationClearanceToken: null,
      passwordRuleSet: ["min_length_8", "require_uppercase", "require_lowercase", "require_number"],
      supportContactEntry: null,
    });
    mockedCompleteActivationPassword.mockResolvedValue({
      activationClearanceToken: "clearance-123",
      currentStepIndex: 3,
    });
    mockedBootstrapActivationTotp.mockResolvedValue({
      qrCodeUri: "data:image/svg+xml;base64,abc",
      manualKey: "MANUALKEY",
      currentStepIndex: 3,
    });

    const exposed = await mountSubject("/auth/first-activation?token=valid-token");
    exposed.continueToPasswordSetup();
    exposed.password.value = "Frontend123A";
    exposed.confirmPassword.value = "Frontend123A";

    await exposed.submitPassword();
    await flushPromises();

    expect(exposed.submitting.value).toBe(false);
    expect(exposed.currentStepIndex.value).toBe(3);
    expect(exposed.totpMaterial.manualKey).toBe("MANUALKEY");
    expect(sessionStorage.getItem("FIRST_ACTIVATION_CLEARANCE_TOKEN")).toBe("clearance-123");
    expect(mockedBootstrapActivationTotp).toHaveBeenCalledWith("clearance-123");
  });

  it("rehydrates persisted clearance token and restores Step 3 on load", async () => {
    mockedFetchActivationContext.mockResolvedValue({
      displayName: "FND004 Runtime",
      email: "fnd004.runtime@cregis.com",
      activationLinkStatus: "valid",
      currentStepIndex: 1,
      activationClearanceToken: null,
      passwordRuleSet: ["min_length_8", "require_uppercase", "require_lowercase", "require_number"],
      supportContactEntry: null,
    });
    mockedBootstrapActivationTotp.mockResolvedValue({
      qrCodeUri: "data:image/svg+xml;base64,abc",
      manualKey: "MANUALKEY",
      currentStepIndex: 3,
    });

    sessionStorage.setItem("FIRST_ACTIVATION_TOKEN", "valid-token");
    sessionStorage.setItem("FIRST_ACTIVATION_CLEARANCE_TOKEN", "clearance-restore");

    const exposed = await mountSubject("/auth/first-activation?token=valid-token");

    expect(exposed.currentStepIndex.value).toBe(3);
    expect(exposed.totpMaterial.manualKey).toBe("MANUALKEY");
    expect(mockedBootstrapActivationTotp).toHaveBeenCalledWith("clearance-restore");
  });

  it("clears expired persisted clearance token and reloads the server-derived step without inline error", async () => {
    mockedFetchActivationContext
      .mockResolvedValueOnce({
        displayName: "FND004 Runtime",
        email: "fnd004.runtime@cregis.com",
        activationLinkStatus: "valid",
        currentStepIndex: 1,
        activationClearanceToken: null,
        passwordRuleSet: ["min_length_8", "require_uppercase", "require_lowercase", "require_number"],
        supportContactEntry: null,
      })
      .mockResolvedValueOnce({
        displayName: "FND004 Runtime",
        email: "fnd004.runtime@cregis.com",
        activationLinkStatus: "valid",
        currentStepIndex: 3,
        activationClearanceToken: null,
        passwordRuleSet: ["min_length_8", "require_uppercase", "require_lowercase", "require_number"],
        supportContactEntry: null,
      });
    mockedBootstrapActivationTotp.mockRejectedValue(
      new ApiError(
        "Activation clearance token is invalid or expired.",
        401,
        undefined,
        {
          semantic_code: "activation_token_invalid_or_expired",
          message: "Activation clearance token is invalid or expired.",
        },
      ),
    );

    sessionStorage.setItem("FIRST_ACTIVATION_TOKEN", "valid-token");
    sessionStorage.setItem("FIRST_ACTIVATION_CLEARANCE_TOKEN", "stale-clearance");

    const exposed = await mountSubject("/auth/first-activation?token=valid-token");

    expect(exposed.currentStepIndex.value).toBe(3);
    expect(exposed.inlineError.value).toBe("");
    expect(exposed.totpMaterial.qrCodeUri).toBe("");
    expect(sessionStorage.getItem("FIRST_ACTIVATION_CLEARANCE_TOKEN")).toBeNull();
    expect(mockedFetchActivationContext).toHaveBeenCalledTimes(2);
  });

  it("restores resumed clearance token from activation context and bootstraps QR on load", async () => {
    mockedFetchActivationContext.mockResolvedValue({
      displayName: "Aaron Activation",
      email: "aaron.first.activation@cregis.com",
      activationLinkStatus: "valid",
      currentStepIndex: 3,
      activationClearanceToken: "resume-clearance-1",
      passwordRuleSet: ["min_length_8", "require_uppercase", "require_lowercase", "require_number"],
      supportContactEntry: null,
    });
    mockedBootstrapActivationTotp.mockResolvedValue({
      qrCodeUri: "data:image/svg+xml;base64,resume",
      manualKey: "RESUMEMANUAL",
      currentStepIndex: 3,
    });

    const exposed = await mountSubject("/auth/first-activation?token=resume-token");

    expect(exposed.currentStepIndex.value).toBe(3);
    expect(exposed.totpMaterial.qrCodeUri).toBe("data:image/svg+xml;base64,resume");
    expect(sessionStorage.getItem("FIRST_ACTIVATION_CLEARANCE_TOKEN")).toBe("resume-clearance-1");
    expect(mockedBootstrapActivationTotp).toHaveBeenCalledWith("resume-clearance-1");
  });

  it("shows localhost hint when passkey rp.id does not match 127.0.0.1 origin", async () => {
    mockedFetchActivationContext.mockResolvedValue({
      displayName: "Aaron Activation",
      email: "aaron.first.activation@cregis.com",
      activationLinkStatus: "valid",
      currentStepIndex: 4,
      activationClearanceToken: "resume-clearance-1",
      passwordRuleSet: ["min_length_8", "require_uppercase", "require_lowercase", "require_number"],
      supportContactEntry: null,
    });
    mockedBootstrapActivationTotp.mockResolvedValue({
      qrCodeUri: "data:image/svg+xml;base64,resume",
      manualKey: "RESUMEMANUAL",
      currentStepIndex: 4,
    });
    mockedAcknowledgeActivationRecoveryCodes.mockResolvedValue({
      acknowledged: true,
      currentStepIndex: 5,
    });
    mockedFetchActivationPasskeyOptions.mockResolvedValue({
      passkeyRegistrationAttemptId: "attempt-1",
      registrationOptions: {
        publicKey: {
          rp: {
            id: "localhost",
            name: "Cregis Custody",
          },
        },
      },
      passkeyCapabilityHint: { available: true },
      currentStepIndex: 5,
    });

    const exposed = await mountSubject("/auth/first-activation?token=resume-token");
    exposed.recoveryAcknowledged.value = true;

    const originalLocation = window.location;
    Object.defineProperty(window, "location", {
      value: { ...originalLocation, hostname: "127.0.0.1" },
      configurable: true,
    });

    await exposed.acknowledgeRecovery();
    await flushPromises();

    expect(exposed.passkeyHint.value).toContain("localhost origin");
    expect(exposed.passkeyHintTone.value).toBe("warning");
  });

  it("maps browser invalid domain error to actionable passkey copy", async () => {
    mockedFetchActivationContext.mockResolvedValue({
      displayName: "Aaron Activation",
      email: "aaron.first.activation@cregis.com",
      activationLinkStatus: "valid",
      currentStepIndex: 5,
      activationClearanceToken: "resume-clearance-1",
      passwordRuleSet: ["min_length_8", "require_uppercase", "require_lowercase", "require_number"],
      supportContactEntry: null,
    });
    mockedBootstrapActivationTotp.mockResolvedValue({
      qrCodeUri: "data:image/svg+xml;base64,resume",
      manualKey: "RESUMEMANUAL",
      currentStepIndex: 5,
    });
    mockedFetchActivationPasskeyOptions.mockResolvedValue({
      passkeyRegistrationAttemptId: "attempt-1",
      registrationOptions: {
        publicKey: {
          challenge: "challenge-1",
          rp: {
            id: "localhost",
            name: "Cregis Admin",
          },
          user: {
            id: "user-1",
            name: "aaron.first.activation@cregis.com",
            displayName: "aaron.first.activation@cregis.com",
          },
        },
      },
      passkeyCapabilityHint: { available: true },
      currentStepIndex: 5,
    });
    mockedRunPasskeyRegistration.mockRejectedValue(new Error("SecurityError: This is an invalid domain."));

    const exposed = await mountSubject("/auth/first-activation?token=resume-token");

    await exposed.registerPasskey();
    await flushPromises();

    expect(exposed.passkeyState.value).toBe("failed");
    expect(exposed.inlineError.value).toContain("Use localhost");
  });

  it("maps backend passkey verification failure text to retry copy", async () => {
    mockedFetchActivationContext.mockResolvedValue({
      displayName: "Aaron Activation",
      email: "aaron.first.activation@cregis.com",
      activationLinkStatus: "valid",
      currentStepIndex: 5,
      activationClearanceToken: "resume-clearance-1",
      passwordRuleSet: ["min_length_8", "require_uppercase", "require_lowercase", "require_number"],
      supportContactEntry: null,
    });
    mockedBootstrapActivationTotp.mockResolvedValue({
      qrCodeUri: "data:image/svg+xml;base64,resume",
      manualKey: "RESUMEMANUAL",
      currentStepIndex: 5,
    });
    mockedFetchActivationPasskeyOptions.mockResolvedValue({
      passkeyRegistrationAttemptId: "attempt-1",
      registrationOptions: {
        publicKey: {
          challenge: "challenge-1",
          rp: {
            id: "localhost",
            name: "Cregis Admin",
          },
          user: {
            id: "user-1",
            name: "aaron.first.activation@cregis.com",
            displayName: "aaron.first.activation@cregis.com",
          },
        },
      },
      passkeyCapabilityHint: { available: true },
      currentStepIndex: 5,
    });
    mockedRunPasskeyRegistration.mockResolvedValue({
      id: "cred-1",
      rawId: "raw-1",
      type: "public-key",
      response: {
        clientDataJSON: "client",
        attestationObject: "att",
      },
    });
    mockedCompleteActivationPasskey.mockRejectedValue(new Error("PASSKEY_VERIFICATION_FAILED"));

    const exposed = await mountSubject("/auth/first-activation?token=resume-token");

    await exposed.registerPasskey();
    await flushPromises();

    expect(exposed.passkeyState.value).toBe("failed");
    expect(exposed.inlineError.value).toContain("could not be verified");
  });

  it("finalizes activation immediately after passkey success", async () => {
    const registrationOptions = {
      publicKey: {
        challenge: "challenge-1",
        rp: {
          id: "localhost",
          name: "Cregis Admin",
        },
        user: {
          id: "user-1",
          name: "aaron.first.activation@cregis.com",
          displayName: "aaron.first.activation@cregis.com",
        },
        pubKeyCredParams: [
          { type: "public-key", alg: -7 },
        ],
        authenticatorSelection: {
          residentKey: "required",
          userVerification: "required",
        },
      },
    };
    mockedFetchActivationContext.mockResolvedValue({
      displayName: "Aaron Activation",
      email: "aaron.first.activation@cregis.com",
      activationLinkStatus: "valid",
      currentStepIndex: 5,
      activationClearanceToken: "resume-clearance-1",
      passwordRuleSet: ["min_length_8", "require_uppercase", "require_lowercase", "require_number"],
      supportContactEntry: null,
    });
    mockedBootstrapActivationTotp.mockResolvedValue({
      qrCodeUri: "data:image/svg+xml;base64,resume",
      manualKey: "RESUMEMANUAL",
      currentStepIndex: 5,
    });
    mockedFetchActivationPasskeyOptions.mockResolvedValue({
      passkeyRegistrationAttemptId: "attempt-1",
      registrationOptions,
      passkeyCapabilityHint: { available: true },
      currentStepIndex: 5,
    });
    mockedRunPasskeyRegistration.mockResolvedValue({
      id: "cred-1",
      rawId: "raw-1",
      type: "public-key",
      response: {
        clientDataJSON: "client-1",
        attestationObject: "attestation-1",
      },
      deviceName: "Chrome",
    });
    mockedCompleteActivationPasskey.mockResolvedValue({
      passkeySetupState: "configured",
      currentStepIndex: 5,
    });
    mockedCompleteActivation.mockResolvedValue({
      activationCompleted: true,
      passkeySetupState: "configured",
      nextRoute: "internal_auth_entry",
      signInHint: "Continue to the formal sign-in entry with your new credentials.",
    });

    const exposed = await mountSubject("/auth/first-activation?token=resume-token");

    await exposed.registerPasskey();
    await flushPromises();

    expect(exposed.passkeyState.value).toBe("registered");
    expect(exposed.currentStepIndex.value).toBe(6);
    expect(exposed.completion.value?.activationCompleted).toBe(true);
    expect(sessionStorage.getItem("FIRST_ACTIVATION_TOKEN")).toBeNull();
    expect(mockedRunPasskeyRegistration).toHaveBeenCalledWith(
      registrationOptions,
      "aaron.first.activation@cregis.com",
    );
  });
});
