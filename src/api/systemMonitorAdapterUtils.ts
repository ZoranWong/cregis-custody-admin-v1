export function readRecordArray(raw: Record<string, unknown>, snakeKey: string, camelKey?: string): Record<string, unknown>[] {
  const value = raw[snakeKey] ?? (camelKey ? raw[camelKey] : undefined);
  return Array.isArray(value)
    ? value.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object" && !Array.isArray(item))
    : [];
}

export function readMaybeRecord(raw: Record<string, unknown>, snakeKey: string, camelKey?: string): Record<string, unknown> | null {
  const value = raw[snakeKey] ?? (camelKey ? raw[camelKey] : undefined);
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

export function readRecord(raw: Record<string, unknown>, snakeKey: string, camelKey?: string): Record<string, unknown> {
  return readMaybeRecord(raw, snakeKey, camelKey) ?? {};
}

export function readString(raw: Record<string, unknown>, snakeKey: string, camelKey?: string): string {
  const value = raw[snakeKey] ?? (camelKey ? raw[camelKey] : undefined);
  return value == null ? "" : String(value);
}

export function readNullableString(raw: Record<string, unknown>, snakeKey: string, camelKey?: string): string | null {
  const value = raw[snakeKey] ?? (camelKey ? raw[camelKey] : undefined);
  return value == null || value === "" ? null : String(value);
}

export function readNumber(raw: Record<string, unknown>, snakeKey: string, camelKey?: string): number {
  const value = raw[snakeKey] ?? (camelKey ? raw[camelKey] : undefined);
  return typeof value === "number" && Number.isFinite(value) ? value : Number(value) || 0;
}

export function readNullableNumber(raw: Record<string, unknown>, snakeKey: string, camelKey?: string): number | null {
  const value = raw[snakeKey] ?? (camelKey ? raw[camelKey] : undefined);
  if (value == null || value === "") {
    return null;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function readBoolean(raw: Record<string, unknown>, snakeKey: string, camelKey?: string): boolean {
  const value = raw[snakeKey] ?? (camelKey ? raw[camelKey] : undefined);
  return value === true || value === "true";
}
