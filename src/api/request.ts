import { AUTH_STORAGE_KEY, MFA_STORAGE_KEY } from "@/stores/keys";

const ADMIN_API_BASE = import.meta.env.VITE_ADMIN_API_BASE || "/admin";

export class ApiError extends Error {
  status: number;
  code?: number | string;
  payload?: unknown;

  constructor(message: string, status: number, code?: number | string, payload?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.payload = payload;
  }
}

type RequestMethod = "GET" | "POST" | "PUT";

interface RequestOptions {
  method?: RequestMethod;
  auth?: boolean;
  body?: unknown;
  includeMeta?: boolean;
}

interface ResponseEnvelope<T> {
  code?: number | string;
  data?: T;
  msg?: string;
  message?: string;
  semantic_code?: string;
  semanticCode?: string;
}

function getPersistedToken(): string {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as { token?: string }) : null;
    return parsed?.token || "";
  } catch {
    return "";
  }
}

function clearPersistedAuth(): void {
  localStorage.removeItem(AUTH_STORAGE_KEY);
  localStorage.removeItem(MFA_STORAGE_KEY);
}

async function parseJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) {
    return null;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function extractError(payload: unknown, status: number): ApiError {
  if (typeof payload === "string" && payload.trim()) {
    return new ApiError(payload, status, undefined, payload);
  }
  if (payload && typeof payload === "object") {
    const envelope = payload as ResponseEnvelope<unknown>;
    return new ApiError(envelope.msg || envelope.message || `Request failed with status ${status}`, status, envelope.code, payload);
  }
  return new ApiError(`Request failed with status ${status}`, status);
}

function readSemanticCode(payload: unknown): string {
  if (!payload || typeof payload !== "object") {
    return "";
  }
  const record = payload as Record<string, unknown>;
  if (typeof record.semantic_code === "string") {
    return record.semantic_code;
  }
  if (typeof record.semanticCode === "string") {
    return record.semanticCode;
  }
  const data = record.data;
  if (data && typeof data === "object") {
    return readSemanticCode(data);
  }
  return "";
}

function shouldClearAuth(response: Response, payload: unknown): boolean {
  if (response.status === 401) {
    return true;
  }
  if (response.status !== 403) {
    return false;
  }
  return readSemanticCode(payload) === "session_expired_or_missing";
}

export async function apiRequest<T>(path: string, options: RequestOptions & { includeMeta: true }): Promise<{ data: T; headers: Headers }>;
export async function apiRequest<T>(path: string, options?: RequestOptions): Promise<T>;
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T | { data: T; headers: Headers }> {
  const headers: HeadersInit = {
    "Content-Type": "application/json",
    Accept: "application/json"
  };
  if (options.auth !== false) {
    const token = getPersistedToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }
  const response = await fetch(`${ADMIN_API_BASE}${path}`, {
    method: options.method || "GET",
    headers,
    body: options.body == null ? undefined : JSON.stringify(options.body)
  });
  const payload = await parseJson(response);
  const envelope = payload && typeof payload === "object" ? (payload as ResponseEnvelope<T>) : null;
  const code = envelope?.code;
  const success = response.ok && (code == null || code === 0 || code === 200);
  if (!success) {
    if (shouldClearAuth(response, payload)) {
      clearPersistedAuth();
    }
    throw extractError(payload, response.status);
  }
  const data = envelope && Object.prototype.hasOwnProperty.call(envelope, "data") ? (envelope.data as T) : (payload as T);
  if (options.includeMeta) {
    return {
      data,
      headers: response.headers
    };
  }
  return data;
}
