import { useRef, useState } from "react";
import { createBill, ensureSession } from "@/features/cuenta";
import { errorMessage } from "@/shared/errors";
import { go } from "@/shared/navigation";
import { createDemoProfile } from "../api/demoProfile";

/** Crea una salida y abre su primera boleta; con `demo`, prepara el perfil de prueba y abre Mis salidas. */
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
      onSession(uid);
      if (demo) {
        await createDemoProfile(name);
        if (location.hash === "#/salidas") location.reload();
        else go("/salidas");
        return;
      }
      const id = await createBill(name);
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
