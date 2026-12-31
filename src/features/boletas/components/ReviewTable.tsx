import { maxAmountMessage } from "@/shared/errors";
import { money } from "@/shared/format";
import { parseAmount } from "@/shared/receipt";
import { useLocale } from "@/shared/useLocale";
import { BOLETAS_COPY, translateReviewReason } from "../domain/copy";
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
  const locale = useLocale();
  const t = BOLETAS_COPY[locale];
  return (
    <div>
      <div className="topbar" style={{ minHeight: 0, marginBottom: 8 }}>
        <p className="eyebrow">{read ? t.tableReadHeading : t.tableManualHeading}</p>
        <p className="eyebrow">{t.itemCountLabel(itemCount)}</p>
      </div>
      <div className="list">
        <div className="read-head" aria-hidden="true">
          <span>{t.colQty}</span>
          <span>{t.colDetail}</span>
          <span style={{ textAlign: "right" }}>{t.colAmount}</span>
        </div>
        {rows.map((r) => {
          const v = parseAmount(r.amount);
          const tooBig = exceedsMaxAmount(r.amount);
          const missing = tooBig || isMissingReviewAmount(r);
          const flagged = missing || Boolean(r.needsReview);
          const warningText = missing
            ? (tooBig ? maxAmountMessage(locale) : t.missingAmount)
            : (r.reviewReason ? translateReviewReason(r.reviewReason, locale) : t.needsReview);
          const warningId = `review-amount-${r.key}`;
          if (editing === r.key) {
            return (
              <div key={r.key} className="edit-row">
                <div className="edit-grid">
                  {r.kind === "item"
                    ? <label><span className="eyebrow">{t.colQty}</span><input className="field mono" inputMode="numeric" value={r.qty || ""}
                        onChange={(e) => onUpdate(r.key, { qty: parseInt(e.target.value.replace(/\D/g, "").slice(0, 4), 10) || 0 })} /></label>
                    : null}
                  <label style={{ gridColumn: r.kind === "item" ? undefined : "1 / 3" }}>
                    <span className="eyebrow">{r.kind === "item" ? t.colDetail : t.discountLabel}</span>
                    <input className="field" autoFocus value={r.name} placeholder={r.kind === "item" ? t.itemPlaceholder : t.discountLabel}
                      onChange={(e) => onUpdate(r.key, { name: e.target.value })} />
                  </label>
                  <label>
                    <span className="eyebrow">{t.colAmount}</span>
                    <input className="field mono" inputMode="numeric" maxLength={15} value={r.amount} placeholder="0"
                      aria-invalid={missing || undefined} aria-describedby={flagged ? warningId : undefined}
                      onChange={(e) => onUpdate(r.key, { amount: e.target.value })} />
                  </label>
                </div>
                {flagged && <p id={warningId} className="row" style={{ gap: 6, fontSize: 13, color: "var(--brasa-ink)" }}>{warnDot(warningText)}</p>}
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => onRemove(r.key)}>{t.removeBtn}</button>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => onDone(r.key)}>{t.doneBtn}</button>
                </div>
              </div>
            );
          }
          return (
            <button key={r.key} type="button" className={`read-row${flagged ? " warn" : ""}`} onClick={() => onEdit(r.key)}
              aria-label={t.editAria(r.name || t.unnamedItem)} aria-describedby={flagged ? warningId : undefined}>
              <span className="read-line">
                <span className={`read-qty${r.kind === "item" ? " mono" : " muted"}`}>
                  {r.kind === "item" ? (r.qty || "—") : "—"}
                </span>
                <span className="read-name" style={{ color: r.kind === "discount" ? "var(--menta-ink)" : undefined }}>
                  <span>{r.name || t.unnamedRow}</span>
                  {r.fresh && <span className="chip chip-indigo" style={{ height: 22, fontSize: 12 }}>{t.freshChip}</span>}
                  {flagged && <span className="chip chip-warn">{t.needsReview}</span>}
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
        <button type="button" className="link-btn" onClick={() => onAdd("item")}>{PLUS}{t.addItemBtn}</button>
        <button type="button" className="link-btn" onClick={() => onAdd("discount")}>{PLUS}{t.addDiscountBtn}</button>
      </div>
    </div>
  );
}
