import { useRef, useState } from "react";
import { ensureSession, prefetchTable } from "@/features/cuenta";
import { prefetchRounds } from "@/features/minijuegos";
import { errorMessage } from "@/shared/errors";
import { go } from "@/shared/navigation";
import { storedName } from "@/shared/storedName";
import { joinBill, viewClosedBill } from "../api/salida";
import { joinErrorMessage } from "../domain/errors";

/** Entra a una salida con su código; si ya está cerrada, abre su resumen. */
export function useJoinBill(onSession: (uid: string) => void) {
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState<string | null>(null);

  async function join(code: string, name: string) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true); setError(null);
    storedName.set(name);
    try {
      onSession(await ensureSession());
      const { billId, error: joinError } = await joinBill(code, name);
      if (joinError) {
        const closedId = joinError.message.includes("not found") ? await viewClosedBill(code) : null;
        if (!closedId) return setError(joinErrorMessage(joinError));
        await prefetchTable(closedId);
        return go(`/b/${closedId}/resumen`);
      }
      await Promise.all([prefetchTable(billId), prefetchRounds(billId)]);
      go(`/b/${billId}`);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  return { busy, error, setError, join };
}
