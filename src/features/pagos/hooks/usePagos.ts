import { useCallback, useEffect, useRef, useState } from "react";
import { failureMessage } from "@/shared/errors";
import { getLocale } from "@/shared/locale";
import { poll, pollFailure } from "@/shared/poll";
import { fetchPagos, savePayoutDetails, setTransferPaid } from "../api/pagos";
import { PAGOS_COPY } from "../domain/copy";
import type { MemberPayout, PayoutDetails } from "../domain/payout";
import type { Payment } from "../domain/payments";

const PAGOS_POLL_MS = 5000;

type PagosData = { details: MemberPayout[]; payments: Payment[] };
type Snapshot = { billId: string } & PagosData;

/** Últimos pagos conocidos de cada mesa: al cambiar de pestaña Resumen abre al instante. */
const cache = new Map<string, PagosData>();

/** Precarga datos de transferencia y pagos marcados para que Resumen abra sin espera. */
export async function prefetchPagos(billId: string) {
  const { data, error } = await fetchPagos(billId);
  if (!error) cache.set(billId, data);
}

/** Datos de transferencia y pagos marcados de una mesa, al día con consultas periódicas. */
export function usePagos(billId: string, uid: string) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(() => {
    const known = cache.get(billId);
    return known ? { billId, ...known } : null;
  });
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Una consulta que partió antes de un cambio propio trae datos viejos: se descarta.
  const writes = useRef(0);

  const load = useCallback(async (signal?: AbortSignal) => {
    const started = writes.current;
    const { data, error } = await fetchPagos(billId, signal);
    if (signal?.aborted || started !== writes.current) return true;
    setLoadError(error && failureMessage(error, PAGOS_COPY[getLocale()].loadError));
    if (error) return pollFailure(error);
    cache.set(billId, data);
    setSnapshot({ billId, ...data });
    return true;
  }, [billId]);

  useEffect(() => {
    const known = cache.get(billId);
    if (known) setSnapshot({ billId, ...known });
    const polling = poll(load, PAGOS_POLL_MS);
    return polling.stop;
  }, [billId, load]);

  const cached = cache.get(billId);
  const current = snapshot?.billId === billId ? snapshot : cached ? { billId, ...cached } : null;

  /** Guarda los datos propios. Devuelve el mensaje de error, si lo hubo. */
  async function saveDetails(details: PayoutDetails) {
    const { error } = await savePayoutDetails(billId, details);
    if (error) return failureMessage(error, PAGOS_COPY[getLocale()].saveError);
    writes.current++;
    setSnapshot((s) => {
      if (!s) return s;
      const next = { ...s, details: [...s.details.filter((d) => d.user_id !== uid), { ...details, user_id: uid }] };
      cache.set(billId, { details: next.details, payments: next.payments });
      return next;
    });
    await load();
    return null;
  }

  async function markPaid(to: string, paid: boolean) {
    if (busy) return;
    setBusy(true); setActionError(null);
    const { error } = await setTransferPaid(billId, to, paid);
    if (error) setActionError(failureMessage(error, PAGOS_COPY[getLocale()].markPaidError));
    else {
      writes.current++;
      const others = (list: Payment[]) => list.filter((p) => p.from_user !== uid || p.to_user !== to);
      setSnapshot((s) => {
        if (!s) return s;
        const next = { ...s, payments: [...others(s.payments), ...(paid ? [{ from_user: uid, to_user: to }] : [])] };
        cache.set(billId, { details: next.details, payments: next.payments });
        return next;
      });
    }
    await load();
    setBusy(false);
  }

  const reload = useCallback(() => load(), [load]);

  return {
    loaded: current !== null, details: current?.details ?? [], payments: current?.payments ?? [],
    loadError, actionError, busy, reload, saveDetails, markPaid,
  };
}

export type PagosModel = ReturnType<typeof usePagos>;
