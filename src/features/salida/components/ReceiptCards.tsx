import { TipPicker } from "@/components/TipPicker";
import { equalShares, receiptTip, type Receipt } from "@/features/cuenta";
import { money } from "@/shared/format";
import type { Locale } from "@/shared/locale";
import { appHref } from "@/shared/navigation";
import { useLocale } from "@/shared/useLocale";
import { SALIDA_COPY } from "../domain/copy";
import { SALIDA_DETAIL_COPY } from "../domain/copyDetail";
import type { SalidaModel } from "../hooks/useSalida";
import { ItemList } from "./ItemList";
import { ReceiptPhoto } from "./ReceiptPhoto";

type CardProps = { salida: SalidaModel; receipt: Receipt };

const receiptSummary = (r: Receipt, cur: string, locale: Locale) => {
  const t = SALIDA_DETAIL_COPY[locale];
  const tip = receiptTip(r);
  const tipText = tip > 0
    ? r.tip_amount != null ? t.tipPlusAmount(money(tip, cur)) : t.tipPlusPct(r.tip_pct, money(tip, cur))
    : t.noTipDot;
  return `${r.split_mode === "equal" ? t.splitEqualWord : t.splitItemsWord} · ${money(r.total ?? 0, cur)}${tipText}`;
};

function PayerLine({ salida, receipt: r }: CardProps) {
  const t = SALIDA_DETAIL_COPY[useLocale()];
  const { members, payerOf, nameOf, receiptName, isHost, closed, busy, setPayer } = salida;
  const payer = payerOf(r);
  if (!isHost || closed || members.length < 2) return <p className="receipt-payer">{t.paidByPrefix} <strong>{nameOf(payer)}</strong></p>;
  return (
    <label className="receipt-payer">{t.paidByPrefix}
      <select value={payer} disabled={busy} aria-label={t.whoPaidAria(receiptName(r))} onChange={(e) => void setPayer(r, e.target.value)}>
        {members.map((m) => <option key={m.user_id} value={m.user_id}>{nameOf(m.user_id)}</option>)}
      </select>
    </label>
  );
}

function TipLine({ salida: { isHost, closed, busy, receiptName, setTip }, receipt: r }: CardProps) {
  const t = SALIDA_DETAIL_COPY[useLocale()];
  if (!isHost || closed) return null;
  return <TipPicker confirm label={t.tipOfAria(receiptName(r))} value={r.tip_pct} amount={r.tip_amount ?? null} disabled={busy}
    onChange={(next) => void setTip(r, next)} />;
}

/** Fila de una boleta cuando la salida tiene varias. */
export function ReceiptRow({ salida, receipt: r }: CardProps) {
  const locale = useLocale();
  const tc = SALIDA_COPY[locale];
  const t = SALIDA_DETAIL_COPY[locale];
  const { billId, items, split, cur, receiptName } = salida;
  const unowned = r.split_mode === "equal" ? 0
    : items.filter((i) => i.kind === "item" && i.receipt_id === r.id && (split.remainingByItem[i.id] ?? i.qty) > 0).length;
  return (
    <section className="receipt-card" aria-label={receiptName(r)}>
      <a href={appHref(`/b/${billId}/detalle/${r.id}`)} aria-label={t.viewReceiptAria(receiptName(r))}>
        <span>
          <span className="name">{receiptName(r)}</span>
          <span className="sub num">
            {receiptSummary(r, cur, locale)}
            {unowned > 0 && <> · <span style={{ color: "var(--brasa-ink)" }}>{tc.unassignedCount(unowned)}</span></>}
          </span>
        </span>
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 5l7 7-7 7" /></svg>
      </a>
      <PayerLine salida={salida} receipt={r} />
      <TipLine salida={salida} receipt={r} />
    </section>
  );
}

/** Una boleta abierta: quién pagó, propina e ítems. */
export function ReceiptDetail({ salida, receipt: r }: CardProps) {
  const locale = useLocale();
  const tc = SALIDA_COPY[locale];
  const t = SALIDA_DETAIL_COPY[locale];
  const { billId, uid, members, ready, cur, receiptName, isHost, closed, busy, askConfirmation, finalOf, breakdownOf } = salida;
  const mine = equalShares(r.total ?? 0, members).find((part) => part.userId === uid)?.amount ?? 0;
  const breakdown = breakdownOf(uid);
  return (
    <section className="receipt" aria-label={receiptName(r)}>
      <div className="receipt-nav">
        <a href={appHref(`/b/${billId}`)} className="link-btn" aria-label={t.backToReceiptsAria}>{t.backToReceiptsText}</a>
        {isHost && !closed && (
          <div className="receipt-actions">
            <a href={appHref(`/b/${billId}/revision/${r.id}`)} className="btn btn-ghost btn-sm" aria-label={t.editReceiptAria(receiptName(r))}>{t.editBtn}</a>
            <a href={appHref(`/b/${billId}/boleta/${r.id}`)} className="btn btn-ghost btn-sm" aria-label={t.changePhotoAria(receiptName(r))}>{t.changePhotoBtn}</a>
            {ready.length > 1 && (
              <button type="button" className="btn btn-ghost btn-sm" disabled={busy} aria-label={t.removeReceiptAria(receiptName(r))}
                onClick={(e) => askConfirmation(e.currentTarget, r)}>{t.removeBtn}</button>
            )}
          </div>
        )}
      </div>
      <div className="receipt-head">
        <div>
          <h2>{receiptName(r)}</h2>
          <p className="muted num" style={{ marginTop: 4, fontSize: 14 }}>{receiptSummary(r, cur, locale)}</p>
        </div>
        {r.photo_path && members.some((m) => m.user_id === uid) && <ReceiptPhoto billId={billId} receiptId={r.id} name={receiptName(r)} />}
      </div>
      <div className="receipt-facts">
        <PayerLine salida={salida} receipt={r} />
        <TipLine salida={salida} receipt={r} />
        <section className="num" aria-label={tc.yourPart}>
          <p><span>{t.yourShareOfOuting}</span> <strong>{money(finalOf(uid), cur)}</strong></p>
          {breakdown && <p className="muted">{breakdown}</p>}
        </section>
      </div>
      {r.split_mode === "equal" ? (
        <div className="list">
          <div className="list-row">
            <div>
              <p className="name">{t.betweenCount(members.length)}</p>
              <p className="sub">{closed ? t.equalClosedSub : t.equalOpenSub}</p>
            </div>
            <span className="pill pill-menta num">{tc.you} {money(mine, cur)}</span>
          </div>
        </div>
      ) : (
        <>
          {!closed && <h3 className="claim-title">{tc.chooseHeading}</h3>}
          <ItemList salida={salida} receiptId={r.id} />
        </>
      )}
    </section>
  );
}

/** Boleta que el anfitrión dejó a medias. */
export function UnfinishedReceipt({ salida: { billId, receiptName, busy, askConfirmation }, receipt: r }: CardProps) {
  const t = SALIDA_DETAIL_COPY[useLocale()];
  return (
    <section className="receipt" aria-label={t.unfinishedAria(receiptName(r))}>
      <div className="receipt-head" style={{ marginBottom: 0 }}>
        <div>
          <h3>{receiptName(r)}</h3>
          <p style={{ marginTop: 2, fontSize: 13, color: "var(--brasa-ink)" }}>{t.unfinishedHint}</p>
        </div>
        <div className="receipt-actions">
          <a href={appHref(`/b/${billId}/division/${r.id}`)} className="btn btn-primary btn-sm">{t.finishBtn}</a>
          <button type="button" className="btn btn-ghost btn-sm" disabled={busy} aria-label={t.removeReceiptAria(receiptName(r))}
            onClick={(e) => askConfirmation(e.currentTarget, r)}>{t.removeBtn}</button>
        </div>
      </div>
    </section>
  );
}
