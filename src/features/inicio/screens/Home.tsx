import { useState, type MouseEvent } from "react";
import { LanguageToggle } from "@/components/LanguageToggle";
import { Brand, ColorMark } from "@/components/Logo";
import { NewBillSheet } from "@/features/salidas";
import { setLocale } from "@/shared/locale";
import { BILL_DAYS, PAYOUT_DAYS, RECEIPT_PHOTO_DAYS } from "@/shared/retention";
import { useLocale } from "@/shared/useLocale";
import { HOME_COPY } from "../domain/copy";

const scrollTo = (id: string) => (e: MouseEvent) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: "smooth" }); };

/** Presentación de Divider, en /como-funciona. */
export function Home({ onSession }: { onSession: (uid: string) => void }) {
  const locale = useLocale();
  const t = HOME_COPY[locale];
  const [ask, setAsk] = useState<{ trigger: HTMLButtonElement; demo: boolean } | null>(null);
  const start = (trigger: HTMLButtonElement, demo = false) => setAsk({ trigger, demo });
  const example = [["Ana", "$38.200"], [t.exampleYou, "$52.400"], ["Diego", "$52.000"], ["Sofi", null]] as const;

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
              <a href="#/salidas" className="btn btn-ghost btn-md">{t.myOutings}</a>
              <a href="#/unirse" className="btn btn-ghost btn-md">{t.haveCode}</a>
            </nav>
            <a href="#/salidas" className="btn btn-ghost btn-sm show-m">{t.myOutings}</a>
            <LanguageToggle locale={locale} onChange={setLocale} />
          </div>
        </header>

        <section className="hero-grid">
          <div>
            <ColorMark className="home-hero-art" />
            <p className="eyebrow" style={{ margin: "28px 0 14px" }}>{t.eyebrowHero}</p>
            <h1 className="hero"><span className="dim">{t.heroDim}</span><br />{t.heroRest}</h1>
            <p className="lede" style={{ marginTop: 16 }}>{t.heroLede}</p>
            <div className="hero-ctas" style={{ marginTop: 28, display: "flex", flexDirection: "column", gap: 12 }}>
              <button className="btn btn-primary" aria-haspopup="dialog" onClick={(e) => start(e.currentTarget)}>{t.newOuting}</button>
              <button className="btn btn-brasa" aria-haspopup="dialog" onClick={(e) => start(e.currentTarget, true)}>{t.tryDemo}</button>
              <a href="#/unirse" className="btn btn-ghost">{t.haveCode}</a>
              <p className="eyebrow show-m" style={{ textAlign: "center", marginTop: 4 }}>{t.noInstallMobile}</p>
              <p className="eyebrow show-d" style={{ fontSize: 13 }}>{t.noSignupDesktop}</p>
            </div>
            <a href="#/salidas" className="btn btn-ghost" style={{ marginTop: 12 }}>{t.seeMyOutings}</a>
          </div>

          <div className="panel live" aria-label={t.exampleAria}>
            <div className="topbar">
              <p className="eyebrow row" style={{ gap: 8 }}><span className="dot" style={{ width: 8, height: 8, background: "var(--menta)" }} />{t.exampleTitle}</p>
              <p className="eyebrow">{t.examplePeople}</p>
            </div>
            <p style={{ marginTop: 20, fontSize: 13, fontWeight: 500, color: "var(--on-panel-muted)" }}>{t.exampleTotalLabel}</p>
            <p className="num" style={{ marginTop: 6, fontSize: 64, fontWeight: 500, lineHeight: .95, letterSpacing: "-.045em" }}>$184.000</p>
            <div className="bar" style={{ marginTop: 20 }}><div style={{ width: "77.5%" }} /></div>
            <p style={{ marginTop: 10, fontSize: 13, color: "var(--on-panel-muted)" }}>{t.exampleProgress}</p>
            <div style={{ marginTop: 20, borderTop: "1px solid var(--panel-line)" }}>
              {example.map(([who, amt]) => (
                <div key={who} className="debe-row" style={{ height: 52, justifyContent: "space-between" }}>
                  <span style={{ fontSize: 15, fontWeight: 500 }}>{who}</span>
                  {amt ? <span className="num" style={{ fontSize: 15 }}>{amt}</span> : <span style={{ fontSize: 13, color: "var(--on-panel-muted)" }}>{t.exampleChoosing}</span>}
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="ocasiones" className="occasions" style={{ marginTop: 56, paddingTop: 40, borderTop: "1px solid var(--line)" }}>
          <p className="eyebrow" style={{ marginBottom: 12 }}>{t.occasionsEyebrow}</p>
          <h2 className="sec">{t.occasionsHeading}</h2>
          <div className="occasion-grid">
            {t.occasions.map(([title, short, long]) => (
              <div key={title} className="occasion">
                <p className="t">{title}</p>
                <p className="d"><span className="show-m">{short}</span><span className="show-d">{long}</span></p>
              </div>
            ))}
          </div>
        </section>

        <section className="problem" style={{ marginTop: 56, paddingTop: 40, borderTop: "1px solid var(--line)" }}>
          <div>
            <p className="eyebrow" style={{ marginBottom: 12 }}>{t.problemEyebrow}</p>
            <h2 className="sec">{t.problemHeading}</h2>
          </div>
          <p className="lede" style={{ marginTop: 14 }}>{t.problemLede}</p>
        </section>

        <section id="como" className="steps" aria-label={t.stepsAria}>
          {t.steps.map(([n, title, desc]) => (
            <div key={n} className="step">
              <p className="n">{n}</p>
              <div><h3>{title}</h3><p>{desc}</p></div>
            </div>
          ))}
        </section>

        <section id="pantallas" className="screens">
          <div className="screens-head">
            <div>
              <p className="eyebrow" style={{ marginBottom: 12 }}>{t.screensEyebrow}</p>
              <h2 className="sec">{t.screensHeading}</h2>
            </div>
            <p className="lede">{t.screensLede}</p>
          </div>
          <div className="screens-grid">
            {t.screens.map(([n, title, src, alt]) => (
              <figure key={n} className="screen">
                <div className="phone"><img src={src} alt={alt} width={390} height={844} /></div>
                <figcaption><span className="mono muted">{n}</span> {title}</figcaption>
              </figure>
            ))}
          </div>
        </section>

        <section className="panel games">
          <div>
            <p className="eyebrow" style={{ marginBottom: 12 }}>{t.gamesEyebrow}</p>
            <h2 className="sec">{t.gamesHeading}</h2>
            <p style={{ marginTop: 14, fontSize: 16, lineHeight: 1.5, color: "var(--on-panel-2)" }}>{t.gamesIntro}</p>
            <div style={{ marginTop: 24, display: "flex", flexDirection: "column", gap: 8 }}>
              {t.games.map(([g, d]) => <div key={g} className="game-row"><span>{g}</span><span>{d}</span></div>)}
            </div>
          </div>
          <div>
            <p className="eyebrow" style={{ margin: "28px 0 12px" }}>{t.surchargeEyebrow}</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {t.surcharges.map(([title, desc]) => (
                <div key={title} className="bet"><p>{title}</p><p>{desc}</p></div>
              ))}
            </div>
          </div>
        </section>

        <section className="final-cta" style={{ marginTop: 40, paddingBottom: 32, display: "flex", flexDirection: "column", gap: 12 }}>
          <h2 className="sec">{t.finalHeading}</h2>
          <div><button className="btn btn-primary btn-block" aria-haspopup="dialog" onClick={(e) => start(e.currentTarget)}>{t.newOuting}</button></div>
          <p className="eyebrow" style={{ textAlign: "center", marginTop: 4 }}>{t.noInstallMobile}</p>
        </section>

        <section className="privacy-notice">
          <h2>{t.privacyHeading}</h2>
          <p className="ink-2">{t.privacyBody(PAYOUT_DAYS, RECEIPT_PHOTO_DAYS, BILL_DAYS)}</p>
          <a href="#/privacidad">{t.privacyLink}</a>
        </section>
      </div>

      {ask && <NewBillSheet trigger={ask.trigger} demo={ask.demo} onSession={onSession} onDismiss={() => setAsk(null)} />}
    </div>
  );
}
