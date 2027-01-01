import { incoming, isPaid, ownTransfers, TransferActions, transferSentence, type PagosModel } from "@/features/pagos";
import { money } from "@/shared/format";
import { PAYOUT_DAYS } from "@/shared/retention";
import { useLocale } from "@/shared/useLocale";
import { SALIDA_DETAIL_COPY } from "../domain/copyDetail";
import { joinNames } from "../domain/tableView";
import type { SalidaModel } from "../hooks/useSalida";

type Props = { salida: SalidaModel; pagos: PagosModel; actions?: boolean };

/** A quien recibe plata le dice, en vivo, quiénes todavía no marcan su pago. */
function Incoming({ salida: { transfers, uid, nameOf }, pagos }: Props) {
  const locale = useLocale();
  const t = SALIDA_DETAIL_COPY[locale];
  const { total, pending } = incoming(transfers, pagos.payments, uid);
  if (!total) return null;
  return (
    <p role="status" className={`incoming${pending.length ? "" : " done"}`}>
      {pending.length ? t.incomingPending(pending.length, joinNames(pending.map(nameOf), locale)) : t.incomingDone(total)}
    </p>
  );
}

function Hint({ salida: { closed, done, payers, transfers, uid, nameOf } }: Pick<Props, "salida">) {
  const t = SALIDA_DETAIL_COPY[useLocale()];
  const [onlyPayer] = payers;
  if (closed || done) return transfers.length ? t.hintAllEvenOwn : t.hintNobodyOwes;
  if (payers.size > 1) return t.hintWaitAssigned;
  return onlyPayer === uid ? t.hintTransferToYou : t.hintTransferToOther(nameOf(onlyPayer));
}

/** Quién le debe a quién. Con `actions` y la cuenta cerrada, cada línea permite copiar los datos y marcar el pago. */
export function Settlement({ salida, pagos, actions = false }: Props) {
  const locale = useLocale();
  const t = SALIDA_DETAIL_COPY[locale];
  const { members, payers, closed, payoutsExpired, uid, cur, nameOf, tipTotal } = salida;
  if (!payers.size || members.length < 2) return null;
  const transfers = ownTransfers(salida.transfers, uid);
  const breakdown = salida.transferBreakdown(transfers);
  const settling = closed && pagos.loaded;
  return (
    <div role="group" aria-label={t.transfersTitle} className="settlement">
      <p className="eyebrow">{transfers.length > 0 && tipTotal > 0 ? t.transfersWithTip : t.transfersTitle}</p>
      {settling && <Incoming salida={salida} pagos={pagos} />}
      {breakdown.ownLine && <p className="transfer-own-summary num">{breakdown.ownLine}</p>}
      {transfers.map((tr, index) => {
        const paid = settling && isPaid(pagos.payments, tr);
        const amount = money(tr.amount, cur);
        const [before, after] = transferSentence(tr, uid, nameOf, paid, locale);
        const details = breakdown.byTransfer[index] ?? [];
        return (
          <div key={`${tr.from}-${tr.to}`} role="group" aria-label={`${before} ${amount} ${after}`.trim()} className="transfer">
            <details className="transfer-item">
              <summary className="transfer-line">
                <p>{before} <strong className="num">{amount}</strong> {after}</p>
                <span className="transfer-meta">
                  {settling && <span className={`pill ${paid ? "pill-menta" : "pill-brasa"}`}>{paid ? t.paidPill : t.pendingPill}</span>}
                  <svg className="debe-chevron" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg>
                </span>
              </summary>
              <div className="transfer-detail num">
                {details.map((line) => <p key={line}>{line}</p>)}
              </div>
            </details>
            {actions && settling && <TransferActions pagos={pagos} transfer={tr} uid={uid} expired={payoutsExpired} nameOf={nameOf} />}
          </div>
        );
      })}
      {!transfers.length && <p className="muted transfer-note"><Hint salida={salida} /></p>}
      {actions && transfers.length > 0 && !closed && (
        <p className="muted transfer-note">{t.transfersOpenHint}</p>
      )}
      {actions && settling && payoutsExpired && <p className="muted transfer-note">{t.payoutExpiredHint(PAYOUT_DAYS)}</p>}
      {actions && pagos.actionError && <div className="error" role="alert">{pagos.actionError}</div>}
      {actions && !pagos.loaded && pagos.loadError && (
        <div className="error" role="alert">
          {pagos.loadError} <button type="button" className="btn btn-ghost btn-sm" onClick={() => void pagos.reload()}>{t.retryBtn}</button>
        </div>
      )}
    </div>
  );
}
