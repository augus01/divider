import { useEffect, useRef, useState } from "react";
import type { Transfer } from "@/features/cuenta";
import { copyText, shareText } from "@/shared/shareText";
import { useLocale } from "@/shared/useLocale";
import { PAGOS_COPY } from "../domain/copy";
import { isPaid } from "../domain/payments";
import { transferText } from "../domain/payout";
import type { PagosModel } from "../hooks/usePagos";

type Props = { pagos: PagosModel; transfer: Transfer; uid: string; expired: boolean; nameOf: (u: string) => string };

/** Lo que se puede hacer con una transferencia: copiar o compartir los datos y, si es propia, marcarla como pagada. */
export function TransferActions({ pagos, transfer, uid, expired, nameOf }: Props) {
  const locale = useLocale();
  const t = PAGOS_COPY[locale];
  const [note, setNote] = useState<string | null>(null);
  const timer = useRef<number>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const { from, to } = transfer;
  const paid = isPaid(pagos.payments, transfer);
  const details = expired ? undefined : pagos.details.find((d) => d.user_id === to);

  async function run(action: (text: string) => Promise<string | null>) {
    if (!details) return;
    const feedback = await action(transferText(details));
    clearTimeout(timer.current);
    setNote(feedback);
    timer.current = window.setTimeout(() => setNote(null), 2000);
  }

  return (
    <>
      {!details && !expired && !paid && to !== uid && <p className="muted transfer-note">{t.noDetailsYet(nameOf(to))}</p>}
      <div className="transfer-actions">
        {details && !paid && (
          <>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => void run(copyText)}>{t.copyBtn}</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => void run(shareText)}>{t.shareBtn}</button>
          </>
        )}
        {from === uid && (
          <button type="button" className={`btn btn-sm ${paid ? "btn-ghost" : "btn-primary"}`} disabled={pagos.busy}
            onClick={() => void pagos.markPaid(to, !paid)}>{paid ? t.undoBtn : t.paidBtn}</button>
        )}
      </div>
      <p role="status" className="transfer-note" style={{ color: "var(--menta-ink)" }}>{note}</p>
    </>
  );
}
