import { TipPicker } from "@/components/TipPicker";
import { equalShares, receiptTip, type Receipt } from "@/features/cuenta";
import { money } from "@/shared/format";
import type { MesaModel } from "../hooks/useMesa";
import { ItemList } from "./ItemList";
import { ReceiptPhoto } from "./ReceiptPhoto";

type CardProps = { mesa: MesaModel; receipt: Receipt };

const receiptSummary = (r: Receipt, cur: string) => {
  const tip = receiptTip(r);
  const tipText = tip > 0
    ? r.tip_amount != null ? ` + propina ${money(tip, cur)}` : ` + propina ${r.tip_pct}% ${money(tip, cur)}`
    : " · sin propina";
  return `${r.split_mode === "equal" ? "Partes iguales" : "Por ítem"} · ${money(r.total ?? 0, cur)}${tipText}`;
};

function PayerLine({ mesa, receipt: r }: CardProps) {
  const { members, payerOf, nameOf, receiptName, isHost, closed, busy, setPayer } = mesa;
  const payer = payerOf(r);
  if (!isHost || closed || members.length < 2) return <p className="receipt-payer">Pagó <strong>{nameOf(payer)}</strong></p>;
  return (
    <label className="receipt-payer">Pagó
      <select value={payer} disabled={busy} aria-label={`Quién pagó ${receiptName(r)}`} onChange={(e) => void setPayer(r, e.target.value)}>
        {members.map((m) => <option key={m.user_id} value={m.user_id}>{nameOf(m.user_id)}</option>)}
      </select>
    </label>
  );
}

function TipLine({ mesa: { isHost, closed, busy, receiptName, setTip }, receipt: r }: CardProps) {
  if (!isHost || closed) return null;
  return <TipPicker confirm label={`Propina de ${receiptName(r)}`} value={r.tip_pct} amount={r.tip_amount ?? null} disabled={busy}
    onChange={(next) => void setTip(r, next)} />;
}

/** Fila de una boleta cuando la mesa tiene varias. */
export function ReceiptRow({ mesa, receipt: r }: CardProps) {
  const { billId, items, split, cur, receiptName } = mesa;
  const unowned = r.split_mode === "equal" ? 0
    : items.filter((i) => i.kind === "item" && i.receipt_id === r.id && (split.remainingByItem[i.id] ?? i.qty) > 0).length;
  return (
    <section className="receipt-card" aria-label={receiptName(r)}>
      <a href={`#/b/${billId}/detalle/${r.id}`} aria-label={`Ver boleta ${receiptName(r)}`}>
        <span>
          <span className="name">{receiptName(r)}</span>
          <span className="sub num">
            {receiptSummary(r, cur)}
            {unowned > 0 && <> · <span style={{ color: "var(--brasa-ink)" }}>{unowned} sin asignar</span></>}
          </span>
        </span>
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 5l7 7-7 7" /></svg>
      </a>
      <PayerLine mesa={mesa} receipt={r} />
      <TipLine mesa={mesa} receipt={r} />
    </section>
  );
}

/** Una boleta abierta: quién pagó, propina e ítems. */
export function ReceiptDetail({ mesa, receipt: r }: CardProps) {
  const { billId, uid, members, ready, cur, receiptName, isHost, closed, busy, askConfirmation, finalOf, breakdownOf } = mesa;
  const mine = equalShares(r.total ?? 0, members).find((part) => part.userId === uid)?.amount ?? 0;
  const breakdown = breakdownOf(uid);
  return (
    <section className="receipt" aria-label={receiptName(r)}>
      <div className="receipt-nav">
        <a href={`#/b/${billId}`} className="link-btn" aria-label="Volver a todas las boletas">← Boletas</a>
        {isHost && !closed && (
          <div className="receipt-actions">
            <a href={`#/b/${billId}/revision/${r.id}`} className="btn btn-ghost btn-sm" aria-label={`Editar boleta ${receiptName(r)}`}>Editar</a>
            <a href={`#/b/${billId}/boleta/${r.id}`} className="btn btn-ghost btn-sm" aria-label={`Cambiar foto de la boleta ${receiptName(r)}`}>Cambiar foto</a>
            {ready.length > 1 && (
              <button type="button" className="btn btn-ghost btn-sm" disabled={busy} aria-label={`Quitar boleta ${receiptName(r)}`}
                onClick={(e) => askConfirmation(e.currentTarget, r)}>Quitar</button>
            )}
          </div>
        )}
      </div>
      <div className="receipt-head">
        <div>
          <h2>{receiptName(r)}</h2>
          <p className="muted num" style={{ marginTop: 4, fontSize: 14 }}>{receiptSummary(r, cur)}</p>
        </div>
        {r.photo_path && members.some((m) => m.user_id === uid) && <ReceiptPhoto billId={billId} receiptId={r.id} name={receiptName(r)} />}
      </div>
      <div className="receipt-facts">
        <PayerLine mesa={mesa} receipt={r} />
        <TipLine mesa={mesa} receipt={r} />
        <section className="num" aria-label="Tu parte">
          <p><span>Tu parte de la salida</span> <strong>{money(finalOf(uid), cur)}</strong></p>
          {breakdown && <p className="muted">{breakdown}</p>}
        </section>
      </div>
      {r.split_mode === "equal" ? (
        <div className="list">
          <div className="list-row">
            <div>
              <p className="name">Entre {members.length} {members.length === 1 ? "persona" : "personas"}</p>
              <p className="sub">{closed ? "Se dividió parejo." : "Si entra alguien más, se vuelve a dividir."}</p>
            </div>
            <span className="pill pill-menta num">Tú {money(mine, cur)}</span>
          </div>
        </div>
      ) : (
        <>
          {!closed && <h3 className="claim-title">Elige tus gastos</h3>}
          <ItemList mesa={mesa} receiptId={r.id} />
        </>
      )}
    </section>
  );
}

/** Boleta que el anfitrión dejó a medias. */
export function UnfinishedReceipt({ mesa: { billId, receiptName, busy, askConfirmation }, receipt: r }: CardProps) {
  return (
    <section className="receipt" aria-label={`${receiptName(r)}, sin terminar`}>
      <div className="receipt-head" style={{ marginBottom: 0 }}>
        <div>
          <h3>{receiptName(r)}</h3>
          <p style={{ marginTop: 2, fontSize: 13, color: "var(--brasa-ink)" }}>Falta revisarla para sumarla a la salida</p>
        </div>
        <div className="receipt-actions">
          <a href={`#/b/${billId}/division/${r.id}`} className="btn btn-primary btn-sm">Terminar</a>
          <button type="button" className="btn btn-ghost btn-sm" disabled={busy} aria-label={`Quitar boleta ${receiptName(r)}`}
            onClick={(e) => askConfirmation(e.currentTarget, r)}>Quitar</button>
        </div>
      </div>
    </section>
  );
}
