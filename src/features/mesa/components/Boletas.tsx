import { PayoutCard, type PagosModel } from "@/features/pagos";
import { money } from "@/shared/format";
import { go } from "@/shared/navigation";
import type { MesaModel } from "../hooks/useMesa";
import { ReceiptDetail, ReceiptRow, UnfinishedReceipt } from "./ReceiptCards";

/** Las boletas de la mesa y, dentro de cada una, sus ítems. */
export function Boletas({ mesa, pagos }: { mesa: MesaModel; pagos: PagosModel }) {
  const { billId, uid, cur, ready, unfinished, hasItems, detail, closed, isHost, finalOf, breakdownOf, receivesMoney, missingItems, done, tipTotal } = mesa;
  if (detail) return <ReceiptDetail mesa={mesa} receipt={detail} />;
  const breakdown = breakdownOf(uid);
  const statusPill = closed
    ? "Salida cerrada"
    : missingItems > 0
      ? `${missingItems} sin asignar`
      : done
        ? "Todo asignado"
        : null;
  return (
    <div>
      <div className="mesa-head">
        <h2>{ready.length ? `Boletas (${ready.length})` : "Boletas"}</h2>
        {isHost && !closed && ready.length > 0 && (
          <button type="button" className="btn btn-ghost btn-sm" aria-label="Agregar otra boleta" onClick={() => go(`/b/${billId}/boleta/${crypto.randomUUID()}`)}>
            + Boleta
          </button>
        )}
      </div>
      <section className="panel my-part-card" aria-label="Tu parte">
        <div className="topbar" style={{ minHeight: 0 }}>
          <p className="eyebrow">Tu parte</p>
          {statusPill && (
            <span className={`pill ${missingItems > 0 && !closed ? "pill-brasa" : "pill-panel"}`}>
              {statusPill}
            </span>
          )}
        </div>
        <p className="num my-part-amount">{money(finalOf(uid), cur)}</p>
        {breakdown
          ? <p className="num my-part-sub">{breakdown}</p>
          : tipTotal > 0 && <p className="my-part-sub">Incluye propina</p>}
      </section>
      {receivesMoney && <PayoutCard pagos={pagos} uid={uid} closed={closed} onlyMissing />}
      {!closed && ready.length > 0 && <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>Abre {ready.length > 1 ? "una" : "la"} boleta para {hasItems ? "elegir tus gastos" : "ver el detalle"}.</p>}
      {ready.length
        ? ready.map((r) => <ReceiptRow key={r.id} mesa={mesa} receipt={r} />)
        : <p className="lede">El anfitrión está revisando la boleta.</p>}
      {isHost && !closed && unfinished.map((r) => <UnfinishedReceipt key={r.id} mesa={mesa} receipt={r} />)}
    </div>
  );
}
