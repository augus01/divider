import { Fragment } from "react";
import { ModalSheet } from "@/components/ModalSheet";
import { receiptTip } from "@/features/cuenta";
import { money } from "@/shared/format";
import { useLocale } from "@/shared/useLocale";
import { SALIDA_COPY } from "../domain/copy";
import type { SalidaModel } from "../hooks/useSalida";

/** Confirma cerrar la salida o quitar una boleta. */
export function ConfirmSheet({ salida }: { salida: SalidaModel }) {
  const t = SALIDA_COPY[useLocale()];
  const { confirming, closed, busy, ready, split, tipTotal, cur, actionError, members, nameOf, finalOf, gameLabel, receiptName, dismissConfirmation, removeReceipt, close } = salida;
  if (!confirming || closed) return null;
  const played = members.some((m) => gameLabel(m.user_id));
  return (
    <ModalSheet labelledBy="confirm-title" trigger={confirming.trigger} onDismiss={dismissConfirmation} dismissible={!busy}>
      <div className="sheet">
        <h2 id="confirm-title">{confirming.receipt ? t.confirmRemoveTitle(receiptName(confirming.receipt)) : t.confirmCloseTitle}</h2>
        <p className="ink-2">{confirming.receipt ? t.confirmRemoveBody : t.confirmCloseBody}</p>
        {!confirming.receipt && (
          <dl className="close-breakdown num" aria-label={t.closeBreakdownAria}>
            {ready.map((r) => (
              <Fragment key={r.id}>
                <dt>{receiptName(r)}</dt><dd>{money(r.total ?? 0, cur)}</dd>
                <dt className="tip">{receiptTip(r) > 0 ? r.tip_amount != null ? t.tipPlain : t.tipPctLabel(r.tip_pct) : t.noTip}</dt><dd className="tip">{money(receiptTip(r), cur)}</dd>
              </Fragment>
            ))}
            <dt className="total">{t.totalToPay}</dt><dd className="total">{money(split.tableTotal + tipTotal, cur)}</dd>
          </dl>
        )}
        {!confirming.receipt && played && (
          <>
            <h3 id="confirm-each" className="eyebrow">{t.eachPaysWithGame}</h3>
            <dl className="close-breakdown close-people num" aria-labelledby="confirm-each">
              {members.map((m) => {
                const game = gameLabel(m.user_id);
                return (
                  <Fragment key={m.user_id}>
                    <dt>{nameOf(m.user_id)}{game && <span className="tip"> {game}</span>}</dt><dd>{money(finalOf(m.user_id), cur)}</dd>
                  </Fragment>
                );
              })}
            </dl>
          </>
        )}
        {actionError && <div className="error" role="alert">{actionError}</div>}
        <button data-sheet-focus type="button" className="btn btn-ghost btn-block" disabled={busy}
          onClick={dismissConfirmation}>{t.cancel}</button>
        <button type="button" className="btn btn-primary btn-block" disabled={busy}
          onClick={() => void (confirming.receipt ? removeReceipt(confirming.receipt) : close())}>
          {busy && <span className="spinner" />} {confirming.receipt ? t.yesRemove : t.yesClose}
        </button>
      </div>
    </ModalSheet>
  );
}
