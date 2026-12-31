import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { cachedTable, prefetchTable, receiptTip, type Bill, type Receipt, type TableData } from "@/features/cuenta";
import { prefetchRounds } from "@/features/minijuegos";
import { prefetchPagos } from "@/features/pagos";
import { money } from "@/shared/format";
import { errorMessage, MAX_AMOUNT_MESSAGE } from "@/shared/errors";
import { parseAmount, type ReviewIssue } from "@/shared/receipt";
import { go } from "@/shared/navigation";
import { LoadError } from "@/components/LoadError";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { TipPicker } from "@/components/TipPicker";
import { ModalSheet } from "@/components/ModalSheet";
import { PhotoThumb } from "@/components/PhotoThumb";
import { fetchReviewPhoto, keepReceiptPhoto, saveReceipt } from "../api/receipts";
import { ReviewTable } from "../components/ReviewTable";
import { canSaveReview, exceedsMaxAmount, mergeReading, niceName, reviewFromReceipt, takeReading, type Reading, type ReadingRow } from "../domain/review";

type Row = ReadingRow;
const newKey = () => Math.random().toString(36).slice(2);

const BACK = <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>;
const CHECK = <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5 9-10" /></svg>;

/**
 * Paso 2 de 3: revisar lo que leímos (o anotar a mano) y crear la salida o sumarle otra boleta.
 * Sin `equal` parte con el modo guardado en la boleta.
 */
export function Review({ billId, receiptId, equal: startEqual }: { billId: string; receiptId?: string; equal?: boolean }) {
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [extra, setExtra] = useState(false);
  const [equal, setEqual] = useState(startEqual ?? false);
  const [bill, setBill] = useState<Bill | null>(null);
  const [title, setTitle] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [totalText, setTotalText] = useState("");
  const [tipPct, setTipPct] = useState(0);
  const [tipAmount, setTipAmount] = useState<number | null>(null);
  const [printedTip, setPrintedTip] = useState(0);
  const [issues, setIssues] = useState<ReviewIssue[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<{ trigger: HTMLButtonElement; itemIds: string[] } | null>(null);

  const [gone, setGone] = useState<string[] | null>(null);
  const [photo, setPhoto] = useState<{ receiptId?: string; photoId?: string } | null>(null);
  const loadPhoto = useCallback(() => fetchReviewPhoto({ billId, ...photo }), [billId, photo]);
  const touched = useRef(false);
  const pending = useRef<Reading | undefined | null>(null);

  // Lo que ya conocemos de la mesa se muestra de inmediato; lo que llega después no pisa lo que se está editando.
  useLayoutEffect(() => {
    let alive = true;
    const show = ({ bill, receipts, items }: TableData) => {
      setBill(bill);
      const current = (receiptId ? receipts.find((r) => r.id === receiptId) : receipts[0]) ?? null;
      setReceipt(current);
      setExtra(receipts.length > 0 && current !== receipts[0]);
      if (startEqual === undefined && current?.split_mode === "equal") setEqual(true);
      setTitle(niceName(current?.merchant ?? null));
      setTotalText(current?.total != null ? String(current.total) : "");
      setTipPct(current?.tip_pct ?? 0);
      setTipAmount(current?.tip_amount ?? null);
      const list = items.filter((i) => i.receipt_id === current?.id);
      if (current && pending.current === null) pending.current = takeReading(current.id);
      const reading = pending.current;
      setPhoto(reading?.photo ?? (current?.photo_path ? { receiptId: current.id } : null));
      if (reading) {
        // Foto nueva sobre una boleta ya guardada: se muestra la lectura y nada cambia hasta guardar.
        const merged = mergeReading(list, reading);
        touched.current = true;
        setRows(merged.rows); setGone(merged.gone); setEditing(null);
        setTotalText(reading.total != null ? String(reading.total) : "");
        setTipPct(reading.tip_pct);
        setTipAmount(reading.tip_amount ?? null);
        setPrintedTip(reading.printed_tip ?? reading.tip_amount ?? 0);
        setIssues(reading.issues ?? []);
      } else if (list.length) {
        const reviewed = reviewFromReceipt(current, list);
        setRows(reviewed.rows); setEditing(null);
        setIssues(reviewed.issues); setPrintedTip(reviewed.printedTip);
      } else {
        const k = newKey();
        setRows([{ key: k, kind: "item", name: "", qty: 1, amount: "" }]);
        setEditing(k); setIssues([]); setPrintedTip(0);
      }
      setLoading(false);
    };
    const known = cachedTable(billId);
    if (known) show(known);
    else { setLoading(true); setError(null); }
    void prefetchRounds(billId);
    void prefetchPagos(billId);
    void prefetchTable(billId).then((err) => {
      if (!alive) return;
      if (err) { setError(err); setLoading(false); return; }
      const fresh = cachedTable(billId);
      if (fresh && !touched.current && JSON.stringify(fresh) !== JSON.stringify(known)) show(fresh);
    });
    return () => { alive = false; };
  }, [billId, receiptId, startEqual, loadAttempt]);

  const currency = bill?.currency ?? "CLP";
  const { itemsSum, discountSum, computed } = useMemo(() => {
    let itemsSum = 0, discountSum = 0;
    for (const r of rows) {
      const v = Math.abs(parseAmount(r.amount) ?? 0);
      if (r.kind === "item") itemsSum += v; else discountSum += v;
    }
    return { itemsSum, discountSum, computed: itemsSum - discountSum };
  }, [rows]);
  const total = parseAmount(totalText);
  const diff = total == null ? null : total - computed;
  const totalError = exceedsMaxAmount(totalText) ? MAX_AMOUNT_MESSAGE
    : !equal && computed < 0 ? "El descuento no puede superar la suma de los ítems."
    : total != null && total < 0 ? "El total impreso no puede ser negativo." : null;
  const hasRowReview = rows.some((r) => r.needsReview);
  const extraIssues = issues.filter((issue) => issue.code !== "missing_total" && (diff !== 0 ? issue.code !== "total_mismatch" : true));
  const matches = !totalError && diff === 0 && itemsSum > 0;
  const needsCheck = !matches || hasRowReview || extraIssues.length > 0;
  const ok = !totalError && (equal ? total != null && total > 0 : canSaveReview(rows, diff));
  const itemCount = rows.filter((r) => r.kind === "item").length;

  const update = (key: string, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const doneEditing = (key: string) => {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, needsReview: false, reviewReason: null } : r)));
    setEditing(null);
  };
  const remove = (key: string) => { setRows((rs) => rs.filter((r) => r.key !== key)); setEditing(null); };
  const add = (kind: Row["kind"]) => {
    const k = newKey();
    setRows((rs) => [...rs, { key: k, kind, name: kind === "discount" ? "Descuento" : "", qty: 1, amount: "" }]);
    setEditing(k);
  };

  async function save(trigger: HTMLButtonElement, confirmedIds: string[] = []) {
    if (!bill || !ok || total == null || savingRef.current) return;
    savingRef.current = true;
    setSaving(true); setError(null);
    try {
      const clean = rows.flatMap((row) => {
        const amount = Math.abs(parseAmount(row.amount) ?? 0);
        // En partes iguales los ítems no se ven: uno sobre el máximo se descarta en vez de frenar el guardado.
        return amount && !exceedsMaxAmount(row.amount) ? [{ ...row, value: amount }] : [];
      });
      const { error, claimedItemIds } = await saveReceipt({
        billId,
        receiptId: receipt?.id ?? receiptId ?? null,
        items: clean.map((r, i) => ({
          id: r.id, kind: r.kind, position: r.kind === "item" ? i : 1000 + i,
          name: r.name.trim() || (r.kind === "item" ? "Ítem" : "Descuento"),
          qty: Math.max(1, r.qty || 1),
          unit_price: r.kind === "item" ? Math.round(r.value / Math.max(1, r.qty || 1)) : null,
          line_total: r.kind === "item" ? r.value : -r.value,
        })),
        receipt: {
          total, tip_pct: tipPct, tip_amount: tipAmount, status: "open", merchant: title.trim() || receipt?.merchant || null,
          split_mode: equal ? "equal" : "items",
          ...(equal ? { discount_total: 0, subtotal: total } : { discount_total: -discountSum, subtotal: itemsSum }),
        },
        confirmedItemIds: confirmedIds,
      });
      if (claimedItemIds) {
        setWarning({ trigger, itemIds: [...confirmedIds, ...claimedItemIds] });
        return;
      }
      if (error) throw new Error(error);
      if (pending.current?.photo) await keepReceiptPhoto({ billId, ...pending.current.photo });
      await prefetchTable(billId);
      go(receiptId ? `/b/${billId}` : `/b/${billId}/qr`);
    } catch (e) {
      setWarning(null);
      setError(errorMessage(e));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  if (loading) return <ScreenSkeleton variant="review" label="Cargando boleta…" />;
  if (!bill && error) return <LoadError what="la boleta" onRetry={() => setLoadAttempt((n) => n + 1)} />;

  const read = receipt?.parse_ok != null;
  const fromMesa = receiptId !== undefined && receipt?.status === "open";
  const chosen = read && !fromMesa;
  const suffix = receiptId ? `/${receiptId}` : "";
  const [backPath, backLabel] = fromMesa ? [`/b/${billId}`, "Volver a la salida"]
    : chosen ? [`/b/${billId}/division${suffix}`, "Volver a elegir cómo dividir"]
    : [`/b/${billId}/boleta${suffix}`, "Volver a la foto"];
  const calculatedTip = total != null && total > 0 ? receiptTip({ total, tip_pct: tipPct, tip_amount: tipAmount }) : 0;

  return (
    <main className="app" style={{ paddingTop: 16 }}
      onChangeCapture={() => { touched.current = true; }} onClickCapture={() => { touched.current = true; }}>
      <header className="step-top">
        <a href={`#${backPath}`} className="icon-44" aria-label={backLabel}>{BACK}</a>
        <p className="eyebrow">{extra ? "Otra boleta" : bill?.is_demo ? "Demo · Paso 1 de 2" : "Paso 2 de 3"}</p>
      </header>

      <div>
        <h1 style={{ fontSize: 30, lineHeight: 1.05, letterSpacing: "-.035em" }}>{equal ? "Partes iguales" : read ? "Revisa la boleta" : "Anota los gastos"}</h1>
        <div className="row" style={{ marginTop: 14, gap: 12 }}>
          {photo ? <PhotoThumb name={title.trim() || "la boleta"} load={loadPhoto} /> : <div className="mini-receipt" aria-hidden="true"><span /><span style={{ width: "70%" }} /><span /><span style={{ width: "80%" }} /><span /></div>}
          <p className="ink-2" style={{ fontSize: 14, lineHeight: 1.4 }}>
            {equal
              ? "Anota el total y se divide parejo entre todo el grupo."
              : read
              ? `Leímos ${itemCount} ${itemCount === 1 ? "ítem" : "ítems"}. Toca uno para corregir la cantidad, el nombre o el monto.`
              : "Agrega cada gasto con su cantidad, monto y el total que pagaron."}
          </p>
        </div>
      </div>

      {gone && (
        <p className="check-box" role="status" style={{ fontSize: 14, lineHeight: 1.4 }}>
          Esta es la lectura de la foto nueva. {gone.length ? `Ya no están: ${gone.join(", ")}. ` : ""}
          La boleta no cambia hasta que guardes, y lo que no cambió conserva a quienes lo eligieron.
        </p>
      )}

      <label className="field-label">
        <span className="eyebrow">{extra ? "Nombre de la boleta" : "Nombre de la salida"}</span>
        <input className="field" style={{ height: 48, borderRadius: 12 }} value={title} maxLength={60}
          placeholder={extra ? "Ej: Bebidas" : "Ej: Comida en El Muelle"} onChange={(e) => setTitle(e.target.value)} />
      </label>

      {!chosen && (
        <div className="tabs" role="group" aria-label="Cómo se divide">
          <button type="button" className={`tab${equal ? "" : " on"}`} aria-pressed={!equal} onClick={() => setEqual(false)}>Por ítem</button>
          <button type="button" className={`tab${equal ? " on" : ""}`} aria-pressed={equal} onClick={() => setEqual(true)}>Partes iguales</button>
        </div>
      )}

      {equal ? (
        <label className="field-label">
          <span className="eyebrow">Total de la boleta</span>
          <input className="field mono" style={{ height: 64, fontSize: 28 }} inputMode="numeric" maxLength={15} value={totalText} placeholder="0"
            onChange={(e) => setTotalText(e.target.value)} />
          {totalError && <span role="status" style={{ fontSize: 14, color: "var(--brasa-ink)" }}>{totalError}</span>}
        </label>
      ) : <>
        <ReviewTable
          rows={rows} editing={editing} currency={currency} read={read} itemCount={itemCount}
          onEdit={setEditing} onDone={doneEditing} onUpdate={update} onRemove={remove} onAdd={add}
        />

        <div className="check-box">
          <div className="row num" style={{ gap: 6, fontSize: 13, color: "var(--ink-2)", flexWrap: "wrap" }}>
            <span>Suma de ítems {money(computed, currency)} ·</span>
            <label className="row" style={{ gap: 6 }}>Total impreso
              <input className="total-input mono" inputMode="numeric" maxLength={15} value={totalText} placeholder="0" aria-label="Total impreso en la boleta"
                onChange={(e) => setTotalText(e.target.value)} />
            </label>
          </div>
          <p className="row" role="status" style={{ marginTop: 4, gap: 6, fontSize: 14, fontWeight: 500, color: needsCheck ? "var(--brasa-ink)" : "var(--menta-ink)" }}>
            {totalError ?? (!needsCheck ? <>{CHECK}Cuadra con la boleta</>
              : diff == null ? "Por revisar · Falta el total impreso"
              : diff > 0 ? `Por revisar · Faltan ${money(diff, currency)} para cuadrar`
              : diff < 0 ? `Por revisar · Sobran ${money(-diff, currency)}`
              : "Por revisar · Hay datos que no coinciden con la boleta")}
          </p>
          {extraIssues.length > 0 && (
            <ul className="review-issues">
              {extraIssues.map((issue) => <li key={`${issue.code}-${issue.message}`}>{issue.message}</li>)}
            </ul>
          )}
        </div>
      </>}

      <div>
        <TipPicker label="Propina de la boleta" value={tipPct} amount={tipAmount}
          onChange={({ tip_pct, tip_amount }) => { setTipPct(tip_pct); setTipAmount(tip_amount); }} />
        <p className="num ink-2" style={{ marginTop: 8, fontSize: 13 }}>
          {calculatedTip > 0 && total != null && total > 0
            ? `Propina ${money(calculatedTip, currency)} · Total con propina ${money(total + calculatedTip, currency)}`
            : "Déjala en 0% si no corresponde o si ya viene incluida en el total."}
        </p>
        {printedTip > 0 && total != null && total > 0 && calculatedTip !== printedTip && (
          <p className="num" style={{ marginTop: 4, fontSize: 13, color: "var(--brasa-ink)" }}>
            Por revisar · Propina impresa en la boleta: {money(printedTip, currency)}
          </p>
        )}
      </div>

      {error && <div className="error" role="alert">{error}</div>}

      <div className="end-cta">
        <button className="btn btn-primary btn-block" onClick={(e) => void save(e.currentTarget)} disabled={!bill || !ok || saving}>
          {saving && <span className="spinner" />} {fromMesa ? "Guardar cambios" : extra ? "Agregar a la salida" : "Todo bien, crear la salida"}
        </button>
      </div>

      {warning && (
        <ModalSheet labelledBy="receipt-warning-title" trigger={warning.trigger} onDismiss={() => setWarning(null)} dismissible={!saving}>
          <div className="sheet">
            <h2 id="receipt-warning-title">¿Quitar ítems ya elegidos?</h2>
            <p className="ink-2">
              Alguien de tu grupo ya eligió estos ítems. Los demás no cambian.
            </p>
            <button data-sheet-focus type="button" className="btn btn-ghost btn-block" disabled={saving}
              onClick={() => setWarning(null)}>Cancelar</button>
            <button type="button" className="btn btn-primary btn-block" disabled={saving}
              onClick={() => void save(warning.trigger, warning.itemIds)}>Quitar ítems y guardar</button>
          </div>
        </ModalSheet>
      )}
    </main>
  );
}
