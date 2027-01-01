import { useRef, useState } from "react";
import { LanguageToggle } from "@/components/LanguageToggle";
import { Brand } from "@/components/Logo";
import { ensureSession } from "@/features/cuenta";
import { errorMessage } from "@/shared/errors";
import { setLocale } from "@/shared/locale";
import { go } from "@/shared/navigation";
import { storedName } from "@/shared/storedName";
import { useLocale } from "@/shared/useLocale";
import { createDemoProfile } from "../api/demoProfile";
import { SALIDAS_COPY } from "../domain/copy";

/** Pide el nombre con la copy actual y crea el perfil demo en la sesión de demo. */
export function DemoEntry({ onSession }: { onSession: (uid: string) => void }) {
  const locale = useLocale();
  const t = SALIDAS_COPY[locale];
  const [name, setName] = useState(() => storedName.get());
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    const cleanName = name.trim();
    if (busyRef.current) return;
    if (!cleanName) return setError(t.nameRequired);
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      storedName.set(cleanName);
      const uid = await ensureSession();
      await createDemoProfile(cleanName);
      onSession(uid);
      go("/salidas");
    } catch (e) {
      setError(errorMessage(e));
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
      <form className="stack" style={{ gap: 20, marginTop: 24 }} onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <div>
          <h1 className="h-screen">{t.askTitle}</h1>
          <p className="lede" style={{ marginTop: 10, fontSize: 15 }}>{t.askSubtitle}</p>
        </div>
        <label className="field-label">
          <span className="eyebrow">{t.yourName}</span>
          <input className="field" autoFocus value={name} maxLength={40} placeholder={t.namePlaceholder} autoComplete="given-name"
            onChange={(e) => setName(e.target.value)} />
        </label>
        {error && <div className="error" role="alert">{error}</div>}
        <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
          {busy && <span className="spinner" />} {t.continueBtn}
        </button>
      </form>
    </main>
  );
}
