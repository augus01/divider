import { rpc } from "@/infrastructure/http";
import { failureMessage } from "@/shared/errors";
import { getLocale } from "@/shared/locale";
import { SALIDAS_COPY } from "../domain/copy";

/** Crea (o reutiliza) el perfil de prueba con un grupo y salidas demo activas y cerradas. */
export async function createDemoProfile(hostName: string): Promise<void> {
  const { error } = await rpc("create_demo_profile", { p_host_name: hostName });
  if (error) throw new Error(failureMessage(error, SALIDAS_COPY[getLocale()].demoError));
}
