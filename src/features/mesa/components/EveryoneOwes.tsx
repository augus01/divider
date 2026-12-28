import { closingAmounts, settleUp, type Member } from "@/features/cuenta";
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
            {closed || done ? "Nadie le debe a nadie." : "Verás las transferencias cuando todo esté asignado."}
          </p>
        )}
      </div>
    );
  }
  if (onlyPayer === undefined || members.length < 2) return null;
  return (
    <p style={{ marginTop: 6, fontSize: 13, color: "var(--on-panel-muted)" }}>
      {onlyPayer === uid ? "Te transfieren a ti" : `Le transfieren a ${nameOf(onlyPayer)}`}
    </p>
  );
}

/** Total de una persona. Al tocarla se ve qué lo compone. */
function PersonRow({ mesa, member: m }: { mesa: MesaModel; member: Member }) {
  const { split, uid, cur, closed, finalOf, breakdownOf } = mesa;
  const owed = finalOf(m.user_id);
  const tip = split.tips[m.user_id] ?? 0;
  const lines = split.lines[m.user_id] ?? [];
  const breakdown = breakdownOf(m.user_id);
  const me = m.user_id === uid;
  const row = (
    <>
      <span className={`avatar${me ? " me" : ""}`} aria-hidden="true">{(me ? "Tú" : m.name).charAt(0).toUpperCase()}</span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontSize: 16, fontWeight: 500 }}>{me ? "Tú" : m.name}</span>
        {tip > 0 && <span className="num" style={{ display: "block", marginTop: 2, fontSize: 13, color: "var(--on-panel-muted)" }}>Incluye {money(tip, cur)} de propina</span>}
      </span>
      {closed || owed > 0
        ? <span className="num" style={{ fontSize: 18, fontWeight: 500 }}>{money(owed, cur)}</span>
        : <span style={{ fontSize: 14, color: "var(--on-panel-muted)" }}>Eligiendo</span>}
    </>
  );
  if (!lines.length) return <div className="debe-row">{row}</div>;
  return (
    <details className="debe-item">
      <summary className="debe-row">
        {row}
        <svg className="debe-chevron" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg>
      </summary>
      <div className="debe-detail">
        <p>{describeLines(lines)}</p>
        {breakdown && <p className="num">{breakdown}</p>}
      </div>
    </details>
  );
}

/** Lo que debe o pagó cada persona, con su detalle. */
export function EveryoneOwes({ mesa }: { mesa: MesaModel }) {
  const { members, split, cur, closed, pct } = mesa;
  return (
    <section className="panel" style={{ padding: 24 }} aria-label={closed ? "Cada uno pagó" : "Cada uno debe"}>
      <p className="eyebrow">{closed ? "Cada uno pagó" : "Cada uno debe"}</p>
      <div style={{ marginTop: 12 }}>
        {members.map((m) => <PersonRow key={m.user_id} mesa={mesa} member={m} />)}
      </div>
      <div className="bar" style={{ marginTop: 16 }}><div style={{ width: `${pct}%` }} /></div>
      <p className="num" style={{ marginTop: 10, fontSize: 13, color: "var(--on-panel-muted)" }}>{money(split.assigned, cur)} / {money(split.tableTotal, cur)} asignados</p>
      <Settlement mesa={mesa} />
    </section>
  );
}
