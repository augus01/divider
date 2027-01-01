import { useEffect, useState } from "react";
import { LanguageToggle } from "@/components/LanguageToggle";
import { LoadError } from "@/components/LoadError";
import { Qr, joinUrl } from "@/components/Qr";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { TableShell, useTable } from "@/features/cuenta";
import { prefetchRounds } from "@/features/minijuegos";
import { prefetchPagos } from "@/features/pagos";
import { SHARED_COPY } from "@/shared/i18n";
import { setLocale } from "@/shared/locale";
import { appHref, go } from "@/shared/navigation";
import { shareLink } from "@/shared/shareLink";
import { useLocale } from "@/shared/useLocale";
import { SALIDA_COPY } from "../domain/copy";
import { useDemoPlay } from "../hooks/useDemoPlay";

const BACK = <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>;
const SHARE = <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12M7 8l5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" /></svg>;
const COPY = <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V5a1 1 0 0 1 1-1h10" /></svg>;

/** QR y código para que el resto entre: paso 3 de 3 al crear la salida y burbuja QR en la salida. Muestra en vivo quién ya entró. */
export function Invitar({ billId, uid, fromSalida }: { billId: string; uid: string; fromSalida: boolean }) {
  const locale = useLocale();
  const t = SALIDA_COPY[locale];
  const { data, error, reload } = useTable(billId);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => { void prefetchRounds(billId); void prefetchPagos(billId); }, [billId]);
  useDemoPlay({ data, uid, allowClaims: false, reloadTable: reload });

  if (!data && error) return <LoadError what={SHARED_COPY[locale].billWhat} onRetry={() => void reload()} />;
  if (!data) return <ScreenSkeleton variant={fromSalida ? "table" : "generic"} label={t.loading} />;

  const { bill, members } = data;
  const url = joinUrl(bill.code);
  const title = bill.merchant || t.yourOutingFallback;
  const flash = (msg: string) => { setNote(msg); window.setTimeout(() => setNote(null), 2000); };

  async function share() {
    const feedback = await shareLink({ url, text: t.inviteShareText(title, bill.code) });
    if (feedback !== null) flash(feedback);
  }
  async function copy() {
    try { await navigator.clipboard.writeText(bill.code); flash(t.codeCopied); } catch { flash(t.codeFallback(bill.code)); }
  }

  const sorted = [...members.filter((m) => m.user_id === uid), ...members.filter((m) => m.user_id !== uid)];

  const screen = (
    <main className="app invite" style={{ paddingTop: 16 }}>
      {!fromSalida && (
        <header className="step-top">
          <a href={appHref(`/b/${billId}/revision`)} className="icon-44" aria-label={t.backToReviewAria}>{BACK}</a>
          <div className="topbar-right">
            <p className="eyebrow">{bill.is_demo ? t.demoStep2of2 : t.step3of3}</p>
            <LanguageToggle locale={locale} onChange={setLocale} />
          </div>
        </header>
      )}

      <div style={{ textAlign: "center" }}>
        <p className="eyebrow row" style={{ gap: 8, justifyContent: "center", fontWeight: 500 }}>
          <span className="dot" style={{ width: 8, height: 8, background: "var(--menta)" }} />{t.readyLive}
        </p>
        <h1 style={{ marginTop: 8, fontSize: 28, lineHeight: 1.1, letterSpacing: "-.03em" }}>{title}</h1>
      </div>

      <div className="qr-card"><Qr value={url} label={t.qrEnterAria(title)} /></div>
      <p className="qr-code">{bill.code}</p>
      <p className="ink-2 qr-hint" style={{ textAlign: "center", fontSize: 14, lineHeight: 1.45, padding: "0 20px" }}>
        {t.inviteHint}
      </p>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 }}>
        <button className="btn btn-ghost btn-48" onClick={share}>{SHARE}{t.shareLinkBtn}</button>
        <button className="btn btn-ghost btn-48" onClick={copy}>{COPY}{t.copyCodeBtn}</button>
      </div>
      <p role="status" className="eyebrow" style={{ textAlign: "center", minHeight: 16, color: "var(--menta-ink)", overflowWrap: "anywhere" }}>{note}</p>

      <div>
        <div className="topbar" style={{ minHeight: 0, marginBottom: 10 }}>
          <p className="eyebrow">{t.alreadyJoined}</p>
          <p className="eyebrow">{t.people(members.length)}</p>
        </div>
        <div className="row" style={{ flexWrap: "wrap", gap: 8 }} aria-live="polite">
          {sorted.map((m) => (
            <span key={m.user_id} className={`pill lg ${m.user_id === uid ? "pill-menta" : "pill-gray"}`} style={m.user_id === uid ? undefined : { color: "var(--ink)" }}>
              {m.user_id === uid ? t.you : m.name}
            </span>
          ))}
          <span className="pill lg pill-wait">{t.waiting}</span>
        </div>
      </div>

      {!fromSalida && (
        <div className="end-cta">
          <button className="btn btn-primary btn-block" onClick={() => go(`/b/${billId}`)}>{t.goToOutingBtn}</button>
        </div>
      )}
    </main>
  );
  return fromSalida ? <TableShell data={data} uid={uid} tab="qr">{screen}</TableShell> : screen;
}
