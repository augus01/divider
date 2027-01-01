import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SetStateAction } from "react";
import { fetchTablePart, TABLE_PARTS, type TablePart } from "../api/bills";
import type { TableData } from "../domain/types";
import { failureMessage } from "@/shared/errors";
import { getLocale } from "@/shared/locale";
import { poll } from "@/shared/poll";

const TABLE_POLL_MS = 5000;

type Scope = { billId: string };
type Snapshot = {
  scope: Scope;
  data: Partial<TableData>;
  errors: Partial<Record<TablePart, string>>;
};

function complete(data: Partial<TableData>): TableData | null {
  return data.bill && data.members && data.receipts && data.items && data.claims ? data as TableData : null;
}

/** Última versión conocida de cada salida: al cambiar de pantalla se muestra de inmediato y se actualiza por detrás. */
const cache = new Map<string, TableData>();
const inFlight = new Map<string, Promise<string | null>>();
export const cachedTable = (billId: string) => cache.get(billId) ?? null;
export const clearTableCache = () => { cache.clear(); inFlight.clear(); };

/** Trae la salida antes de abrir una pantalla que la usa. Deduplica llamadas simultáneas y devuelve el error, si lo hubo. */
export function prefetchTable(billId: string): Promise<string | null> {
  const active = inFlight.get(billId);
  if (active) return active;
  const run = Promise.all(TABLE_PARTS.map(async (part) => [part, await fetchTablePart(part, billId)] as const))
    .then((results) => {
      const failed = results.map(([, { error }]) => error).find((error) => error !== null && error !== undefined);
      if (failed) {
        return failureMessage(
          failed,
          getLocale() === "en"
            ? "We could not load the outing. Please try again."
            : "No pudimos cargar la salida. Intenta de nuevo.",
        );
      }
      cache.set(billId, Object.fromEntries(results.map(([part, { data }]) => [part, data])) as TableData);
      return null;
    })
    .finally(() => { if (inFlight.get(billId) === run) inFlight.delete(billId); });
  inFlight.set(billId, run);
  return run;
}

/** Carga la salida y la mantiene al día con consultas periódicas. */
export function useTable(billId: string) {
  const scope = useMemo(() => ({ billId }), [billId]);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const activeReload = useRef<{ scope: Scope; load: () => Promise<void> } | null>(null);

  const reload = useCallback(async () => {
    if (activeReload.current?.scope === scope) await activeReload.current.load();
  }, [scope]);

  const setData = useCallback((update: SetStateAction<TableData | null>) => {
    setSnapshot((current) => {
      if (current?.scope !== scope) return current;
      const previous = complete(current.data);
      const next = typeof update === "function" ? update(previous) : update;
      return next === previous ? current : { ...current, data: next ?? {} };
    });
  }, [scope]);

  useEffect(() => {
    const { billId } = scope;
    const versions = { bill: 0, members: 0, receipts: 0, items: 0, claims: 0 };
    const controller = new AbortController();
    const seen: Partial<Record<TablePart, string>> = {};

    async function fetchPart<K extends TablePart>(part: K, signal: AbortSignal) {
      const version = ++versions[part];
      const { data, error } = await fetchTablePart(part, billId, signal);
      return { part, version, data, error };
    }

    async function refresh(signal: AbortSignal, force = false) {
      const results = await Promise.all(TABLE_PARTS.map((part) => fetchPart(part, signal)));
      if (signal.aborted) return false;
      const latest = results.filter(({ part, version }) => version === versions[part]);
      if (!latest.length) return true;
      const changed = new Set<TablePart>();
      for (const { part, data, error } of latest) {
        if (error) continue;
        const fingerprint = JSON.stringify(data);
        if (force || seen[part] !== fingerprint) changed.add(part);
        seen[part] = fingerprint;
      }

      setSnapshot((current) => {
        if (current?.scope !== scope) return current;
        const errors = { ...current.errors };
        const patch: Partial<TableData> = {};
        for (const { part, data, error } of latest) {
          if (error) {
            errors[part] = failureMessage(
              error,
              getLocale() === "en"
                ? "We could not refresh the outing. Please try again."
                : "No pudimos actualizar la salida. Intenta de nuevo.",
            );
          }
          else {
            delete errors[part];
            if (changed.has(part) && JSON.stringify(current.data[part]) !== JSON.stringify(data)) Object.assign(patch, { [part]: data });
          }
        }
        if (!Object.keys(patch).length && JSON.stringify(errors) === JSON.stringify(current.errors)) return current;
        return { scope, data: { ...current.data, ...patch }, errors };
      });
      const retries = latest.flatMap(({ error }) => error?.retryAfterMs ?? []);
      return retries.length ? Math.max(...retries) : latest.every(({ error }) => !error);
    }

    setSnapshot({ scope, data: cache.get(billId) ?? {}, errors: {} });
    activeReload.current = { scope, load: async () => { await refresh(controller.signal, true); } };
    const pendingPrefetch = !cache.has(billId) ? inFlight.get(billId) : undefined;
    const polling = poll(refresh, TABLE_POLL_MS, !pendingPrefetch);
    if (pendingPrefetch) {
      void pendingPrefetch.then((err) => {
        if (controller.signal.aborted) return;
        const loaded = cache.get(billId);
        if (loaded && !err) {
          for (const part of TABLE_PARTS) seen[part] = JSON.stringify(loaded[part]);
          setSnapshot({ scope, data: loaded, errors: {} });
        } else if (err) {
          setSnapshot((current) => (current?.scope === scope ? { ...current, errors: { ...current.errors, bill: err } } : current));
        }
      });
    }

    return () => {
      controller.abort();
      activeReload.current = null;
      polling.stop();
    };
  }, [scope]);

  const current = snapshot?.scope === scope ? snapshot : null;
  const data = current ? complete(current.data) : cachedTable(billId);

  useEffect(() => {
    if (data) cache.set(billId, data);
  }, [billId, data]);

  return {
    data,
    error: current ? TABLE_PARTS.map((part) => current.errors[part]).find((error) => error !== undefined) ?? null : null,
    reload,
    setData,
  };
}
