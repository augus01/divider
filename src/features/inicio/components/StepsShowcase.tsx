import type { HomeCopy } from "../domain/copy";

function Check() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="m5 12 4.5 4.5L19 7" />
    </svg>
  );
}

function ReceiptVisual({ t }: { t: HomeCopy }) {
  return (
    <div className="sv sv-receipt">
      <div className="sv-paper">
        <span className="sv-paper-head" />
        {t.stepItems.map(([name, price]) => (
          <div key={name} className="sv-paper-line">
            <span>{name}</span>
            <span className="num">{price}</span>
          </div>
        ))}
        <div className="sv-paper-total"><span /><span /></div>
        <span className="sv-scan" />
      </div>
      <span className="sv-camera">
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
          <circle cx="12" cy="13" r="3.5" />
        </svg>
      </span>
    </div>
  );
}

function ClaimVisual({ t }: { t: HomeCopy }) {
  return (
    <div className="sv sv-claim">
      <div className="sv-qr">
        <svg viewBox="0 0 21 21" shapeRendering="crispEdges" aria-hidden="true">
          <rect width="21" height="21" fill="#ffffff" />
          <path d="M2 2h7v7H2zM12 2h7v7h-7zM2 12h7v7H2z" fill="none" stroke="#0a0a0b" strokeWidth="2" />
          <path d="M4 4h3v3H4zM14 4h3v3h-3zM4 14h3v3H4z" fill="#0a0a0b" />
          <path d="M11 11h2v2h-2zM15 11h2v2h-2zM13 13h2v2h-2zM17 13h2v2h-2zM11 15h2v2h-2zM15 15h2v2h-2zM11 19h6v-2h-4v-2h-2z" fill="#0a0a0b" />
        </svg>
      </div>
      <ul className="sv-items">
        {t.stepItems.map(([name, price], i) => (
          <li key={name}>
            <span className={`sv-person sv-p${i}`} aria-hidden="true">{name.charAt(0)}</span>
            <span className="sv-item">{name}</span>
            <span className="sv-price num">{price}</span>
            <span className="sv-check" aria-hidden="true"><Check /></span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SummaryVisual({ t }: { t: HomeCopy }) {
  return (
    <div className="sv sv-summary">
      <ul className="sv-items">
        {t.exampleRows.map(([name, amount], i) => (
          <li key={name}>
            <span className={`sv-person sv-p${i}`} aria-hidden="true">{name.charAt(0)}</span>
            <span className="sv-item">{name}</span>
            <span className="sv-price num">{amount}</span>
            <span className="sv-check" aria-hidden="true"><Check /></span>
          </li>
        ))}
      </ul>
      <div className="sv-total">
        <span>{t.exampleTotalLabel}</span>
        <span className="num">{t.exampleTotalValue}</span>
      </div>
      <p className="sv-ready"><Check /> {t.steps[2][1]}</p>
    </div>
  );
}

/** Los tres pasos con su muestra gráfica, siempre visibles. */
export function StepsShowcase({ t }: { t: HomeCopy }) {
  return (
    <section id="como" className="steps-showcase" aria-label={t.stepsAria}>
      <ol className="steps-list">
        {t.steps.map(([n, title, desc]) => (
          <li key={n} className="step-item">
            <div className="step-item-visual" aria-hidden="true">
              {n === "02" ? <ClaimVisual t={t} /> : n === "03" ? <SummaryVisual t={t} /> : <ReceiptVisual t={t} />}
            </div>
            <div className="step-item-copy">
              <p className="eyebrow">{n}</p>
              <h3>{title}</h3>
              <p>{desc}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
