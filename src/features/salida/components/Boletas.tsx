import { money } from "@/shared/format";
import { go } from "@/shared/navigation";
import { useLocale } from "@/shared/useLocale";
import { SALIDA_COPY } from "../domain/copy";
import type { SalidaModel } from "../hooks/useSalida";
import { ReceiptDetail, ReceiptRow, UnfinishedReceipt } from "./ReceiptCards";

/** Las boletas de la salida y, dentro de cada una, sus ítems. */
export function Boletas({ salida }: { salida: SalidaModel }) {
  const t = SALIDA_COPY[useLocale()];
  const { billId, uid, cur, ready, unfinished, hasItems, detail, closed, isHost, finalOf, breakdownOf, missingItems, done, tipTotal } = salida;
  if (detail) return <ReceiptDetail salida={salida} receipt={detail} />;
  const breakdown = breakdownOf(uid);
  const statusPill = closed
    ? t.closedHeading
    : missingItems > 0
      ? t.unassignedCount(missingItems)
      : done
        ? t.allAssigned
        : null;
  return (
    <div>
      <div className="salida-head">
        <h2>{ready.length ? t.receiptsCount(ready.length) : t.receiptsPlain}</h2>
        {isHost && !closed && ready.length > 0 && (
          <button type="button" className="btn btn-ghost btn-sm" aria-label={t.addReceiptAria} onClick={() => go(`/b/${billId}/boleta/${crypto.randomUUID()}`)}>
            {t.addReceiptBtn}
          </button>
        )}
      </div>
      <section className="panel my-part-card" aria-label={t.yourPart}>
        <div className="topbar" style={{ minHeight: 0 }}>
          <p className="eyebrow">{t.yourPart}</p>
          {statusPill && (
            <span className={`pill ${missingItems > 0 && !closed ? "pill-brasa" : "pill-panel"}`}>
              {statusPill}
            </span>
          )}
        </div>
        <p className="num my-part-amount">{money(finalOf(uid), cur)}</p>
        {breakdown
          ? <p className="num my-part-sub">{breakdown}</p>
          : tipTotal > 0 && <p className="my-part-sub">{t.includesTip}</p>}
      </section>
      {!closed && ready.length > 0 && <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>{t.openReceiptHint(ready.length > 1, hasItems)}</p>}
      {ready.length
        ? ready.map((r) => <ReceiptRow key={r.id} salida={salida} receipt={r} />)
        : <p className="lede">{t.hostReviewing}</p>}
      {isHost && !closed && unfinished.map((r) => <UnfinishedReceipt key={r.id} salida={salida} receipt={r} />)}
    </div>
  );
}
