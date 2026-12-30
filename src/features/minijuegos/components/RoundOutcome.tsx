import { money } from "@/shared/format";
import { coinWon, GAMES, isChanceGame, type GameRound, type RoundLeaderboard } from "../domain/games";
import type { RoundSurcharge } from "../domain/payout";

type LabelFn = (uid: string, name: string) => string;

function listMoney(items: { uid: string; name: string; amount: number }[], label: LabelFn, currency: string) {
  return items.map((item) => `${label(item.uid, item.name)} ${money(item.amount, currency)}`).join(", ");
}

function discountSummary(info: RoundSurcharge, label: LabelFn, currency: string) {
  if (info.others.every((o) => o.discount === info.each)) {
    const names = info.others.map((o) => label(o.uid, o.name)).join(", ");
    return `${names} ${info.others.length > 1 ? "ahorran" : "ahorra"} ${money(info.each, currency)} cada uno.`;
  }
  return `Descuentos: ${listMoney(info.others.map((o) => ({ uid: o.uid, name: o.name, amount: o.discount })), label, currency)}.`;
}

function extraSummary(info: RoundSurcharge, label: LabelFn, currency: string) {
  if (info.losers.every((l) => l.extra === info.each)) {
    const names = info.losers.map((l) => label(l.uid, l.name)).join(", ");
    return `${names} ${info.losers.length > 1 ? "suman" : "suma"} ${money(info.each, currency)} cada uno.`;
  }
  return `Recargos: ${listMoney(info.losers.map((l) => ({ uid: l.uid, name: l.name, amount: l.extra })), label, currency)}.`;
}

/** Lista de participantes para una ronda de azar (Ruleta o Cara o sello). */
export function ChanceParticipants({ round, board, payout, uid, currency }: {
  round: GameRound; board: RoundLeaderboard; payout: RoundSurcharge | null; uid: string; currency: string;
}) {
  const label: LabelFn = (u, n) => (u === uid ? "Tú" : n);
  const extraByUid = new Map(payout?.losers.map((l) => [l.uid, l.extra]) ?? []);
  const discountByUid = new Map(payout?.others.map((o) => [o.uid, o.discount]) ?? []);

  if (!board.allDone) {
    return (
      <ol className="list" style={{ margin: 0, padding: 0, listStyle: "none" }} aria-live="polite">
        {board.pending.map((p) => {
          const isTarget = p.uid === round.target_user_id;
          return (
            <li key={p.uid} className="list-row">
              <span className="row" style={{ gap: 8, minWidth: 0 }}>
                <span style={{ fontSize: 17, fontWeight: 600 }}>{label(p.uid, p.name)}</span>
                {isTarget && <span className="pill pill-indigo">Se la juega</span>}
              </span>
              <span className="muted" style={{ fontSize: 14 }}>{isTarget ? "Por lanzar" : "Observando"}</span>
            </li>
          );
        })}
      </ol>
    );
  }

  const won = round.game === "ruleta" || coinWon(round) === true;
  return (
    <ol className="list" style={{ margin: 0, padding: 0, listStyle: "none" }} aria-live="polite">
      {board.done.map((p) => {
        const isTarget = p.uid === round.target_user_id;
        const freePass = isTarget && won;
        const paysDouble = isTarget && !won;
        const extra = extraByUid.get(p.uid) ?? 0;
        const discount = discountByUid.get(p.uid) ?? 0;
        return (
          <li
            key={p.uid}
            className="list-row"
            style={{ background: freePass ? "var(--menta-soft)" : undefined }}
          >
            <span className="row" style={{ flex: 1, gap: 8, minWidth: 0 }}>
              <span style={{ fontSize: 17, fontWeight: 600 }}>{label(p.uid, p.name)}</span>
              {freePass && <span className="pill pill-menta">No paga</span>}
              {paysDouble && <span className="pill pill-brasa">Paga doble</span>}
            </span>
            <span className="num" style={{ fontSize: 18, fontWeight: 500, color: discount > 0 ? "var(--menta-ink)" : extra > 0 ? "var(--brasa-ink)" : "var(--muted)" }}>
              {discount > 0 ? `−${money(discount, currency)}` : extra > 0 ? `+${money(extra, currency)}` : "$0"}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Tarjeta de resumen del ajuste para invitados o anfitrión en la pantalla de Ranking. */
export function PayoutPanel({ round, number, info, uid, currency, activeForClose, guest }: {
  round: GameRound; number: number; info: RoundSurcharge; uid: string; currency: string; activeForClose: boolean; guest: boolean;
}) {
  const label: LabelFn = (u, n) => (u === uid ? "Tú" : n);
  const closeNote = activeForClose ? "" : " Este ajuste no se incluye en el cierre.";

  if (isChanceGame(round.game)) {
    const won = round.game === "ruleta" || coinWon(round) === true;
    const eyebrow = round.game === "ruleta"
      ? `Ruleta · Ronda ${number} · Uno no paga`
      : `Cara o sello · Ronda ${number} · Salió ${round.coin_result ?? ""}`;
    const target = won ? info.others[0] : info.losers[0];
    const targetName = target ? (target.uid === uid ? "Tú" : target.name) : "Ganador";
    const headline = won
      ? (target?.uid === uid ? "No pagas" : `${targetName} no paga`)
      : (target?.uid === uid ? "Pagas doble" : `${targetName} paga doble`);
    const detail = info.extra === 0
      ? "Aún no hay montos asignados para esa persona. Cuando elijan sus consumos se actualizará en el resumen."
      : won
        ? `${target?.uid === uid ? "Ahorras" : `${targetName} ahorra`} ${money(info.extra, currency)}. ${extraSummary(info, label, currency)}`
        : `${target?.uid === uid ? "Pagas" : `${targetName} paga`} +${money(info.extra, currency)} extra. ${discountSummary(info, label, currency)}`;
    return (
      <section className="panel" aria-label="Resultado del ajuste">
        <p className="eyebrow" style={{ fontWeight: 500 }}>{eyebrow}</p>
        <p style={{ marginTop: 10, fontSize: 34, fontWeight: 600, lineHeight: 1.05, letterSpacing: "-.03em", color: won ? "var(--menta-on-panel)" : "var(--brasa-on-panel)" }}>
          {headline}
        </p>
        <p style={{ marginTop: 10, fontSize: 14, lineHeight: 1.45, color: "#b3b3ba" }}>
          {detail}{closeNote}
        </p>
      </section>
    );
  }

  const fixed = round.castigo_kind === "monto";
  const header = fixed
    ? `Recargo fijo ${money(round.castigo_amount ?? info.extra, currency)}`
    : `Recargo ${round.castigo_pct}%`;

  if (guest) {
    return (
      <section className="panel" aria-label="Resultado del recargo">
        <p className="eyebrow" style={{ fontWeight: 500 }}>
          {header} · Ronda {number} · {GAMES[round.game].t}
        </p>
        <p style={{ marginTop: 10, fontWeight: 600 }}>Quién paga el recargo</p>
        <dl style={{ margin: "6px 0 0" }}>
          {info.losers.map((payer) => (
            <div className="topbar" key={payer.uid}>
              <dt>{payer.name}{payer.uid === uid && " (tú)"}</dt>
              <dd className="num" style={{ margin: 0, fontSize: 24, color: "var(--brasa-on-panel)" }}>+{money(payer.extra, currency)}</dd>
            </div>
          ))}
        </dl>
        <p className="muted" style={{ marginTop: 10, fontSize: 14, lineHeight: 1.45 }}>
          {discountSummary(info, label, currency)}{closeNote}
        </p>
      </section>
    );
  }

  const tiedNote = info.losers.length > 1
    ? (fixed ? " (empate: se divide el monto fijo)" : " (empate: cada uno sobre lo suyo)")
    : "";
  return (
    <section className="panel">
      <p className="eyebrow" style={{ fontWeight: 500 }}>{fixed ? `${header} al último` : `${header} sobre su parte`}</p>
      <p className="num" style={{ marginTop: 10, fontSize: 48, fontWeight: 500, lineHeight: 1, letterSpacing: "-.04em", color: "var(--brasa-on-panel)" }}>
        +{money(info.extra, currency)}
      </p>
      <p style={{ marginTop: 10, fontSize: 14, lineHeight: 1.45, color: "#b3b3ba" }}>
        {info.losers.length === 1 && info.losers[0].uid === uid
          ? "Los pagas tú"
          : `Los paga${info.losers.length > 1 ? "n" : ""} ${info.losers.map((l) => (l.uid === uid ? "tú" : l.name)).join(" y ")}`}{" "}
        por quedar último{tiedNote}.{" "}
        {discountSummary(info, label, currency)}{closeNote}
      </p>
    </section>
  );
}
