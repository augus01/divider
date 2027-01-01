import { useState } from "react";
import { LanguageToggle } from "@/components/LanguageToggle";
import { Brand } from "@/components/Logo";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { GroupsSection } from "@/features/grupos";
import { isDemoLocation } from "@/shared/demo";
import { money } from "@/shared/format";
import { setLocale } from "@/shared/locale";
import { appHref, goDemo } from "@/shared/navigation";
import { storedName } from "@/shared/storedName";
import { useLocale } from "@/shared/useLocale";
import { DeleteSalida } from "../components/DeleteSalida";
import { NewBillSheet } from "../components/NewBillSheet";
import { SALIDAS_COPY } from "../domain/copy";
import { useNewBill } from "../hooks/useNewBill";
import { useSalidas, type Salida } from "../hooks/useSalidas";

const PLUS = (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
);

export function Salidas({ uid, onSession }: { uid: string | null; onSession: (uid: string) => void }) {
  const locale = useLocale();
  const t = SALIDAS_COPY[locale];
  const { salidas, loading, error: loadError, retry, removeSalida } = useSalidas(uid);
  const { busy, error, create } = useNewBill(onSession);
  const [ask, setAsk] = useState<{ trigger: HTMLButtonElement } | null>(null);
  const open = salidas.filter((s) => s.status !== "closed");
  const past = salidas.filter((s) => s.status === "closed");

  const shortDate = (iso: string) => {
    const d = new Date(iso);
    if (d.toDateString() === new Date().toDateString()) return t.today;
    return d.toLocaleDateString(t.dateLocale, { day: "numeric", month: "short" }).replace(".", "");
  };
  const title = (s: Salida) => s.merchant?.trim() || t.unnamedOuting;

  function nueva(trigger: HTMLButtonElement) {
    const name = storedName.get().trim();
    if (name) void create(name);
    else setAsk({ trigger });
  }

  if (loading) return <ScreenSkeleton variant="salidas" label={t.loadingOutings} />;

  return (
    <>
    <div className="salidas">
      <div className="wide">
        <header className="topbar salidas-top">
          <Brand />
          <div className="topbar-right">
            {!isDemoLocation() && <button className="btn btn-brasa btn-sm salidas-code" type="button" onClick={goDemo}>{t.tryDemo}</button>}
            <LanguageToggle locale={locale} onChange={setLocale} />
          </div>
        </header>

        <div className="salidas-head">
          <div>
            <h1>{t.myOutings}</h1>
          </div>
          <div className="salidas-ctas">
            <button className="btn btn-primary btn-md" onClick={(e) => nueva(e.currentTarget)} disabled={busy}>{PLUS}{busy ? t.creating : t.newOuting}</button>
            <a href={appHref("/unirse")} className="btn btn-ghost btn-md">{t.haveCode}</a>
          </div>
        </div>

        {error && <div className="error" role="alert" style={{ marginBottom: 16 }}>{error}</div>}
        {!loadError && <GroupsSection uid={uid} onSession={onSession} />}
        {loadError ? (
          <div className="stack">
            <div className="error" role="alert">{loadError}</div>
            <button type="button" className="btn btn-ghost btn-md" style={{ alignSelf: "flex-start" }} onClick={retry}>
              {t.retry}
            </button>
          </div>
        ) : !salidas.length && (
          <>
            <p className="muted">{t.empty}</p>
            {uid === null && <p className="muted">{t.noSessionHint}</p>}
          </>
        )}

        {open.length > 0 && (
          <section aria-label={t.inProgress}>
            <p className="eyebrow" style={{ marginBottom: 12 }}>{t.inProgress}</p>
            <div className="salidas-grid">
              {open.map((s) => (
                <article key={s.billId} className="panel salida-live">
                  <a
                    href={appHref(`/b/${s.billId}${s.status === "review" ? "/division" : s.status === "draft" && s.isHost ? "/boleta" : ""}`)}
                    className="salida-live-link"
                  >
                    <div className="topbar salida-live-top" style={{ minHeight: 0 }}>
                      <p className="eyebrow row" style={{ gap: 8, fontWeight: 500 }}>
                        <span className="dot" style={{ width: 8, height: 8, background: "var(--menta)" }} />
                        {s.status === "open" ? t.statusLive : s.status === "draft" ? t.statusDraft : t.statusReview} · {t.people(s.people)}
                        {s.isDemo && <span className="pill pill-panel salida-demo">{t.demo}</span>}
                      </p>
                      <p className="eyebrow">{shortDate(s.date)}<span className="salidas-desk"> · {s.code}</span></p>
                    </div>
                    <p className="salida-live-title">{title(s)}</p>
                    {s.live && (
                      <>
                        <div className="bar"><div style={{ width: `${s.live.pct}%` }} /></div>
                        <div className="topbar" style={{ marginTop: 10, minHeight: 0 }}>
                          <span style={{ fontSize: 13, color: "var(--on-panel-2)" }}>
                            {s.live.items ? t.assigned(s.live.owned, s.live.items) : t.equalSplit}
                            <span className="salidas-desk"> · {t.totalPrefix} {money(s.total, s.currency)}</span>
                          </span>
                          <span className="num salida-live-amt">{t.yourShare} {money(s.live.myPart, s.currency)}</span>
                        </div>
                      </>
                    )}
                  </a>
                  {s.isHost && <DeleteSalida billId={s.billId} name={title(s)} variant="live" onDeleted={removeSalida} />}
                </article>
              ))}
            </div>
          </section>
        )}

        {past.length > 0 && (
          <section aria-label={t.past} style={{ marginTop: open.length ? 28 : 0 }}>
            <p className="eyebrow" style={{ marginBottom: 12 }}>{t.past}</p>
            <div className="list">
              {past.map((s) => (
                <div key={s.billId} className="list-row salida-row">
                  <a href={appHref(`/b/${s.billId}/resumen`)} className="salida-row-link">
                    <div style={{ minWidth: 0, flex: "1 1 auto" }}>
                      <p className="name row" style={{ gap: 8, flexWrap: "wrap" }}>
                        <span>{title(s)}</span>
                        {s.isDemo && <span className="pill pill-indigo salida-demo">{t.demo}</span>}
                      </p>
                      <p className="sub">{shortDate(s.date)} · {t.people(s.people)}</p>
                    </div>
                    <p className="num salidas-desk salida-total">{money(s.total, s.currency)}</p>
                    <span className="pill pill-gray num">{t.youPaid} {money(s.amountDue, s.currency)}</span>
                  </a>
                  {s.isHost && <DeleteSalida billId={s.billId} name={title(s)} variant="past" onDeleted={removeSalida} />}
                </div>
              ))}
            </div>
          </section>
        )}

        <p className="salidas-help muted">{t.firstTime} <a href={appHref("/como-funciona")}>{t.howItWorks}</a></p>
      </div>
    </div>
    {ask && <NewBillSheet trigger={ask.trigger} onSession={onSession} onDismiss={() => setAsk(null)} />}
    </>
  );
}
