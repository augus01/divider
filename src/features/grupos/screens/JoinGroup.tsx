import { useRef, useState } from "react";
import { LanguageToggle } from "@/components/LanguageToggle";
import { Brand } from "@/components/Logo";
import { ensureSession } from "@/features/cuenta";
import { failureMessage } from "@/shared/errors";
import { setLocale } from "@/shared/locale";
import { appHref, go } from "@/shared/navigation";
import { storedName } from "@/shared/storedName";
import { useLocale } from "@/shared/useLocale";
import { joinGroup } from "../api/grupos";
import { GRUPOS_COPY } from "../domain/copy";

export function JoinGroup({ code: initialCode = "", onSession }: { code?: string; onSession: (uid: string) => void }) {
  const locale = useLocale();
  const t = GRUPOS_COPY[locale];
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
            ? t.groupNotFound
            : failureMessage(reqError ?? { message: "" }, t.joinError),
        );
        return;
      }
      go(`/grupos/${data.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.joinError);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  return (
    <main className="app">
      <header className="topbar">
        <Brand />
        <div className="topbar-right">
          <a href={appHref("/salidas")} className="btn btn-ghost btn-sm">{t.myOutings}</a>
          <LanguageToggle locale={locale} onChange={setLocale} />
        </div>
      </header>
      <div style={{ marginTop: 8 }}>
        <p className="eyebrow">{t.recurringEyebrow}</p>
        <h1 className="h-screen" style={{ marginTop: 8 }}>{t.joinTitle}</h1>
        <p className="lede" style={{ marginTop: 10 }}>{t.joinLede}</p>
      </div>
      <form className="stack" style={{ gap: 14, marginTop: 8 }} onSubmit={(e) => { void submit(e); }}>
        {!initialCode && (
          <label className="field-label">
            <span className="eyebrow">{t.groupCodeLabel}</span>
            <input
              className="field mono"
              type="text"
              maxLength={8}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder={t.groupCodePlaceholder}
              required
            />
          </label>
        )}
        <label className="field-label">
          <span className="eyebrow">{t.yourNameLabel}</span>
          <input
            className="field"
            type="text"
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t.yourNamePlaceholder}
            required
          />
        </label>
        {error && <div className="error" role="alert">{error}</div>}
        <button
          type="submit"
          className="btn btn-primary btn-block"
          disabled={busy || !code.trim() || !name.trim()}
        >
          {busy ? t.joining : t.joinBtn}
        </button>
      </form>
    </main>
  );
}
