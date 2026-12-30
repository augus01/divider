import { money } from "@/shared/format";
import { MAX_AMOUNT_MESSAGE } from "@/shared/errors";
import { parseAmount } from "@/shared/receipt";
import { exceedsMaxAmount, isMissingReviewAmount, type ReadingRow } from "../domain/review";

const PEN = (c: string) => <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20h4L19 9l-4-4L4 16v4z" /></svg>;
const PLUS = <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>;

const warnDot = (text: string) => <><span className="dot" style={{ width: 8, height: 8, background: "var(--brasa)" }} />{text}</>;

type ReviewTableProps = {
  rows: ReadingRow[];
  editing: string | null;
  currency: string;
  read: boolean;
  itemCount: number;
  onEdit: (key: string | null) => void;
  onDone: (key: string) => void;
  onUpdate: (key: string, patch: Partial<ReadingRow>) => void;
  onRemove: (key: string) => void;
  onAdd: (kind: ReadingRow["kind"]) => void;
};

/** Tabla de ítems escaneados con columna de cantidad y marcas «Por revisar». */
export function ReviewTable({
  rows, editing, currency, read, itemCount, onEdit, onDone, onUpdate, onRemove, onAdd,
}: ReviewTableProps) {
  return (
    <div>
      <div className="topbar" style={{ minHeight: 0, marginBottom: 8 }}>
        <p className="eyebrow">{read ? "Lo que leímos" : "Gastos"}</p>
        <p className="eyebrow">{itemCount} {itemCount === 1 ? "ítem" : "ítems"}</p>
      </div>
      <div className="list">
        <div className="read-head" aria-hidden="true">
          <span>Cant.</span>
          <span>Detalle</span>
          <span style={{ textAlign: "right" }}>Monto</span>
        </div>
        {rows.map((r) => {
          const v = parseAmount(r.amount);
          const tooBig = exceedsMaxAmount(r.amount);
          const missing = tooBig || isMissingReviewAmount(r);
          const flagged = missing || Boolean(r.needsReview);
          const warningText = missing
            ? (tooBig ? MAX_AMOUNT_MESSAGE : "Falta el monto")
            : (r.reviewReason ?? "Por revisar");
          const warningId = `review-amount-${r.key}`;
          if (editing === r.key) {
            return (
              <div key={r.key} className="edit-row">
                <div className="edit-grid">
                  {r.kind === "item"
                    ? <label><span className="eyebrow">Cant.</span><input className="field mono" inputMode="numeric" value={r.qty || ""}
                        onChange={(e) => onUpdate(r.key, { qty: parseInt(e.target.value.replace(/\D/g, "").slice(0, 4), 10) || 0 })} /></label>
                    : null}
                  <label style={{ gridColumn: r.kind === "item" ? undefined : "1 / 3" }}>
                    <span className="eyebrow">{r.kind === "item" ? "Detalle" : "Descuento"}</span>
                    <input className="field" autoFocus value={r.name} placeholder={r.kind === "item" ? "Ej: Pizza" : "Descuento"}
                      onChange={(e) => onUpdate(r.key, { name: e.target.value })} />
                  </label>
                  <label>
                    <span className="eyebrow">Monto</span>
                    <input className="field mono" inputMode="numeric" maxLength={15} value={r.amount} placeholder="0"
                      aria-invalid={missing || undefined} aria-describedby={flagged ? warningId : undefined}
                      onChange={(e) => onUpdate(r.key, { amount: e.target.value })} />
                  </label>
                </div>
                {flagged && <p id={warningId} className="row" style={{ gap: 6, fontSize: 13, color: "var(--brasa-ink)" }}>{warnDot(warningText)}</p>}
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => onRemove(r.key)}>Quitar</button>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => onDone(r.key)}>Listo</button>
                </div>
              </div>
            );
          }
          return (
            <button key={r.key} type="button" className={`read-row${flagged ? " warn" : ""}`} onClick={() => onEdit(r.key)}
              aria-label={`Editar ${r.name || "ítem sin nombre"}`} aria-describedby={flagged ? warningId : undefined}>
              <span className="read-line">
                <span className={`read-qty${r.kind === "item" ? " mono" : " muted"}`}>
                  {r.kind === "item" ? (r.qty || "—") : "—"}
                </span>
                <span className="read-name" style={{ color: r.kind === "discount" ? "var(--menta-ink)" : undefined }}>
                  <span>{r.name || "Sin nombre"}</span>
                  {r.fresh && <span className="chip chip-indigo" style={{ height: 22, fontSize: 12 }}>Nuevo</span>}
                  {flagged && <span className="chip chip-warn">Por revisar</span>}
                </span>
                <span className="row num" style={{ gap: 10, fontSize: 15, color: r.kind === "discount" ? "var(--menta-ink)" : undefined }}>
                  {!v ? "—" : `${r.kind === "discount" ? "−" : ""}${money(v, currency)}`}{PEN(flagged ? "#c2370a" : "#9a9aa2")}
                </span>
              </span>
              {flagged && <span id={warningId} className="row" style={{ gap: 6, fontSize: 13, color: "var(--brasa-ink)" }}>{warnDot(warningText)}</span>}
            </button>
          );
        })}
      </div>
      <div className="row" style={{ gap: 4, marginTop: 4, flexWrap: "wrap" }}>
        <button type="button" className="link-btn" onClick={() => onAdd("item")}>{PLUS}Agregar un ítem que falta</button>
        <button type="button" className="link-btn" onClick={() => onAdd("discount")}>{PLUS}Descuento</button>
      </div>
    </div>
  );
}
