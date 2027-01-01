import type { HomeCopy } from "../domain/copy";

/** Comparador visual en dos columnas: el desorden sin Divider frente al resumen real con Divider. */
export function ProblemCompare({ t }: { t: HomeCopy }) {
  return (
    <div className="problem-compare">
      <div className="problem-side messy">
        <div className="problem-side-head">
          <span className="problem-dot messy" aria-hidden="true" />
          <p className="problem-side-title">{t.problemWithout}</p>
        </div>
        <div className="problem-chat">
          {t.problemMessy.map((line) => <p key={line} className="problem-bubble">{line}</p>)}
        </div>
        <p className="problem-note">{t.problemMessyNote}</p>
      </div>
      <div className="problem-side clean">
        <div className="problem-side-head">
          <span className="problem-dot clean" aria-hidden="true" />
          <p className="problem-side-title">{t.problemWith}</p>
        </div>
        <p className="eyebrow">{t.exampleOwesTitle}</p>
        <ul className="problem-rows">
          {t.exampleRows.map(([name, amount]) => {
            const mine = name === t.exampleYou;
            return (
              <li key={name} className={mine ? "me" : undefined}>
                <span className={`avatar problem-avatar${mine ? " me" : ""}`} aria-hidden="true">{name.charAt(0)}</span>
                <span className="problem-name">{name}</span>
                <span className="problem-amount num">{amount}</span>
              </li>
            );
          })}
        </ul>
        <div className="problem-total">
          <span>{t.exampleTotalLabel}</span>
          <span className="num">{t.exampleTotalValue}</span>
        </div>
        <p className="problem-note">{t.problemCleanNote}</p>
      </div>
    </div>
  );
}
