import { useRef, useState } from "react";
import { LanguageToggle } from "@/components/LanguageToggle";
import { Brand } from "@/components/Logo";
import { ensureSession, prefetchTable } from "@/features/cuenta";
import { prefetchRounds } from "@/features/minijuegos";
import { errorMessage } from "@/shared/errors";
import { setLocale } from "@/shared/locale";
import { go } from "@/shared/navigation";
import { storedName } from "@/shared/storedName";
import { useLocale } from "@/shared/useLocale";
import { joinBill, viewClosedBill } from "../api/mesa";
import { MESA_COPY } from "../domain/copy";
import { joinErrorMessage } from "../domain/errors";

/** Entrar a una mesa con el código (o desde el QR, que trae el código en el link). */
export function Join({ code: inviteCode, onSession }: { code?: string; onSession: (uid: string) => void }) {
  const locale = useLocale();
  const t = MESA_COPY[locale];
  const [manualCode, setManualCode] = useState("");
  const [name, setName] = useState(storedName.get());
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState<string | null>(null);

  async function join() {
    if (busyRef.current) return;
    const c = (inviteCode ?? manualCode).trim().toUpperCase();
    const n = name.trim();
    if (!c) return setError(t.enterCodeRequired);
    if (!n) return setError(t.enterNameRequired);
    busyRef.current = true;
    setBusy(true); setError(null);
    storedName.set(n);
    try {
      onSession(await ensureSession());
      const { billId, error } = await joinBill(c, n);
      if (error) {
        const closedId = error.message.includes("not found") ? await viewClosedBill(c) : null;
        if (!closedId) return setError(joinErrorMessage(error));
        await prefetchTable(closedId);
        return go(`/b/${closedId}/resumen`);
      }
      await Promise.all([prefetchTable(billId), prefetchRounds(billId)]);
      go(`/b/${billId}`);
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  return (
    <main className="app">
      <header className="topbar">
        <Brand />
        <LanguageToggle locale={locale} onChange={setLocale} />
      </header>
      <form className="stack" style={{ gap: 20, marginTop: 24 }} onSubmit={(e) => { e.preventDefault(); void join(); }}>
        <div>
          <p className="eyebrow" style={{ marginBottom: 8 }}>{inviteCode ? t.codeEyebrow(inviteCode.toUpperCase()) : t.haveCode}</p>
          <h1 className="h-screen">{t.joinTitle}</h1>
          <p className="lede" style={{ marginTop: 10, fontSize: 15 }}>{t.joinSubtitle}</p>
        </div>
        {!inviteCode && (
          <label className="field-label">
            <span className="eyebrow">{t.codeLabel}</span>
            <input className="field mono" value={manualCode} maxLength={8} placeholder="4F2K9A" autoCapitalize="characters" autoComplete="off"
              style={{ fontSize: 22, letterSpacing: ".08em" }} onChange={(e) => setManualCode(e.target.value.toUpperCase())} />
          </label>
        )}
        <label className="field-label">
          <span className="eyebrow">{t.yourNameLabel}</span>
          <input className="field" autoFocus={!!inviteCode} value={name} maxLength={40} placeholder={t.namePlaceholder} autoComplete="given-name"
            onChange={(e) => setName(e.target.value)} />
        </label>
        {error && <div className="error" role="alert">{error}</div>}
        <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
          {busy && <span className="spinner" />} {t.joinBtn}
        </button>
      </form>
    </main>
  );
}
