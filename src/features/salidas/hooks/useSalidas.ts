import { useEffect, useState } from "react";
import { computeSplit, prefetchTable, type Bill } from "@/features/cuenta";
import { prefetchRounds } from "@/features/minijuegos";
import { prefetchPagos } from "@/features/pagos";
import { getLocale } from "@/shared/locale";
import { fetchOpenTables, fetchOutings } from "../api/salidas";
import { SALIDAS_COPY } from "../domain/copy";

export type Salida = {
  billId: string;
  code: string;
  merchant: string | null;
  status: Bill["status"];
  total: number | null;
  currency: string;
  /** closed_at si está cerrada; si no, created_at. */
  date: string;
  people: number;
  isHost: boolean;
  isDemo: boolean;
  /** Lo que pagó (salida cerrada). */
  amountDue: number | null;
  /** Solo salidas abiertas: avance en vivo. */
  live?: { myPart: number; owned: number; items: number; pct: number };
};

/** Salidas del usuario: abiertas primero, luego de la más reciente a la más antigua. Sin borradores. */
export function useSalidas(uid: string | null) {
  const [salidas, setSalidas] = useState<Salida[]>([]);
  const [status, setStatus] = useState<"loading" | "loaded" | "error">("loading");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!uid) return;
    let alive = true;
    setStatus("loading");
    setErrorMessage(null);
    void (async () => {
      const { data: rows, error } = await fetchOutings(uid);
      if (error || !rows) {
        if (alive) {
          setSalidas([]);
          setErrorMessage(error ?? SALIDAS_COPY[getLocale()].loadError);
          setStatus("error");
        }
        return;
      }

      const list: Salida[] = rows.map(({ bill, is_host, amount_due }) => ({
        billId: bill.id, code: bill.code, merchant: bill.merchant, status: bill.status, total: bill.total,
        currency: bill.currency, date: bill.closed_at ?? bill.created_at, people: bill.members.length || 1,
        isHost: is_host, isDemo: Boolean(bill.is_demo), amountDue: amount_due,
      }));

      // Salidas abiertas: calcular "Tu parte" y el avance con la misma lógica de la salida.
      const open = list.filter((s) => s.status !== "closed");
      const tables = open.length ? await fetchOpenTables(open.map((s) => s.billId)) : null;
      if (tables) {
        for (const s of open) {
          const ofBill = (row: { bill_id: string }) => row.bill_id === s.billId;
          const split = computeSplit(
            tables.items.filter(ofBill), tables.claims.filter(ofBill), tables.members.filter(ofBill), tables.receipts.filter(ofBill),
          );
          s.live = {
            myPart: split.owed[uid] ?? 0,
            owned: split.ownedCount,
            items: split.itemCount,
            pct: split.tableTotal ? Math.min(100, (split.assigned / split.tableTotal) * 100) : 0,
          };
        }
      }

      list.sort((a, b) => Number(a.status === "closed") - Number(b.status === "closed"));
      if (!alive) return;
      setSalidas(list);
      setStatus("loaded");
      // Las salidas en curso se abren sin espera.
      for (const s of open.slice(0, 3)) { void prefetchTable(s.billId); void prefetchRounds(s.billId); void prefetchPagos(s.billId); }
    })();
    return () => { alive = false; };
  }, [uid, attempt]);

  return {
    salidas: uid ? salidas : [],
    loading: uid !== null && status === "loading",
    error: uid !== null && status === "error" ? (errorMessage ?? SALIDAS_COPY[getLocale()].loadError) : null,
    retry: () => setAttempt((n) => n + 1),
    removeSalida: (billId: string) => setSalidas((list) => list.filter((s) => s.billId !== billId)),
  };
}
