import { money } from "@/shared/format";
import type { MesaModel } from "../hooks/useMesa";

/** Cuánto falta asignar, o el total cuando todo tiene dueño. */
export function PendingAmount({ mesa: { split, done, closed, missingItems, tipTotal, cur } }: { mesa: MesaModel }) {
  return (
    <div className={`falta${done ? " ok" : ""}`}>
      <div className="row">
        <span className="dot" style={{ background: done ? "var(--menta)" : "var(--brasa)" }} />
        <div>
          <p style={{ fontSize: 15, fontWeight: 500, lineHeight: 1.3 }}>{closed ? "Mesa cerrada" : done ? "Todo tiene dueño" : "Falta asignar"}</p>
          <p className="ink-2" style={{ marginTop: 2, fontSize: 13 }}>
            {closed ? "Los montos quedaron guardados" : done ? "La cuenta cuadra" : `${missingItems} ${missingItems === 1 ? "ítem" : "ítems"} sin dueño`}
          </p>
        </div>
      </div>
      <div style={{ textAlign: "right" }}>
        <p className="amt num">{money(done ? split.tableTotal + tipTotal : split.missing, cur)}</p>
        {done && tipTotal > 0 && <p className="num ink-2" style={{ marginTop: 2, fontSize: 13 }}>{money(split.tableTotal, cur)} + propina {money(tipTotal, cur)}</p>}
      </div>
    </div>
  );
}
