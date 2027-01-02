import { money } from "@/shared/format";
import { useLocale } from "@/shared/useLocale";
import { COIN_SIDE_TEXT, gameTitle } from "../domain/gameCopy";
import { coinWon, isChanceGame, type GameRound, type RoundLeaderboard } from "../domain/games";
import type { RoundSurcharge } from "../domain/payout";
import { MINIGAMES_UI, type MinigamesUiCopy } from "../domain/uiCopy";

type LabelFn = (uid: string, name: string) => string;

function listMoney(items: { uid: string; name: string; amount: number }[], label: LabelFn, currency: string) {
  return items.map((item) => `${label(item.uid, item.name)} ${money(item.amount, currency)}`).join(", ");
}

function discountSummary(info: RoundSurcharge, label: LabelFn, currency: string, t: MinigamesUiCopy) {
  if (info.others.every((o) => o.discount === info.each)) {
    const names = info.others.map((o) => label(o.uid, o.name)).join(", ");
    return t.saveEach(names, info.others.length > 1, money(info.each, currency));
  }
  return t.discountsList(listMoney(info.others.map((o) => ({ uid: o.uid, name: o.name, amount: o.discount })), label, currency));
}

function extraSummary(info: RoundSurcharge, label: LabelFn, currency: string, t: MinigamesUiCopy) {
  if (info.losers.every((l) => l.extra === info.each)) {
    const names = info.losers.map((l) => label(l.uid, l.name)).join(", ");
    return t.addEach(names, info.losers.length > 1, money(info.each, currency));
  }
  return t.surchargesList(listMoney(info.losers.map((l) => ({ uid: l.uid, name: l.name, amount: l.extra })), label, currency));
}

/** Lista de participantes para una ronda de azar (Ruleta o Cara o sello). */
export function ChanceParticipants({ round, board, payout, uid, currency }: {
  round: GameRound; board: RoundLeaderboard; payout: RoundSurcharge | null; uid: string; currency: string;
}) {
  const t = MINIGAMES_UI[useLocale()];
  const label: LabelFn = (u, n) => (u === uid ? t.you : n);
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
                {isTarget && <span className="pill pill-indigo">{t.challengerPill}</span>}
              </span>
              <span className="muted" style={{ fontSize: 14 }}>{isTarget ? t.aboutToFlip : t.watching}</span>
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
        const hasAmount = discount > 0 || extra > 0;
        return (
          <li
            key={p.uid}
            className="list-row"
            style={{ background: freePass ? "var(--menta-soft)" : undefined }}
          >
            <span className="row" style={{ flex: 1, gap: 8, minWidth: 0 }}>
              <span style={{ fontSize: 17, fontWeight: 600 }}>{label(p.uid, p.name)}</span>
              {freePass && <span className="pill pill-menta">{t.noPayPill}</span>}
              {paysDouble && <span className="pill pill-brasa">{t.doublePayPill}</span>}
            </span>
            {hasAmount && (
              <span className="num" style={{ fontSize: 18, fontWeight: 500, color: discount > 0 ? "var(--menta-ink)" : "var(--brasa-ink)" }}>
                {discount > 0 ? `−${money(discount, currency)}` : `+${money(extra, currency)}`}
              </span>
            )}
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
  const locale = useLocale();
  const t = MINIGAMES_UI[locale];
  const label: LabelFn = (u, n) => (u === uid ? t.you : n);
  const closeNote = activeForClose ? "" : t.notIncludedInClose;

  if (isChanceGame(round.game)) {
    const won = round.game === "ruleta" || coinWon(round) === true;
    const coinText = round.coin_result ? COIN_SIDE_TEXT[locale][round.coin_result].toLowerCase() : "";
    const eyebrow = round.game === "ruleta"
      ? t.rouletteOutcomeEyebrow(number)
      : t.coinOutcomeEyebrow(number, coinText);
    const target = won ? info.others[0] : info.losers[0];
    const isSelf = target?.uid === uid;
    const targetName = target ? (isSelf ? t.you : target.name) : t.winnerFallback;
    const headline = won
      ? (isSelf ? t.youPayNothing : t.otherPaysNothing(targetName))
      : (isSelf ? t.youPayDouble : t.otherPaysDouble(targetName));
    const detail = info.extra === 0
      ? t.noAmountsYet
      : won
        ? t.chanceWonDetail(isSelf, targetName, money(info.extra, currency), extraSummary(info, label, currency, t))
        : t.chanceLostDetail(isSelf, targetName, money(info.extra, currency), discountSummary(info, label, currency, t));
    return (
      <section className="panel" aria-label={t.adjustmentResultAria}>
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
    ? t.fixedSurchargeHeader(money(round.castigo_amount ?? info.extra, currency))
    : t.pctSurchargeHeader(round.castigo_pct);

  if (guest) {
    return (
      <section className="panel" aria-label={t.surchargeResultAria}>
        <p className="eyebrow" style={{ fontWeight: 500 }}>
          {header} · {t.roundTab(number)} · {gameTitle(round.game, locale)}
        </p>
        <p style={{ marginTop: 10, fontWeight: 600 }}>{t.whoPaysSurcharge}</p>
        <dl style={{ margin: "6px 0 0" }}>
          {info.losers.map((payer) => (
            <div className="topbar" key={payer.uid}>
              <dt>{payer.name}{payer.uid === uid && t.youLowerParen}</dt>
              <dd className="num" style={{ margin: 0, fontSize: 24, color: "var(--brasa-on-panel)" }}>+{money(payer.extra, currency)}</dd>
            </div>
          ))}
        </dl>
        <p className="muted" style={{ marginTop: 10, fontSize: 14, lineHeight: 1.45 }}>
          {discountSummary(info, label, currency, t)}{closeNote}
        </p>
      </section>
    );
  }

  const tiedNote = info.losers.length > 1 ? (fixed ? t.tiedFixedNote : t.tiedPctNote) : "";
  const joinWord = locale === "en" ? " and " : " y ";
  const loserNames = info.losers.map((l) => (l.uid === uid ? (locale === "en" ? "you" : "tú") : l.name)).join(joinWord);
  return (
    <section className="panel">
      <p className="eyebrow" style={{ fontWeight: 500 }}>{fixed ? t.fixedToLast(header) : t.pctOnShare(header)}</p>
      <p className="num" style={{ marginTop: 10, fontSize: 48, fontWeight: 500, lineHeight: 1, letterSpacing: "-.04em", color: "var(--brasa-on-panel)" }}>
        +{money(info.extra, currency)}
      </p>
      <p style={{ marginTop: 10, fontSize: 14, lineHeight: 1.45, color: "#b3b3ba" }}>
        {t.paidByLosers(info.losers.length === 1 && info.losers[0].uid === uid, loserNames, info.losers.length > 1, tiedNote)}{" "}
        {discountSummary(info, label, currency, t)}{closeNote}
      </p>
    </section>
  );
}
