import { isDemoLocation } from "@/shared/demo";

export type ApiError = { message: string; code?: string; details?: string; status?: number; retryAfterMs?: number };
type Result<T> = { data: T; error: null } | { data: null; error: ApiError };

function retryAfterMs(header: string | null) {
  if (!header) return undefined;
  const ms = /^\d+$/.test(header) ? Number(header) * 1000 : Date.parse(header) - Date.now();
  return Number.isFinite(ms) ? Math.min(Math.max(ms, 0), 2_147_483_647) : undefined;
}

async function request<T>(path: string, init?: RequestInit, binary = false): Promise<Result<T>> {
  try {
    const baseHeaders = init?.headers as Record<string, string> | undefined;
    const headers = isDemoLocation() ? { "X-Divider-Demo": "1", ...baseHeaders } : baseHeaders;
    const response = await fetch(`/api/${path}`, {
      ...init,
      ...(headers ? { headers } : {}),
      credentials: "same-origin",
    });
    if (!response.ok) {
      const body = await response.json().catch(() => null) as (Partial<ApiError> & { error?: string }) | null;
      return { data: null, error: {
        message: body?.message ?? body?.error ?? response.statusText,
        code: body?.code, details: body?.details, status: response.status,
        ...(response.status === 429 ? { retryAfterMs: retryAfterMs(response.headers.get("retry-after")) } : {}),
      } };
    }
    const data = binary ? await response.blob() : await response.text().then((body) => body ? JSON.parse(body) : null);
    return { data: data as T, error: null };
  } catch (error) {
    return { data: null, error: { message: error instanceof Error ? error.message : String(error) } };
  }
}

export const api = request;
export const photo = (path: string) => request<Blob>(path, undefined, true);
export const readRows = <T>(table: string, query: Record<string, string>, signal?: AbortSignal) =>
  request<T[]>(`data/${table}?${new URLSearchParams(query)}`, { signal });
export const rpc = <T = null>(name: string, body: object, signal?: AbortSignal) =>
  writeData<T>(`rpc/${name}`, body, signal);
export const writeData = <T = null>(path: string, body: object, signal?: AbortSignal) =>
  request<T>(`data/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal });
export const deleteRows = (table: string, query: Record<string, string>) =>
  request<null>(`data/${table}?${new URLSearchParams(query)}`, { method: "DELETE" });
