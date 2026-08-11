import { computed, ref } from "vue";
import { defineStore } from "pinia";
import type { AuthenticatedSession } from "@/types/models";
import { AUTH_STORAGE_KEY } from "@/stores/keys";

function loadPersistedSession(): AuthenticatedSession | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AuthenticatedSession) : null;
  } catch {
    return null;
  }
}

export const useSessionStore = defineStore("session", () => {
  const session = ref<AuthenticatedSession | null>(loadPersistedSession());

  const isAuthenticated = computed(() => !!session.value?.token && !!session.value?.mfa?.verified);

  function setSession(value: AuthenticatedSession): void {
    session.value = value;
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(value));
  }

  function clearSession(): void {
    session.value = null;
    localStorage.removeItem(AUTH_STORAGE_KEY);
  }

  function rehydrate(): void {
    session.value = loadPersistedSession();
  }

  return {
    session,
    isAuthenticated,
    setSession,
    clearSession,
    rehydrate
  };
});
