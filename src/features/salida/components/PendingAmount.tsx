import { money } from "@/shared/format";
import { useLocale } from "@/shared/useLocale";
import { SALIDA_COPY } from "../domain/copy";
import type { SalidaModel } from "../hooks/useSalida";

/** Cuánto falta asignar, o el total cuando todo está asignado. */
export function PendingAmount({ salida: { split, done, closed, missingItems, tipTotal, cur } }: { salida: SalidaModel }) {
  const t = SALIDA_COPY[useLocale()];
  return (
    <div className={`falta${done ? " ok" : ""}`}>
      <div className="row">
        <span className="dot" style={{ background: done ? "var(--menta)" : "var(--brasa)" }} />
        <div>
          <p style={{ fontSize: 15, fontWeight: 500, lineHeight: 1.3 }}>{closed ? t.closedHeading : done ? t.allAssigned : t.unassignedLabel}</p>
          <p className="ink-2" style={{ marginTop: 2, fontSize: 13 }}>
            {closed ? t.closedSavedSub : done ? t.everythingBalances : t.missingExpenses(missingItems)}
          </p>
        </div>
      </div>
      <div style={{ textAlign: "right" }}>
        <p className="amt num">{money(done ? split.tableTotal + tipTotal : split.missing, cur)}</p>
        {done && tipTotal > 0 && <p className="num ink-2" style={{ marginTop: 2, fontSize: 13 }}>{t.totalPlusTip(money(split.tableTotal, cur), money(tipTotal, cur))}</p>}
      </div>
    </div>
  );
}
