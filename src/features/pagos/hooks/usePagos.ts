import { useCallback, useEffect, useRef, useState } from "react";
import { failureMessage } from "@/shared/errors";
import { poll, pollFailure } from "@/shared/poll";
import { fetchPagos, savePayoutDetails, setTransferPaid } from "../api/pagos";
import type { MemberPayout, PayoutDetails } from "../domain/payout";
import type { Payment } from "../domain/payments";

const PAGOS_POLL_MS = 5000;

type Snapshot = { billId: string; details: MemberPayout[]; payments: Payment[] };

/** Datos de transferencia y pagos marcados de una mesa, al día con consultas periódicas. */
export function usePagos(billId: string, uid: string) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Una consulta que partió antes de un cambio propio trae datos viejos: se descarta.
  const writes = useRef(0);

  const load = useCallback(async (signal?: AbortSignal) => {
    const started = writes.current;
    const { data, error } = await fetchPagos(billId, signal);
    if (signal?.aborted || started !== writes.current) return true;
    setLoadError(error && failureMessage(error, "No pudimos cargar los pagos. Intenta de nuevo."));
    if (error) return pollFailure(error);
    setSnapshot({ billId, ...data });
    return true;
  }, [billId]);

  useEffect(() => {
    const polling = poll(load, PAGOS_POLL_MS);
    return polling.stop;
  }, [load]);

  const current = snapshot?.billId === billId ? snapshot : null;

  /** Guarda los datos propios. Devuelve el mensaje de error, si lo hubo. */
  async function saveDetails(details: PayoutDetails) {
    const { error } = await savePayoutDetails(billId, details);
    if (error) return failureMessage(error, "No pudimos guardar tus datos. Intenta de nuevo.");
    writes.current++;
    setSnapshot((s) => s && { ...s, details: [...s.details.filter((d) => d.user_id !== uid), { ...details, user_id: uid }] });
    await load();
    return null;
  }

  async function markPaid(to: string, paid: boolean) {
    if (busy) return;
    setBusy(true); setActionError(null);
    const { error } = await setTransferPaid(billId, to, paid);
    if (error) setActionError(failureMessage(error, "No pudimos guardar el pago. Intenta de nuevo."));
    else {
      writes.current++;
      const others = (list: Payment[]) => list.filter((p) => p.from_user !== uid || p.to_user !== to);
      setSnapshot((s) => s && { ...s, payments: [...others(s.payments), ...(paid ? [{ from_user: uid, to_user: to }] : [])] });
    }
    await load();
    setBusy(false);
  }

  return {
    loaded: current !== null, details: current?.details ?? [], payments: current?.payments ?? [],
    loadError, actionError, busy, reload: () => load(), saveDetails, markPaid,
  };
}

export type PagosModel = ReturnType<typeof usePagos>;
