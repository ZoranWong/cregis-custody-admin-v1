import { ref } from "vue";
import { defineStore } from "pinia";

const ACTIVATION_TOKEN_STORAGE_KEY = "FIRST_ACTIVATION_TOKEN";
const ACTIVATION_CLEARANCE_TOKEN_STORAGE_KEY = "FIRST_ACTIVATION_CLEARANCE_TOKEN";

function loadPersistedActivationToken(): string {
  try {
    return sessionStorage.getItem(ACTIVATION_TOKEN_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

function loadPersistedActivationClearanceToken(): string {
  try {
    return sessionStorage.getItem(ACTIVATION_CLEARANCE_TOKEN_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

export const useFirstActivationStore = defineStore("firstActivation", () => {
  const activationToken = ref(loadPersistedActivationToken());
  const activationClearanceToken = ref(loadPersistedActivationClearanceToken());

  function setActivationToken(value: string): void {
    activationToken.value = value;
    sessionStorage.setItem(ACTIVATION_TOKEN_STORAGE_KEY, value);
  }

  function setActivationClearanceToken(value: string): void {
    activationClearanceToken.value = value;
    sessionStorage.setItem(ACTIVATION_CLEARANCE_TOKEN_STORAGE_KEY, value);
  }

  function clearActivationClearanceToken(): void {
    activationClearanceToken.value = "";
    sessionStorage.removeItem(ACTIVATION_CLEARANCE_TOKEN_STORAGE_KEY);
  }

  function clearActivationToken(): void {
    activationToken.value = "";
    sessionStorage.removeItem(ACTIVATION_TOKEN_STORAGE_KEY);
    clearActivationClearanceToken();
  }

  function rehydrate(): void {
    activationToken.value = loadPersistedActivationToken();
    activationClearanceToken.value = loadPersistedActivationClearanceToken();
  }

  return {
    activationToken,
    activationClearanceToken,
    setActivationToken,
    setActivationClearanceToken,
    clearActivationClearanceToken,
    clearActivationToken,
    rehydrate,
  };
});
