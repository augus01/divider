import { closingAmounts, settleUp } from "@/features/cuenta";
import { money } from "@/shared/format";
import { describeLines } from "../domain/tableView";
import type { MesaModel } from "../hooks/useMesa";

/** Quién le transfiere a quién. */
function Settlement({ mesa }: { mesa: MesaModel }) {
  const { bill, members, split, ready, payers, closed, done, uid, cur, nameOf, paidOf, tipTotal } = mesa;
  const transfers = payers.size > 1 && (closed || done)
    ? settleUp(closed ? Object.fromEntries(members.map((m) => [m.user_id, paidOf(m.user_id)])) : closingAmounts(split, members), ready, bill.host_id)
    : [];
  const [onlyPayer] = payers;
  if (members.length > 1 && payers.size > 1) {
    return (
      <div role="group" aria-label="Transferencias" style={{ marginTop: 16 }}>
        <p className="eyebrow">Transferencias{transfers.length > 0 && tipTotal > 0 ? " · con propina" : ""}</p>
        {transfers.map(({ from, to, amount }) => (
          <div key={`${from}-${to}`} className="debe-row">
            <span style={{ flex: 1, minWidth: 0, fontSize: 15 }}>
              {from === uid ? `Le transfieres a ${nameOf(to)}` : to === uid ? `${nameOf(from)} te transfiere` : `${nameOf(from)} le transfiere a ${nameOf(to)}`}
            </span>
            <span className="num" style={{ fontSize: 16, fontWeight: 500 }}>{money(amount, cur)}</span>
          </div>
        ))}
        {!transfers.length && (
          <p style={{ marginTop: 6, fontSize: 13, color: "var(--on-panel-muted)" }}>
            {closed || done ? "Nadie le debe a nadie." : "Cuando todo tenga dueño verás quién le transfiere a quién."}
          </p>
        )}
      </div>
    );
  }
  if (onlyPayer === undefined || (ready.length === 1 && onlyPayer === bill.host_id)) return null;
  return (
    <p style={{ marginTop: 6, fontSize: 13, color: "var(--on-panel-muted)" }}>
      {ready.length > 1 && `Un solo monto por persona, sumando ${ready.length} boletas. `}
      {onlyPayer === uid ? "Todos te transfieren a ti." : `Todos le transfieren a ${nameOf(onlyPayer)}.`}
    </p>
  );
}

/** Lo que debe o pagó cada persona, con su detalle. */
export function EveryoneOwes({ mesa }: { mesa: MesaModel }) {
  const { members, split, uid, cur, closed, pct, tipTotal, finalOf, breakdownOf } = mesa;
  return (
    <section className="panel" style={{ padding: 24 }} aria-label={closed ? "Cada uno pagó" : "Cada uno debe"}>
      <p className="eyebrow">{closed ? "Cada uno pagó" : "Cada uno debe"}</p>
      <div style={{ marginTop: 12 }}>
        {members.map((m) => {
          const owed = finalOf(m.user_id);
          const breakdown = breakdownOf(m.user_id);
          const me = m.user_id === uid;
          return (
            <div key={m.user_id} className="debe-row">
              <span className={`avatar${me ? " me" : ""}`} aria-hidden="true">{(me ? "Tú" : m.name).charAt(0).toUpperCase()}</span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontSize: 16, fontWeight: 500 }}>{me ? "Tú" : m.name}</span>
                {(split.lines[m.user_id] ?? []).length > 0 && (
                  <span style={{ display: "block", marginTop: 2, fontSize: 13, lineHeight: 1.35, color: "var(--on-panel-muted)" }}>
                    {describeLines(split.lines[m.user_id])}
                  </span>
                )}
                {breakdown && <span className="num" style={{ display: "block", marginTop: 4, fontSize: 13, color: "var(--on-panel-2)" }}>{breakdown}</span>}
              </span>
              {closed || owed > 0
                ? <span className="num" style={{ fontSize: 18, fontWeight: 500 }}>{money(owed, cur)}</span>
                : <span style={{ fontSize: 14, color: "var(--on-panel-muted)" }}>Eligiendo</span>}
            </div>
          );
        })}
      </div>
      <div className="bar" style={{ marginTop: 16 }}><div style={{ width: `${pct}%` }} /></div>
      <p className="num" style={{ marginTop: 10, fontSize: 13, color: "var(--on-panel-muted)" }}>{money(split.assigned, cur)} de {money(split.tableTotal, cur)} asignados{tipTotal > 0 && ", sin contar propina"}</p>
      <Settlement mesa={mesa} />
    </section>
  );
}
