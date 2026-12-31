import { useRef, useState } from "react";
import { Brand } from "@/components/Logo";
import { ensureSession } from "@/features/cuenta";
import { failureMessage } from "@/shared/errors";
import { go } from "@/shared/navigation";
import { storedName } from "@/shared/storedName";
import { joinGroup } from "../api/grupos";

export function JoinGroup({ code: initialCode = "", onSession }: { code?: string; onSession: (uid: string) => void }) {
  const [code, setCode] = useState(initialCode.toUpperCase());
  const [name, setName] = useState(() => storedName.get());
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const cleanCode = code.trim().toUpperCase();
    const cleanName = name.trim();
    if (!cleanCode || !cleanName || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      const uid = await ensureSession();
      onSession(uid);
      storedName.set(cleanName);
      const { data, error: reqError } = await joinGroup(cleanCode, cleanName);
      if (reqError || !data) {
        setError(
          reqError?.message === "group not found"
            ? "No encontramos un grupo con ese código."
            : failureMessage(reqError ?? { message: "" }, "No pudimos sumarte al grupo. Intenta de nuevo."),
        );
        return;
      }
      go(`/grupos/${data.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos sumarte al grupo. Intenta de nuevo.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  return (
    <main className="app">
      <header className="topbar">
        <Brand />
        <a href="#/salidas" className="btn btn-ghost btn-sm">Mis salidas</a>
      </header>
      <div style={{ marginTop: 8 }}>
        <p className="eyebrow">Grupo recurrente</p>
        <h1 className="h-screen" style={{ marginTop: 8 }}>Entrar al grupo</h1>
        <p className="lede" style={{ marginTop: 10 }}>
          Te sumas una sola vez con tu sesión de invitado y verás las salidas del grupo directo en Mis salidas.
        </p>
      </div>
      <form className="stack" style={{ gap: 14, marginTop: 8 }} onSubmit={(e) => { void submit(e); }}>
        {!initialCode && (
          <label className="field-label">
            <span className="eyebrow">Código del grupo</span>
            <input
              className="field mono"
              type="text"
              maxLength={8}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="Ej. A1B2C3"
              required
            />
          </label>
        )}
        <label className="field-label">
          <span className="eyebrow">Tu nombre</span>
          <input
            className="field"
            type="text"
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej. Cata"
            required
          />
        </label>
        {error && <div className="error" role="alert">{error}</div>}
        <button
          type="submit"
          className="btn btn-primary btn-block"
          disabled={busy || !code.trim() || !name.trim()}
        >
          {busy ? "Entrando…" : "Entrar al grupo"}
        </button>
      </form>
    </main>
  );
}
