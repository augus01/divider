import { useEffect, useRef, useState } from "react";
import type { Transfer } from "@/features/cuenta";
import { copyText, shareText } from "@/shared/shareText";
import { isPaid } from "../domain/payments";
import { transferText } from "../domain/payout";
import type { PagosModel } from "../hooks/usePagos";

type Props = { pagos: PagosModel; transfer: Transfer; amount: string; uid: string; expired: boolean; nameOf: (u: string) => string };

/** Lo que se puede hacer con una transferencia: copiar o compartir los datos y, si es propia, marcarla como pagada. */
export function TransferActions({ pagos, transfer, amount, uid, expired, nameOf }: Props) {
  const [note, setNote] = useState<string | null>(null);
  const timer = useRef<number>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const { from, to } = transfer;
  const paid = isPaid(pagos.payments, transfer);
  const details = expired ? undefined : pagos.details.find((d) => d.user_id === to);

  async function run(action: (text: string) => Promise<string | null>) {
    if (!details) return;
    const feedback = await action(transferText(details, amount));
    clearTimeout(timer.current);
    setNote(feedback);
    timer.current = window.setTimeout(() => setNote(null), 2000);
  }

  return (
    <>
      {!details && !expired && !paid && to !== uid && <p className="muted transfer-note">{nameOf(to)} todavía no agrega sus datos.</p>}
      <div className="transfer-actions">
        {details && !paid && (
          <>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => void run(copyText)}>Copiar</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => void run(shareText)}>Compartir</button>
          </>
        )}
        {from === uid && (
          <button type="button" className={`btn btn-sm ${paid ? "btn-ghost" : "btn-primary"}`} disabled={pagos.busy}
            onClick={() => void pagos.markPaid(to, !paid)}>{paid ? "Deshacer" : "Ya pagué"}</button>
        )}
      </div>
      <p role="status" className="transfer-note" style={{ color: "var(--menta-ink)" }}>{note}</p>
    </>
  );
}
