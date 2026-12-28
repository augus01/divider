import { money } from "@/shared/format";
import { closingStatus, describeLines } from "../domain/tableView";
import type { MesaModel } from "../hooks/useMesa";
import { EveryoneOwes } from "./EveryoneOwes";

function YourPart({ mesa }: { mesa: MesaModel }) {
  const { uid, split, cur, pct, done, hasItems, closed, finalOf, breakdownOf } = mesa;
  const breakdown = breakdownOf(uid);
  return (
    <section className="panel" aria-label="Tu parte">
      <h2 style={{ fontFamily: "var(--font-body)", fontSize: 13, fontWeight: 500, lineHeight: 1.35, color: "var(--on-panel-muted)", letterSpacing: ".005em" }}>{closed ? "Pagaste" : "Tu parte"}</h2>
      <p className="num" style={{ marginTop: 8, fontSize: 64, fontWeight: 500, lineHeight: .95, letterSpacing: "-.045em" }}>{money(finalOf(uid), cur)}</p>
      <p style={{ marginTop: 10, fontSize: 14, lineHeight: 1.4, color: "var(--on-panel-muted)" }}>{describeLines(split.lines[uid])}</p>
      {breakdown && <p className="num" style={{ marginTop: 6, fontSize: 14, color: "var(--on-panel-2)" }}>{breakdown}</p>}
      <div className="bar" style={{ marginTop: 18 }}><div style={{ width: `${pct}%` }} /></div>
      <div className="topbar" style={{ marginTop: 10, minHeight: 0 }}>
        <span style={{ fontSize: 13 }}>{done && !hasItems ? "En partes iguales" : `${split.ownedCount} de ${split.itemCount} ítems con dueño`}</span>
        <span className="mono" style={{ fontSize: 12, color: "var(--on-panel-muted)" }}>{money(split.assigned, cur)} de {money(split.tableTotal, cur)}</span>
      </div>
    </section>
  );
}

function CloseCard({ mesa }: { mesa: MesaModel }) {
  const { billId, split, tipTotal, cur, isHost, busy, closing, askConfirmation } = mesa;
  const { ready, label } = closingStatus(mesa);
  return (
    <section className="close-card" aria-labelledby="close-title">
      <div className="topbar">
        <h2 id="close-title">Cerrar mesa</h2>
        <span className={`pill ${ready ? "pill-menta" : "pill-brasa"}`}>{label}</span>
      </div>
      <p className="ink-2 num">
        {split.missing > 0
          ? `Quedan ${money(split.missing, cur)} sin asignar.`
          : `Total de la mesa ${money(split.tableTotal + tipTotal, cur)}${tipTotal > 0 ? ", con propina" : ""}.`}
        {!isHost && " La cierra el anfitrión."}
      </p>
      {isHost && (ready ? (
        <button type="button" className="btn btn-primary btn-block" onClick={(e) => askConfirmation(e.currentTarget)} disabled={busy}>
          {closing ? "Cerrando…" : "Cerrar mesa"}
        </button>
      ) : (
        <a href={`#/b/${billId}`} className="btn btn-ghost btn-block">Ir a Boletas</a>
      ))}
    </section>
  );
}

/** Lo que paga cada uno y el cierre de la mesa. */
export function Resumen({ mesa }: { mesa: MesaModel }) {
  const { closed, tipTotal } = mesa;
  return (
    <>
      <div className="mesa-head">
        <div>
          <h1>{closed ? "La cuenta quedó cerrada." : "Resumen"}</h1>
          {closed && <p className="ink-2">{`Esto es lo que pagó cada uno${tipTotal > 0 ? ", con propina" : ""}. Queda guardado en Mis salidas.`}</p>}
        </div>
      </div>
      <YourPart mesa={mesa} />
      {!closed && <CloseCard mesa={mesa} />}
      <EveryoneOwes mesa={mesa} />
    </>
  );
}
