import { useEffect, useRef, useState } from "react";
import { PayoutCard, type PagosModel } from "@/features/pagos";
import { money } from "@/shared/format";
import { closingStatus } from "../domain/tableView";
import type { MesaModel } from "../hooks/useMesa";
import { PersonRow } from "./EveryoneOwes";
import { Settlement } from "./Settlement";
import { ShareSummarySheet } from "./ShareSummarySheet";

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function TableTotal({ mesa }: { mesa: MesaModel }) {
  const { split, cur, pct, done, hasItems, closed, members, ready, tipTotal, finalOf } = mesa;
  const total = closed ? members.reduce((sum, m) => sum + finalOf(m.user_id), 0) : split.tableTotal + tipTotal;
  return (
    <section className="panel" aria-label="Total de la salida">
      <div className="topbar">
        <h2 style={{ fontFamily: "var(--font-body)", fontSize: 13, fontWeight: 500, lineHeight: 1.35, color: "var(--on-panel-muted)", letterSpacing: ".005em" }}>Total de la salida</h2>
        <span className="pill pill-panel">{count(ready.length, "boleta", "boletas")} · {count(members.length, "persona", "personas")}</span>
      </div>
      <p className="num" style={{ marginTop: 8, fontSize: 56, fontWeight: 500, lineHeight: .95, letterSpacing: "-.045em" }}>{money(total, cur)}</p>
      <div className="bar" style={{ marginTop: 18 }}><div style={{ width: `${pct}%` }} /></div>
      <div className="topbar" style={{ marginTop: 10, minHeight: 0 }}>
        <span style={{ fontSize: 13 }}>{done && !hasItems ? "En partes iguales" : `${split.ownedCount} de ${split.itemCount} asignados`}</span>
        <span className="mono" style={{ fontSize: 12, color: "var(--on-panel-muted)" }}>{tipTotal > 0 ? `Propina ${money(tipTotal, cur)}` : "Sin propina"}</span>
      </div>
    </section>
  );
}

/** Quiénes están en la salida, con la persona que mira primero. */
function Participants({ mesa, people }: { mesa: MesaModel; people: MesaModel["members"] }) {
  return (
    <section aria-labelledby="participants-title">
      <h2 id="participants-title" className="eyebrow">En esta salida ({people.length})</h2>
      <ul className="members-strip">
        {people.map((m) => {
          const me = m.user_id === mesa.uid;
          return (
            <li key={m.user_id} className={`member-chip${me ? " me" : ""}`}>
              <span className="mini-avatar" aria-hidden="true">{m.name.charAt(0).toUpperCase()}</span>
              {m.name}{me && " (Tú)"}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Members({ mesa, people }: { mesa: MesaModel; people: MesaModel["members"] }) {
  return (
    <section className="resumen-card" aria-label={mesa.closed ? "Cada uno paga" : "Cada uno debe"}>
      <h2 className="eyebrow">Integrantes ({people.length}) · {mesa.closed ? "cada uno paga" : "cada uno debe"}</h2>
      <div style={{ marginTop: 8 }}>
        {people.map((m) => <PersonRow key={m.user_id} mesa={mesa} member={m} featured />)}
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
        <h2 id="close-title">Cerrar salida</h2>
        <span className={`pill ${ready ? "pill-menta" : "pill-brasa"}`}>{label}</span>
      </div>
      {split.missing === 0 && (
        <p className="ink-2 num">Total {money(split.tableTotal + tipTotal, cur)}{tipTotal > 0 && ", con propina"}</p>
      )}
      {!isHost && <p className="ink-2">La cierra el anfitrión.</p>}
      {isHost && (ready ? (
        <button type="button" className="btn btn-primary btn-block" onClick={(e) => askConfirmation(e.currentTarget)} disabled={busy}>
          {closing ? "Cerrando…" : "Cerrar salida"}
        </button>
      ) : (
        <a href={`#/b/${billId}`} className="btn btn-ghost btn-block">Ir a Boletas</a>
      ))}
    </section>
  );
}

/** El total de la salida, quiénes participan, lo que paga cada uno y, al final, el cierre de la cuenta. */
export function Resumen({ mesa, pagos }: { mesa: MesaModel; pagos: PagosModel }) {
  const { closed, members, uid, payers, receivesMoney } = mesa;
  const [shareTrigger, setShareTrigger] = useState<HTMLButtonElement | null>(null);
  const isMember = members.some((m) => m.user_id === uid);
  const people = [...members].sort((a, b) => Number(b.user_id === uid) - Number(a.user_id === uid));
  // Al cerrar, la pantalla vuelve arriba para que se vea «Salida cerrada».
  const wasClosed = useRef(closed);
  useEffect(() => {
    if (closed && !wasClosed.current) window.scrollTo(0, 0);
    wasClosed.current = closed;
  }, [closed]);
  return (
    <>
      <div className="mesa-head">
        <div>
          <h1>{closed ? "Salida cerrada" : "Resumen"}</h1>
          {closed && <p className="ink-2">Quedó guardada en Mis salidas.</p>}
        </div>
        {closed && isMember && (
          <button type="button" className="btn btn-primary btn-sm" onClick={(e) => setShareTrigger(e.currentTarget)}>
            Compartir resumen
          </button>
        )}
      </div>
      <TableTotal mesa={mesa} />
      <Participants mesa={mesa} people={people} />
      <Members mesa={mesa} people={people} />
      {members.length > 1 && payers.size > 0 && (
        <section className="resumen-card"><Settlement mesa={mesa} pagos={pagos} actions /></section>
      )}
      {receivesMoney && <PayoutCard pagos={pagos} uid={uid} closed={closed} />}
      {!closed && <CloseCard mesa={mesa} />}
      {shareTrigger && (
        <ShareSummarySheet trigger={shareTrigger} mesa={mesa} pagos={pagos} onDismiss={() => setShareTrigger(null)} />
      )}
    </>
  );
}
