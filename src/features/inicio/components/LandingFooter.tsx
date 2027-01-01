import { Mark } from "@/components/Logo";
import { appHref } from "@/shared/navigation";
import type { HomeCopy } from "../domain/copy";

type Props = {
  t: HomeCopy;
  privacyBody: string;
  onNewOuting: (trigger: HTMLButtonElement) => void;
};

/** Footer del landing: tarjeta clara sobre fondo oscuro con título, enlaces y el logo grande. */
export function LandingFooter({ t, privacyBody, onNewOuting }: Props) {
  return (
    <footer className="landing-footer">
      <div className="landing-footer-card">
        <div className="landing-footer-top">
          <div className="landing-footer-title">
            <h2>{t.finalHeading}</h2>
            <button
              type="button"
              className="btn btn-primary landing-footer-cta"
              aria-haspopup="dialog"
              onClick={(e) => onNewOuting(e.currentTarget)}
            >
              {t.newOuting}
            </button>
          </div>
          <div className="landing-footer-side">
            <p>{t.heroLede}</p>
            <nav className="landing-footer-nav" aria-label={t.mainNavAria}>
              <a href="#ocasiones">{t.occasionsNav}</a>
              <a href="#como">{t.howNav}</a>
              <a href="#pantallas">{t.screensNav}</a>
              <a href="#grupos">{t.groupsEyebrow}</a>
              <a href="#juegos">{t.gamesNav}</a>
              <a href={appHref("/privacidad")}>{t.footerPrivacy}</a>
            </nav>
          </div>
        </div>
        <div className="landing-footer-brand" aria-hidden="true">
          <span className="landing-footer-mark"><Mark size={120} /></span>
          <span>Divider</span>
        </div>
        <div className="landing-footer-legal">
          <div>
            <h2 className="landing-footer-legal-title">{t.privacyHeading}</h2>
            <p>{privacyBody}</p>
          </div>
          <a href={appHref("/privacidad")}>{t.privacyLink}</a>
        </div>
      </div>
    </footer>
  );
}
