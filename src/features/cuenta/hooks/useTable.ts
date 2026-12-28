import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SetStateAction } from "react";
import { fetchTablePart, subscribeToTable, TABLE_PARTS, type TablePart } from "../api/bills";
import type { TableData } from "../domain/types";
import { failureMessage } from "@/shared/errors";

const BATCH_WINDOW_MS = 50;

type Scope = { billId: string };
type Snapshot = {
  scope: Scope;
  data: Partial<TableData>;
  errors: Partial<Record<TablePart, string>>;
};

function complete(data: Partial<TableData>): TableData | null {
  return data.bill && data.members && data.receipts && data.items && data.claims ? data as TableData : null;
}

/** Última versión conocida de cada mesa: al cambiar de pantalla se muestra de inmediato y se actualiza por detrás. */
const cache = new Map<string, TableData>();
export const cachedTable = (billId: string) => cache.get(billId) ?? null;
export const clearTableCache = () => cache.clear();

/** Trae la mesa antes de abrir una pantalla que la usa. Devuelve el mensaje de error, si lo hubo. */
export async function prefetchTable(billId: string): Promise<string | null> {
  const results = await Promise.all(TABLE_PARTS.map(async (part) => [part, await fetchTablePart(part, billId)] as const));
  const failed = results.map(([, { error }]) => error).find((error) => error !== null && error !== undefined);
  if (failed) return failureMessage(failed, "No pudimos cargar la salida. Intenta de nuevo.");
  cache.set(billId, Object.fromEntries(results.map(([part, { data }]) => [part, data])) as TableData);
  return null;
}

/** Carga la mesa y la mantiene al día con Realtime (boletas, ítems, reclamos, miembros y cuenta). */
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
    const pending = new Set<TablePart>();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let disposed = false;

    async function fetchPart<K extends TablePart>(part: K) {
      const version = ++versions[part];
      const { data, error } = await fetchTablePart(part, billId);
      return { part, version, data, error };
    }

    async function refresh(requested: Iterable<TablePart>) {
      const results = await Promise.all(Array.from(requested, fetchPart));
      if (disposed) return;
      const latest = results.filter(({ part, version }) => version === versions[part]);
      if (!latest.length) return;

      setSnapshot((current) => {
        if (current?.scope !== scope) return current;
        const errors = { ...current.errors };
        const patch: Partial<TableData> = {};
        for (const { part, data, error } of latest) {
          if (error) errors[part] = failureMessage(error, "No pudimos actualizar la salida. Intenta de nuevo.");
          else {
            delete errors[part];
            Object.assign(patch, { [part]: data });
          }
        }
        return { scope, data: { ...current.data, ...patch }, errors };
      });
    }

    function enqueue(...changed: TablePart[]) {
      if (disposed) return;
      changed.forEach((part) => pending.add(part));
      if (timer !== undefined) return;
      timer = setTimeout(() => {
        timer = undefined;
        void refresh(pending);
        pending.clear();
      }, BATCH_WINDOW_MS);
    }

    function load() {
      clearTimeout(timer);
      timer = undefined;
      pending.clear();
      return refresh(TABLE_PARTS);
    }

    setSnapshot({ scope, data: cache.get(billId) ?? {}, errors: {} });
    activeReload.current = { scope, load };
    void load();

    const unsubscribe = subscribeToTable(billId, enqueue);

    return () => {
      disposed = true;
      clearTimeout(timer);
      activeReload.current = null;
      unsubscribe();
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
