import type { Member } from "@/features/cuenta";
import { money } from "@/shared/format";
import { useLocale } from "@/shared/useLocale";
import { SALIDA_COPY } from "../domain/copy";
import { describeLines } from "../domain/tableView";
import type { SalidaModel } from "../hooks/useSalida";

/** Total de una persona. Al tocarla se ve qué lo compone. Con `featured`, la propia va destacada y abierta. */
export function PersonRow({ salida, member: m, featured = false }: { salida: SalidaModel; member: Member; featured?: boolean }) {
  const locale = useLocale();
  const t = SALIDA_COPY[locale];
  const { split, uid, cur, closed, finalOf, breakdownOf } = salida;
  const owed = finalOf(m.user_id);
  const tip = split.tips[m.user_id] ?? 0;
  const lines = split.lines[m.user_id] ?? [];
  const breakdown = breakdownOf(m.user_id);
  const chanceWin = salida.chanceWinOf(m.user_id);
  const me = m.user_id === uid;
  const mine = featured && me;
  const row = (
    <>
      <span className={`avatar${me ? " me" : ""}`} aria-hidden="true">{(me && !featured ? t.you : m.name).charAt(0).toUpperCase()}</span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 16, fontWeight: mine ? 600 : 500 }}>
          <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{me && !featured ? t.you : m.name}</span>
          {mine && <span className="pill pill-menta pill-you">{t.you}</span>}
          {chanceWin && <span className="pill pill-menta">{chanceWin === "ruleta" ? t.wonRoulette : t.wonCoin}</span>}
        </span>
        {tip > 0 && <span className="num muted" style={{ display: "block", marginTop: 2, fontSize: 13 }}>{t.includesTipAmount(money(tip, cur))}</span>}
      </span>
      {closed || split.owed[m.user_id] > 0 || owed > 0 || chanceWin
        ? <span className="num" style={{ fontSize: 18, fontWeight: mine ? 600 : 500 }}>{money(owed, cur)}</span>
        : <span className="muted" style={{ fontSize: 14 }}>{t.choosing}</span>}
    </>
  );
  const label = mine ? { role: "group", "aria-label": t.yourPart } : {};
  if (!lines.length && !breakdown) return <div className={`debe-row${mine ? " me" : ""}`} {...label}>{row}</div>;
  return (
    <details className={`debe-item${mine ? " me" : ""}`} open={mine || undefined} {...label}>
      <summary className="debe-row">
        {row}
        <svg className="debe-chevron" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg>
      </summary>
      <div className="debe-detail">
        {lines.length > 0 && <p>{describeLines(lines, locale)}</p>}
        {breakdown && <p className="num">{breakdown}</p>}
      </div>
    </details>
  );
}

/** Lo que debe o paga cada persona, con su detalle. */
export function EveryoneOwes({ salida }: { salida: SalidaModel }) {
  const t = SALIDA_COPY[useLocale()];
  const { members, split, cur, closed, pct } = salida;
  const heading = closed ? t.everyonePays : t.everyoneOwes;
  return (
    <section className="panel" style={{ padding: 24 }} aria-label={heading}>
      <p className="eyebrow">{heading}</p>
      <div style={{ marginTop: 12 }}>
        {members.map((m) => <PersonRow key={m.user_id} salida={salida} member={m} />)}
      </div>
      <div className="bar" style={{ marginTop: 16 }}><div style={{ width: `${pct}%` }} /></div>
      <p className="num muted" style={{ marginTop: 10, fontSize: 13 }}>{t.assignedRatio(money(split.assigned, cur), money(split.tableTotal, cur))}</p>
    </section>
  );
}
