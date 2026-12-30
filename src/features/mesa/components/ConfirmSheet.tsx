import { Fragment } from "react";
import { ModalSheet } from "@/components/ModalSheet";
import { receiptTip } from "@/features/cuenta";
import { money } from "@/shared/format";
import type { MesaModel } from "../hooks/useMesa";

/** Confirma cerrar la mesa o quitar una boleta. */
export function ConfirmSheet({ mesa }: { mesa: MesaModel }) {
  const { confirming, closed, busy, ready, split, tipTotal, cur, actionError, members, nameOf, finalOf, gameLabel, receiptName, dismissConfirmation, removeReceipt, close } = mesa;
  if (!confirming || closed) return null;
  const played = members.some((m) => gameLabel(m.user_id));
  return (
    <ModalSheet labelledBy="confirm-title" trigger={confirming.trigger} onDismiss={dismissConfirmation} dismissible={!busy}>
      <div className="sheet">
        <h2 id="confirm-title">{confirming.receipt ? `¿Quitar "${receiptName(confirming.receipt)}"?` : "¿Cerrar la salida?"}</h2>
        <p className="ink-2">
          {confirming.receipt
            ? "También se borran sus gastos y quién los eligió."
            : "Los montos quedan guardados y no se pueden cambiar."}
        </p>
        {!confirming.receipt && (
          <dl className="close-breakdown num" aria-label="Desglose de la salida">
            {ready.map((r) => (
              <Fragment key={r.id}>
                <dt>{receiptName(r)}</dt><dd>{money(r.total ?? 0, cur)}</dd>
                <dt className="tip">{receiptTip(r) > 0 ? r.tip_amount != null ? "Propina" : `Propina ${r.tip_pct}%` : "Sin propina"}</dt><dd className="tip">{money(receiptTip(r), cur)}</dd>
              </Fragment>
            ))}
            <dt className="total">Total a pagar</dt><dd className="total">{money(split.tableTotal + tipTotal, cur)}</dd>
          </dl>
        )}
        {!confirming.receipt && played && (
          <>
            <h3 id="confirm-each" className="eyebrow">Cada uno paga, con el juego</h3>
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
          onClick={dismissConfirmation}>Cancelar</button>
        <button type="button" className="btn btn-primary btn-block" disabled={busy}
          onClick={() => void (confirming.receipt ? removeReceipt(confirming.receipt) : close())}>
          {busy && <span className="spinner" />} {confirming.receipt ? "Sí, quitar" : "Sí, cerrar"}
        </button>
      </div>
    </ModalSheet>
  );
}
