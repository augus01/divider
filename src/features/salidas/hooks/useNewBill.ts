import { useRef, useState } from "react";
import { loadDemoReceipt } from "@/features/boletas";
import { createBill, ensureSession } from "@/features/cuenta";
import { errorMessage } from "@/shared/errors";
import { go } from "@/shared/navigation";

/** Crea una mesa y abre su primera boleta; con `demo`, carga una de ejemplo. */
export function useNewBill(onSession: (uid: string) => void) {
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState<string | null>(null);

  async function create(name: string, demo: boolean) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true); setError(null);
    try {
      const uid = await ensureSession();
      const id = await createBill(name, demo);
      if (demo) await loadDemoReceipt(id);
      onSession(uid);
      go(`/b/${id}/${demo ? "division" : "boleta"}`);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  return { busy, error, setError, create };
}
