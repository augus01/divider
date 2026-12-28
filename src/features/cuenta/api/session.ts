import { failureMessage } from "@/shared/errors";
import { envMissing, supabase } from "@/infrastructure/supabase";

/** Garantiza una sesión anónima. Devuelve el user id. */
export async function ensureSession(): Promise<string> {
  if (envMissing) throw new Error("La app no está conectada a Supabase todavía. Intenta de nuevo en un momento.");
  const { data } = await supabase.auth.getSession();
  if (data.session) return data.session.user.id;
  const { data: anon, error } = await supabase.auth.signInAnonymously();
  if (error || !anon.user) {
    throw new Error(
      error?.message?.includes("Anonymous")
        ? "El login anónimo está desactivado en Supabase (Authentication → Sign In / Providers)."
        : failureMessage(error ?? { message: "" }, "No pudimos iniciar tu sesión. Intenta de nuevo."),
    );
  }
  return anon.user.id;
}
