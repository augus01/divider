import { PayoutCard, type PagosModel } from "@/features/pagos";
import { money } from "@/shared/format";
import { go } from "@/shared/navigation";
import type { MesaModel } from "../hooks/useMesa";
import { ReceiptDetail, ReceiptRow, UnfinishedReceipt } from "./ReceiptCards";
import { ReceiptPhoto } from "./ReceiptPhoto";

/** Las boletas de la mesa y, dentro de cada una, sus ítems. */
export function Boletas({ mesa, pagos }: { mesa: MesaModel; pagos: PagosModel }) {
  const { bill, billId, uid, cur, ready, unfinished, hasItems, detail, closed, isHost, finalOf, breakdownOf, receivesMoney } = mesa;
  if (detail) return <ReceiptDetail mesa={mesa} receipt={detail} />;
  const breakdown = breakdownOf(uid);
  return (
    <div>
      <div className="mesa-head">
        <div>
          <h2>{ready.length ? `Boletas (${ready.length})` : "Boletas"}</h2>
          <section className="ink-2 num" aria-label="Tu parte">
            <p>Tu parte <strong>{money(finalOf(uid), cur)}</strong></p>
            {breakdown && <p style={{ fontSize: 13 }}>{breakdown}</p>}
          </section>
        </div>
        {isHost && !closed && ready.length > 0 && (
          <button type="button" className="btn btn-ghost btn-sm" aria-label="Agregar otra boleta" onClick={() => go(`/b/${billId}/boleta/${crypto.randomUUID()}`)}>
            + Boleta
          </button>
        )}
      </div>
      <ReceiptPhoto billId={billId} path={bill.receipt_path} closed={closed} isHost={isHost} />
      {receivesMoney && <PayoutCard pagos={pagos} uid={uid} closed={closed} onlyMissing />}
      {!closed && ready.length > 0 && <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>Abre {ready.length > 1 ? "una" : "la"} boleta para {hasItems ? "elegir tus gastos" : "ver el detalle"}.</p>}
      {ready.length
        ? ready.map((r) => <ReceiptRow key={r.id} mesa={mesa} receipt={r} />)
        : <p className="lede">El anfitrión está revisando la boleta.</p>}
      {isHost && !closed && unfinished.map((r) => <UnfinishedReceipt key={r.id} mesa={mesa} receipt={r} />)}
    </div>
  );
}
