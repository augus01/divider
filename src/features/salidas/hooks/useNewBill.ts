import { useRef, useState } from "react";
import { createBill, ensureSession } from "@/features/cuenta";
import { isDemoLocation } from "@/shared/demo";
import { errorMessage } from "@/shared/errors";
import { go } from "@/shared/navigation";

/** Crea una salida y abre su primera boleta; en /demo la marca como demo. */
export function useNewBill(onSession: (uid: string) => void) {
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState<string | null>(null);

  async function create(name: string) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true); setError(null);
    try {
      const uid = await ensureSession();
      onSession(uid);
      const id = await createBill(name, isDemoLocation());
      go(`/b/${id}/boleta`);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  return { busy, error, setError, create };
}
