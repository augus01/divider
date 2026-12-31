import { useState } from "react";
import { payoutFormNotice } from "@/shared/retention";
import { useLocale } from "@/shared/useLocale";
import { PAGOS_COPY } from "../domain/copy";
import type { PagosModel } from "../hooks/usePagos";
import { PayoutSheet } from "./PayoutSheet";

/** Pide sus datos a quien va a recibir plata y, cuando ya están, permite corregirlos. Con `onlyMissing` solo los pide. */
export function PayoutCard({ pagos, uid, closed, onlyMissing = false }: { pagos: PagosModel; uid: string; closed: boolean; onlyMissing?: boolean }) {
  const locale = useLocale();
  const t = PAGOS_COPY[locale];
  const [trigger, setTrigger] = useState<HTMLButtonElement | null>(null);
  const mine = pagos.details.find((d) => d.user_id === uid);
  if (!pagos.loaded || (mine && onlyMissing && !trigger)) return null;
  return (
    <section className={`payout-card${mine ? "" : " missing"}`} aria-label={t.cardAria}>
      <div>
        <h2>{mine ? t.cardTitleMine : t.cardTitleMissing}</h2>
        <p className="ink-2">
          {mine ? t.endsIn(mine.bank, mine.account_number.slice(-4)) : closed
            ? t.closedMissingHint
            : payoutFormNotice(locale)}
        </p>
      </div>
      <button type="button" className={`btn btn-sm ${mine ? "btn-ghost" : "btn-primary"}`} onClick={(e) => setTrigger(e.currentTarget)}>
        {mine ? t.editBtn : t.addBtn}
      </button>
      {trigger && <PayoutSheet trigger={trigger} initial={mine} onSave={pagos.saveDetails} onDismiss={() => setTrigger(null)} />}
    </section>
  );
}
