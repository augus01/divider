import { useEffect, useRef, useState } from "react";
import { PayoutCard, type PagosModel } from "@/features/pagos";
import { money } from "@/shared/format";
import { useLocale } from "@/shared/useLocale";
import { MESA_COPY } from "../domain/copy";
import { MESA_DETAIL_COPY } from "../domain/copyDetail";
import { closingStatus } from "../domain/tableView";
import type { MesaModel } from "../hooks/useMesa";
import { PersonRow } from "./EveryoneOwes";
import { Settlement } from "./Settlement";
import { ShareSummarySheet } from "./ShareSummarySheet";

function TableTotal({ mesa }: { mesa: MesaModel }) {
  const locale = useLocale();
  const tc = MESA_COPY[locale];
  const t = MESA_DETAIL_COPY[locale];
  const { split, cur, pct, done, hasItems, closed, members, ready, tipTotal, finalOf } = mesa;
  const total = closed ? members.reduce((sum, m) => sum + finalOf(m.user_id), 0) : split.tableTotal + tipTotal;
  return (
    <section className="panel" aria-label={t.outingTotalTitle}>
      <div className="topbar">
        <h2 style={{ fontFamily: "var(--font-body)", fontSize: 13, fontWeight: 500, lineHeight: 1.35, color: "var(--on-panel-muted)", letterSpacing: ".005em" }}>{t.outingTotalTitle}</h2>
        <span className="pill pill-panel">{t.receiptCount(ready.length)} · {tc.people(members.length)}</span>
      </div>
      <p className="num" style={{ marginTop: 8, fontSize: 56, fontWeight: 500, lineHeight: .95, letterSpacing: "-.045em" }}>{money(total, cur)}</p>
      <div className="bar" style={{ marginTop: 18 }}><div style={{ width: `${pct}%` }} /></div>
      <div className="topbar" style={{ marginTop: 10, minHeight: 0 }}>
        <span style={{ fontSize: 13 }}>{done && !hasItems ? t.equalSplitText : t.assignedOf(split.ownedCount, split.itemCount)}</span>
        <span className="mono" style={{ fontSize: 12, color: "var(--on-panel-muted)" }}>{tipTotal > 0 ? t.tipAmountLabel(money(tipTotal, cur)) : tc.noTip}</span>
      </div>
    </section>
  );
}

/** Quiénes están en la salida, con la persona que mira primero. */
function Participants({ mesa, people }: { mesa: MesaModel; people: MesaModel["members"] }) {
  const t = MESA_DETAIL_COPY[useLocale()];
  return (
    <section aria-labelledby="participants-title">
      <h2 id="participants-title" className="eyebrow">{t.inThisOuting(people.length)}</h2>
      <ul className="members-strip">
        {people.map((m) => {
          const me = m.user_id === mesa.uid;
          return (
            <li key={m.user_id} className={`member-chip${me ? " me" : ""}`}>
              <span className="mini-avatar" aria-hidden="true">{m.name.charAt(0).toUpperCase()}</span>
              {m.name}{me && t.youParen}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Members({ mesa, people }: { mesa: MesaModel; people: MesaModel["members"] }) {
  const locale = useLocale();
  const tc = MESA_COPY[locale];
  const t = MESA_DETAIL_COPY[locale];
  return (
    <section className="resumen-card" aria-label={mesa.closed ? tc.everyonePays : tc.everyoneOwes}>
      <h2 className="eyebrow">{t.membersHeading(people.length, mesa.closed)}</h2>
      <div style={{ marginTop: 8 }}>
        {people.map((m) => <PersonRow key={m.user_id} mesa={mesa} member={m} featured />)}
      </div>
    </section>
  );
}

function CloseCard({ mesa }: { mesa: MesaModel }) {
  const locale = useLocale();
  const t = MESA_DETAIL_COPY[locale];
  const { billId, split, tipTotal, cur, isHost, busy, closing, askConfirmation } = mesa;
  const { ready, label } = closingStatus(mesa, locale);
  return (
    <section className="close-card" aria-labelledby="close-title">
      <div className="topbar">
        <h2 id="close-title">{t.closeOutingTitle}</h2>
        <span className={`pill ${ready ? "pill-menta" : "pill-brasa"}`}>{label}</span>
      </div>
      {split.missing === 0 && (
        <p className="ink-2 num">{t.totalWithOptionalTip(money(split.tableTotal + tipTotal, cur), tipTotal > 0)}</p>
      )}
      {!isHost && <p className="ink-2">{t.hostCloses}</p>}
      {isHost && (ready ? (
        <button type="button" className="btn btn-primary btn-block" onClick={(e) => askConfirmation(e.currentTarget)} disabled={busy}>
          {closing ? t.closingBtn : t.closeOutingTitle}
        </button>
      ) : (
        <a href={`#/b/${billId}`} className="btn btn-ghost btn-block">{t.goToReceiptsBtn}</a>
      ))}
    </section>
  );
}

/** El total de la salida, quiénes participan, lo que paga cada uno y, al final, el cierre de la cuenta. */
export function Resumen({ mesa, pagos }: { mesa: MesaModel; pagos: PagosModel }) {
  const locale = useLocale();
  const tc = MESA_COPY[locale];
  const t = MESA_DETAIL_COPY[locale];
  const { closed, members, uid, payers, receivesMoney } = mesa;
  const [shareTrigger, setShareTrigger] = useState<HTMLButtonElement | null>(null);
  const isMember = members.some((m) => m.user_id === uid);
  const people = [...members].sort((a, b) => Number(b.user_id === uid) - Number(a.user_id === uid));
  const wasClosed = useRef(closed);
  useEffect(() => {
    if (closed && !wasClosed.current) window.scrollTo(0, 0);
    wasClosed.current = closed;
  }, [closed]);
  return (
    <>
      <div className="mesa-head">
        <div>
          <h1>{closed ? tc.closedHeading : t.summaryHeading}</h1>
          {closed && <p className="ink-2">{tc.closedLede}</p>}
        </div>
        {closed && isMember && (
          <button type="button" className="btn btn-primary btn-sm" onClick={(e) => setShareTrigger(e.currentTarget)}>
            {t.shareSummaryBtn}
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
