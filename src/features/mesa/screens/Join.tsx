import { useState } from "react";
import { cachedTable, ensureSession, prefetchTable } from "@/features/cuenta";
import { errorMessage } from "@/shared/errors";
import { prefetchRounds } from "@/features/minijuegos";
import { storedName } from "@/shared/storedName";
import { joinBill } from "../api/mesa";
import { joinErrorMessage } from "../domain/errors";
import { go } from "@/shared/navigation";
import { Brand } from "@/components/Logo";

/** Entrar a una mesa con el código (o desde el QR, que trae el código en el link). */
export function Join({ code: inviteCode, onSession }: { code?: string; onSession: (uid: string) => void }) {
  const [manualCode, setManualCode] = useState("");
  const [name, setName] = useState(storedName.get());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function join() {
    const c = (inviteCode ?? manualCode).trim().toUpperCase();
    const n = name.trim();
    if (!c) return setError("Escribe el código de la salida.");
    if (!n) return setError("Escribe tu nombre.");
    setBusy(true); setError(null);
    storedName.set(n);
    try {
      onSession(await ensureSession());
      const { billId, error } = await joinBill(c, n);
      if (error) return setError(joinErrorMessage(error));
      await Promise.all([prefetchTable(billId), prefetchRounds(billId)]);
      // Una salida cerrada ya no se edita: quien llega con el código va directo al resumen.
      go(cachedTable(billId)?.bill.status === "closed" ? `/b/${billId}/resumen` : `/b/${billId}`);
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="app">
      <header className="topbar"><Brand /></header>
      <form className="stack" style={{ gap: 20, marginTop: 24 }} onSubmit={(e) => { e.preventDefault(); void join(); }}>
        <div>
          <p className="eyebrow" style={{ marginBottom: 8 }}>{inviteCode ? `Código ${inviteCode.toUpperCase()}` : "Tengo un código"}</p>
          <h1 className="h-screen">Súmate a la salida</h1>
          <p className="lede" style={{ marginTop: 10, fontSize: 15 }}>Solo necesitas tu nombre, sin registrarte.</p>
        </div>
        {!inviteCode && (
          <label className="field-label">
            <span className="eyebrow">Código</span>
            <input className="field mono" value={manualCode} maxLength={8} placeholder="4F2K9A" autoCapitalize="characters" autoComplete="off"
              style={{ fontSize: 22, letterSpacing: ".08em" }} onChange={(e) => setManualCode(e.target.value.toUpperCase())} />
          </label>
        )}
        <label className="field-label">
          <span className="eyebrow">Tu nombre</span>
          <input className="field" autoFocus={!!inviteCode} value={name} maxLength={40} placeholder="Ej: Cata" autoComplete="given-name"
            onChange={(e) => setName(e.target.value)} />
        </label>
        {error && <div className="error" role="alert">{error}</div>}
        <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
          {busy && <span className="spinner" />} Entrar
        </button>
      </form>
    </main>
  );
}
