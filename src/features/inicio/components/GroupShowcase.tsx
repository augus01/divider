import { appHref } from "@/shared/navigation";
import type { HomeCopy } from "../domain/copy";

const BENEFIT_ICONS = [
  <svg key="tap" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><path d="M13 2 4 14h6l-1 8 9-12h-6z" /></svg>,
  <svg key="qr" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><path d="M3 3h8v8H3zM5 5v4h4V5zM13 3h8v8h-8zM15 5v4h4V5zM3 13h8v8H3zM5 15v4h4v-4zM13 13h3v3h-3zM18 13h3v3h-3zM13 18h3v3h-3zM18 18h3v3h-3z" /></svg>,
  <svg key="balance" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h14M15 4l3 3-3 3M20 17H6M9 14l-3 3 3 3" /></svg>,
];

/** Tarjeta interactiva de grupos recurrentes con el mismo flujo que la pantalla real del grupo. */
export function GroupShowcase({ t }: { t: HomeCopy }) {
  const me = t.groupsMembers.length - 1;
  return (
    <section id="grupos" className="groups-landing">
      <div className="groups-copy">
        <p className="eyebrow">{t.groupsEyebrow}</p>
        <h2 className="sec">{t.groupsHeading}</h2>
        <p className="lede">{t.groupsLede}</p>
        <ul className="group-benefits">
          {t.groupsBenefits.map((benefit, i) => (
            <li key={benefit}>
              <span className={`group-benefit-icon gi-${i}`} aria-hidden="true">{BENEFIT_ICONS[i]}</span>
              {benefit}
            </li>
          ))}
        </ul>
        <a href={appHref("/salidas")} className="btn btn-primary groups-cta">{t.groupsCta}</a>
      </div>
      <div className="group-mock" aria-label={t.groupsEyebrow}>
        <div className="group-mock-head">
          <p className="eyebrow">{t.groupsCardGroupEyebrow(t.groupsCardCode)}</p>
          <p className="group-mock-name">{t.groupsCardName}</p>
        </div>
        <div className="panel group-mock-panel">
          <p className="eyebrow">{t.groupsCardBalanceLabel}</p>
          <div className="group-mock-between">
            <p className="eyebrow group-mock-between-title">{t.groupsCardBetweenOthers}</p>
            <p className="group-mock-balance-row">{t.groupsCardBalance}</p>
          </div>
        </div>
        <div>
          <p className="eyebrow group-mock-section-title">{t.groupsCardMembersTitle(t.groupsMembers.length)}</p>
          <div className="group-mock-members">
            {t.groupsMembers.map((name, i) => (
              <span key={name} className={`member-chip${i === me ? " me" : ""}`}>
                <span className="mini-avatar" aria-hidden="true">{name.charAt(0)}</span>
                {name}
              </span>
            ))}
          </div>
        </div>
        <div>
          <p className="eyebrow group-mock-section-title">{t.groupsCardOutingsTitle(1)}</p>
          <ul className="group-mock-outings">
            <li className="group-outing">
              <div>
                <p className="group-outing-name">{t.groupsCardOuting}</p>
                <p className="group-outing-sub">{t.groupsCardClosed} · {t.groupsCardPeople}</p>
              </div>
              <span className="num group-outing-total">{t.groupsCardOutingTotal}</span>
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}
