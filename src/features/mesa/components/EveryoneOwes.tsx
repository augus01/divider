import { settleUp, type Member } from "@/features/cuenta";
import { money } from "@/shared/format";
import { describeLines } from "../domain/tableView";
import type { MesaModel } from "../hooks/useMesa";

/** Quién le transfiere a quién. */
export function Settlement({ mesa }: { mesa: MesaModel }) {
  const { bill, members, ready, payers, closed, done, uid, cur, nameOf, amounts, tipTotal } = mesa;
  const [onlyPayer] = payers;
  if (onlyPayer === undefined || members.length < 2) return null;
  const transfers = payers.size > 1 && (closed || done)
    ? settleUp(amounts, ready, bill.host_id)
    : [];
  return (
    <div role="group" aria-label="Transferencias" className="settlement">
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
        <p className="muted" style={{ marginTop: 6, fontSize: 13 }}>
          {payers.size === 1
            ? onlyPayer === uid ? "Te transfieren a ti" : `Le transfieren a ${nameOf(onlyPayer)}`
            : closed || done ? "Nadie le debe a nadie." : "Verás las transferencias cuando todo esté asignado."}
        </p>
      )}
    </div>
  );
}

/** Total de una persona. Al tocarla se ve qué lo compone. Con `featured`, la propia va destacada y abierta. */
export function PersonRow({ mesa, member: m, featured = false }: { mesa: MesaModel; member: Member; featured?: boolean }) {
  const { split, uid, cur, closed, finalOf, breakdownOf } = mesa;
  const owed = finalOf(m.user_id);
  const tip = split.tips[m.user_id] ?? 0;
  const lines = split.lines[m.user_id] ?? [];
  const breakdown = breakdownOf(m.user_id);
  const me = m.user_id === uid;
  const mine = featured && me;
  const row = (
    <>
      <span className={`avatar${me ? " me" : ""}`} aria-hidden="true">{(me && !featured ? "Tú" : m.name).charAt(0).toUpperCase()}</span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 16, fontWeight: mine ? 600 : 500 }}>
          <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{me && !featured ? "Tú" : m.name}</span>
          {mine && <span className="pill pill-menta pill-you">Tú</span>}
        </span>
        {tip > 0 && <span className="num muted" style={{ display: "block", marginTop: 2, fontSize: 13 }}>Incluye {money(tip, cur)} de propina</span>}
      </span>
      {closed || split.owed[m.user_id] > 0
        ? <span className="num" style={{ fontSize: 18, fontWeight: mine ? 600 : 500 }}>{money(owed, cur)}</span>
        : <span className="muted" style={{ fontSize: 14 }}>Eligiendo</span>}
    </>
  );
  const label = mine ? { role: "group", "aria-label": "Tu parte" } : {};
  if (!lines.length) return <div className={`debe-row${mine ? " me" : ""}`} {...label}>{row}</div>;
  return (
    <details className={`debe-item${mine ? " me" : ""}`} open={mine || undefined} {...label}>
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
      <p className="num muted" style={{ marginTop: 10, fontSize: 13 }}>{money(split.assigned, cur)} / {money(split.tableTotal, cur)} asignados</p>
      <Settlement mesa={mesa} />
    </section>
  );
}
