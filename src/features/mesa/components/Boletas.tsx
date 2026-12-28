import { money } from "@/shared/format";
import { go } from "@/shared/navigation";
import type { MesaModel } from "../hooks/useMesa";
import { ReceiptRow, ReceiptSection, UnfinishedReceipt } from "./ReceiptCards";

/** Las boletas de la mesa y, dentro de cada una, sus ítems. */
export function Boletas({ mesa }: { mesa: MesaModel }) {
  const { billId, uid, members, cur, ready, unfinished, hasItems, detail, closed, isHost, finalOf, breakdownOf } = mesa;
  const shown = detail ?? (ready.length === 1 ? ready[0] : undefined);
  const breakdown = breakdownOf(uid);
  return (
    <div>
      {detail && <a href={`#/b/${billId}`} className="link-btn" style={{ marginBottom: 4 }}>← Todas las boletas</a>}
      <div className="mesa-head">
        <div>
          {!detail && <h2>{ready.length > 1 ? `Boletas (${ready.length})` : "Boletas"}</h2>}
          <section className="ink-2 num" aria-label="Tu parte">
            <p>{closed ? "Pagaste" : "Tu parte"} <strong>{money(finalOf(uid), cur)}</strong></p>
            {breakdown && <p style={{ fontSize: 13 }}>{breakdown}</p>}
          </section>
        </div>
        {isHost && !closed && !detail && ready.length > 0 && (
          <button type="button" className="btn btn-ghost btn-sm" aria-label="Agregar otra boleta" onClick={() => go(`/b/${billId}/boleta/${crypto.randomUUID()}`)}>
            + Boleta
          </button>
        )}
      </div>
      {!closed && hasItems && (detail || ready.length < 2) && members.length > 1 && detail?.split_mode !== "equal" && (
        <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>
          {isHost ? "Reclama lo tuyo o usa Dividir para elegir con quién lo compartes." : "Reclama lo tuyo. Solo el anfitrión puede usar Dividir."}
        </p>
      )}
      {!closed && !detail && ready.length > 1 && <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>Toca una boleta para reclamar lo tuyo.</p>}
      {shown
        ? <ReceiptSection key={shown.id} mesa={mesa} receipt={shown} />
        : ready.length
          ? ready.map((r) => <ReceiptRow key={r.id} mesa={mesa} receipt={r} />)
          : <p className="lede">Todavía no hay ítems. El anfitrión está revisando la boleta.</p>}
      {isHost && !closed && !detail && unfinished.map((r) => <UnfinishedReceipt key={r.id} mesa={mesa} receipt={r} />)}
    </div>
  );
}
