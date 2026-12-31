import { incoming, isPaid, ownTransfers, TransferActions, transferSentence, type PagosModel } from "@/features/pagos";
import { money } from "@/shared/format";
import { PAYOUT_DAYS } from "@/shared/retention";
import { joinNames } from "../domain/tableView";
import type { MesaModel } from "../hooks/useMesa";

type Props = { mesa: MesaModel; pagos: PagosModel; actions?: boolean };

/** A quien recibe plata le dice, en vivo, quiénes todavía no marcan su pago. */
function Incoming({ mesa: { transfers, uid, nameOf }, pagos }: Props) {
  const { total, pending } = incoming(transfers, pagos.payments, uid);
  if (!total) return null;
  return (
    <p role="status" className={`incoming${pending.length ? "" : " done"}`}>
      {pending.length ? `${pending.length === 1 ? "Falta" : "Faltan"} por pagarte: ${joinNames(pending.map(nameOf))}` : total === 1 ? "Ya te pagaron" : "Ya te pagaron todos"}
    </p>
  );
}

function Hint({ mesa: { closed, done, payers, transfers, uid, nameOf } }: Pick<Props, "mesa">) {
  const [onlyPayer] = payers;
  if (closed || done) return transfers.length ? "No debes ni te deben nada." : "Nadie le debe a nadie.";
  if (payers.size > 1) return "Verás las transferencias cuando todo esté asignado.";
  return onlyPayer === uid ? "Te transfieren a ti" : `Le transfieren a ${nameOf(onlyPayer)}`;
}

/** Quién le debe a quién. Con `actions` y la cuenta cerrada, cada línea permite copiar los datos y marcar el pago. */
export function Settlement({ mesa, pagos, actions = false }: Props) {
  const { members, payers, closed, payoutsExpired, uid, cur, nameOf, tipTotal } = mesa;
  if (!payers.size || members.length < 2) return null;
  const transfers = ownTransfers(mesa.transfers, uid);
  const breakdown = mesa.transferBreakdown(transfers);
  const settling = closed && pagos.loaded;
  return (
    <div role="group" aria-label="Transferencias" className="settlement">
      <p className="eyebrow">Transferencias{transfers.length > 0 && tipTotal > 0 ? " · con propina" : ""}</p>
      {settling && <Incoming mesa={mesa} pagos={pagos} />}
      {breakdown.ownLine && <p className="transfer-own-summary num">{breakdown.ownLine}</p>}
      {transfers.map((t, index) => {
        const paid = settling && isPaid(pagos.payments, t);
        const amount = money(t.amount, cur);
        const [before, after] = transferSentence(t, uid, nameOf, paid);
        const details = breakdown.byTransfer[index] ?? [];
        return (
          <div key={`${t.from}-${t.to}`} role="group" aria-label={`${before} ${amount} ${after}`.trim()} className="transfer">
            <details className="transfer-item" open={actions || undefined}>
              <summary className="transfer-line">
                <p>{before} <strong className="num">{amount}</strong> {after}</p>
                <span className="transfer-meta">
                  {settling && <span className={`pill ${paid ? "pill-menta" : "pill-brasa"}`}>{paid ? "Pagado" : "Pendiente"}</span>}
                  <svg className="debe-chevron" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg>
                </span>
              </summary>
              <div className="transfer-detail num">
                {details.map((line) => <p key={line}>{line}</p>)}
              </div>
            </details>
            {actions && settling && <TransferActions pagos={pagos} transfer={t} uid={uid} expired={payoutsExpired} nameOf={nameOf} />}
          </div>
        );
      })}
      {!transfers.length && <p className="muted transfer-note"><Hint mesa={mesa} /></p>}
      {actions && transfers.length > 0 && !closed && (
        <p className="muted transfer-note">Cuando se cierre la salida podrás copiar los datos y marcar tu pago.</p>
      )}
      {actions && settling && payoutsExpired && <p className="muted transfer-note">El plazo de {PAYOUT_DAYS} días para guardar los datos de transferencia ya venció.</p>}
      {actions && pagos.actionError && <div className="error" role="alert">{pagos.actionError}</div>}
      {actions && !pagos.loaded && pagos.loadError && (
        <div className="error" role="alert">
          {pagos.loadError} <button type="button" className="btn btn-ghost btn-sm" onClick={() => void pagos.reload()}>Reintentar</button>
        </div>
      )}
    </div>
  );
}
