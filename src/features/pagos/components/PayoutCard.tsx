import { useState } from "react";
import { PAYOUT_FORM_NOTICE } from "@/shared/retention";
import type { PagosModel } from "../hooks/usePagos";
import { PayoutSheet } from "./PayoutSheet";

/** Pide sus datos a quien va a recibir plata y, cuando ya están, permite corregirlos. Con `onlyMissing` solo los pide. */
export function PayoutCard({ pagos, uid, closed, onlyMissing = false }: { pagos: PagosModel; uid: string; closed: boolean; onlyMissing?: boolean }) {
  const [trigger, setTrigger] = useState<HTMLButtonElement | null>(null);
  const mine = pagos.details.find((d) => d.user_id === uid);
  if (!pagos.loaded || (mine && onlyMissing && !trigger)) return null;
  return (
    <section className={`payout-card${mine ? "" : " missing"}`} aria-label="Tus datos de transferencia">
      <div>
        <h2>{mine ? "Tus datos de transferencia" : "Agrega tus datos para que te transfieran"}</h2>
        <p className="ink-2">
          {mine ? `${mine.bank} · termina en ${mine.account_number.slice(-4)}` : closed
            ? "Todavía falta que te paguen. Ingresa tus datos de transferencia para que puedan pagarte."
            : PAYOUT_FORM_NOTICE}
        </p>
      </div>
      <button type="button" className={`btn btn-sm ${mine ? "btn-ghost" : "btn-primary"}`} onClick={(e) => setTrigger(e.currentTarget)}>
        {mine ? "Editar" : "Agregar datos"}
      </button>
      {trigger && <PayoutSheet trigger={trigger} initial={mine} onSave={pagos.saveDetails} onDismiss={() => setTrigger(null)} />}
    </section>
  );
}
