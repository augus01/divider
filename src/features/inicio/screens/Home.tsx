import { useRef, useState, type MouseEvent } from "react";
import { LanguageToggle } from "@/components/LanguageToggle";
import { Brand } from "@/components/Logo";
import { NewBillSheet } from "@/features/salidas";
import { isDemoLocation } from "@/shared/demo";
import { setLocale } from "@/shared/locale";
import { appHref, goDemo } from "@/shared/navigation";
import { BILL_DAYS, PAYOUT_DAYS, RECEIPT_PHOTO_DAYS } from "@/shared/retention";
import { useLocale } from "@/shared/useLocale";
import { GamesShowcase } from "../components/GamesShowcase";
import { GroupShowcase } from "../components/GroupShowcase";
import { LandingFooter } from "../components/LandingFooter";
import { OccasionShowcase } from "../components/OccasionShowcase";
import { ProblemCompare } from "../components/ProblemCompare";
import { StepsShowcase } from "../components/StepsShowcase";
import { HOME_COPY } from "../domain/copy";

const scrollTo = (id: string) => (e: MouseEvent) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: "smooth" }); };

/** Presentación de Divider, en /como-funciona. */
export function Home({ onSession }: { onSession: (uid: string) => void }) {
  const locale = useLocale();
  const t = HOME_COPY[locale];
  const [ask, setAsk] = useState<{ trigger: HTMLButtonElement } | null>(null);
  const start = (trigger: HTMLButtonElement) => setAsk({ trigger });
  const screensRef = useRef<HTMLDivElement>(null);
  const moveScreens = (direction: number) => {
    const el = screensRef.current;
    if (!el) return;
    const card = el.querySelector<HTMLElement>(".screen");
    const amount = card ? card.offsetWidth + 12 : el.clientWidth * 0.8;
    el.scrollBy({ left: direction * amount, behavior: "smooth" });
  };
  return (
    <div className="home">
      <div className="wide" style={{ paddingTop: 20 }}>
        <header className="topbar" style={{ minHeight: 40 }}>
          <Brand large />
          <div className="topbar-right">
            <nav className="nav-desktop" aria-label={t.mainNavAria}>
              <a href="#ocasiones" className="ink-2" style={{ fontSize: 15, fontWeight: 500 }} onClick={scrollTo("ocasiones")}>{t.occasionsNav}</a>
              <a href="#como" className="ink-2" style={{ fontSize: 15, fontWeight: 500 }} onClick={scrollTo("como")}>{t.howNav}</a>
              <a href="#pantallas" className="ink-2" style={{ fontSize: 15, fontWeight: 500 }} onClick={scrollTo("pantallas")}>{t.screensNav}</a>
              <a href={appHref("/salidas")} className="btn btn-ghost btn-md">{t.myOutings}</a>
              <a href={appHref("/unirse")} className="btn btn-ghost btn-md">{t.haveCode}</a>
            </nav>
            <a href={appHref("/salidas")} className="btn btn-ghost btn-sm show-m">{t.myOutings}</a>
            <LanguageToggle locale={locale} onChange={setLocale} />
          </div>
        </header>

        <section className="hero-grid">
          <div>
            <p className="eyebrow" style={{ margin: "16px 0 10px" }}>{t.eyebrowHero}</p>
            <h1 className="hero"><span className="dim">{t.heroDim}</span><br />{t.heroRest}</h1>
            <p className="lede" style={{ marginTop: 12 }}>{t.heroLede}</p>
            <div className="hero-ctas" style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 12 }}>
              <button className="btn btn-primary" aria-haspopup="dialog" onClick={(e) => start(e.currentTarget)}>{t.newOuting}</button>
              {!isDemoLocation() && <button className="btn btn-brasa" onClick={goDemo}>{t.tryDemo}</button>}
              <a href={appHref("/salidas")} className="btn btn-ghost hero-see-outings">{t.seeMyOutings}</a>
            </div>
            <p className="eyebrow show-d hero-hint">{t.noSignupDesktop}</p>
          </div>

          <div className="panel live" aria-label={t.exampleAria}>
            <div className="topbar">
              <p className="eyebrow row" style={{ gap: 8 }}><span className="dot" style={{ width: 8, height: 8, background: "var(--menta)" }} />{t.exampleTitle}</p>
              <p className="eyebrow">{t.examplePeople}</p>
            </div>
            <p style={{ marginTop: 20, fontSize: 13, fontWeight: 500, color: "var(--on-panel-muted)" }}>{t.exampleTotalLabel}</p>
            <p className="num" style={{ marginTop: 6, fontSize: 64, fontWeight: 500, lineHeight: .95, letterSpacing: "-.045em" }}>{t.exampleTotalValue}</p>
            <div className="bar" style={{ marginTop: 20 }}><div style={{ width: "100%" }} /></div>
            <div className="topbar" style={{ marginTop: 10, minHeight: 0 }}>
              <span style={{ fontSize: 13, color: "var(--on-panel-muted)" }}>{t.exampleProgress}</span>
              <span className="mono" style={{ fontSize: 12, color: "var(--on-panel-muted)" }}>{t.exampleTipLabel}</span>
            </div>
            <div style={{ marginTop: 20, borderTop: "1px solid var(--panel-line)" }}>
              {t.exampleRows.map(([who, amt]) => (
                <div key={who} className="debe-row" style={{ height: 52, justifyContent: "space-between" }}>
                  <span className="row" style={{ gap: 10 }}>
                    <span className={`avatar${who === t.exampleYou ? " me" : ""}`} aria-hidden="true">{who.charAt(0)}</span>
                    <span style={{ fontSize: 15, fontWeight: 500 }}>{who}</span>
                  </span>
                  <span className="num" style={{ fontSize: 15 }}>{amt}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="ocasiones" className="occasions" style={{ marginTop: 28, paddingTop: 20, borderTop: "1px solid var(--line)" }}>
          <p className="eyebrow" style={{ marginBottom: 12 }}>{t.occasionsEyebrow}</p>
          <h2 className="sec">{t.occasionsHeading}</h2>
          <OccasionShowcase t={t} />
        </section>

        <section className="problem" style={{ marginTop: 28, paddingTop: 20, borderTop: "1px solid var(--line)" }}>
          <div className="problem-copy">
            <p className="eyebrow" style={{ marginBottom: 12 }}>{t.problemEyebrow}</p>
            <h2 className="sec">{t.problemHeading}</h2>
            <p className="lede" style={{ marginTop: 14 }}>{t.problemLede}</p>
          </div>
          <ProblemCompare t={t} />
        </section>

        <StepsShowcase t={t} />

        <section id="pantallas" className="screens">
          <div className="screens-head">
            <div>
              <p className="eyebrow" style={{ marginBottom: 12 }}>{t.screensEyebrow}</p>
              <h2 className="sec">{t.screensHeading}</h2>
            </div>
            <p className="lede">{t.screensLede}</p>
          </div>
          <div className="screens-carousel">
            <div className="screens-grid" ref={screensRef}>
              {t.screens.map(([n, title, src, alt]) => (
                <figure key={n} className="screen">
                  <div className="phone"><img src={src} alt={alt} width={390} height={844} /></div>
                  <figcaption><span className="mono muted">{n}</span> {title}</figcaption>
                </figure>
              ))}
            </div>
            <button type="button" className="screens-arrow prev" aria-label={t.screensPrev} onClick={() => moveScreens(-1)}>
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 5-7 7 7 7" /></svg>
            </button>
            <button type="button" className="screens-arrow next" aria-label={t.screensNext} onClick={() => moveScreens(1)}>
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 5 7 7-7 7" /></svg>
            </button>
          </div>
        </section>

        <GroupShowcase t={t} />
      </div>

      <GamesShowcase />

      <LandingFooter
        t={t}
        privacyBody={t.privacyBody(PAYOUT_DAYS, RECEIPT_PHOTO_DAYS, BILL_DAYS)}
        onNewOuting={(trigger) => start(trigger)}
      />

      {ask && <NewBillSheet trigger={ask.trigger} onSession={onSession} onDismiss={() => setAsk(null)} />}
    </div>
  );
}
