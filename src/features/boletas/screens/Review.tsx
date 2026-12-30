import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { cachedTable, prefetchTable, receiptTip, type Bill, type Item, type Receipt, type TableData } from "@/features/cuenta";
import { prefetchRounds } from "@/features/minijuegos";
import { money } from "@/shared/format";
import { errorMessage, MAX_AMOUNT_MESSAGE } from "@/shared/errors";
import { fetchReviewPhoto, keepReceiptPhoto, saveReceipt } from "../api/receipts";
import { canSaveReview, exceedsMaxAmount, isMissingReviewAmount, mergeReading, niceName, takeReading, type Reading, type ReadingRow } from "../domain/review";
import { parseAmount } from "@/shared/receipt";
import { go } from "@/shared/navigation";
import { LogoLoader } from "@/components/LogoLoader";
import { TipPicker } from "@/components/TipPicker";
import { ModalSheet } from "@/components/ModalSheet";
import { PhotoThumb } from "@/components/PhotoThumb";

type Row = ReadingRow;

const toRow = (it: Item): Row => ({
  key: it.id, id: it.id, kind: it.kind, name: it.name, qty: it.qty, amount: String(Math.abs(it.line_total)),
});
const newKey = () => Math.random().toString(36).slice(2);

const BACK = <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>;
const PEN = (c: string) => <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20h4L19 9l-4-4L4 16v4z" /></svg>;
const PLUS = <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>;
const CHECK = <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5 9-10" /></svg>;

const amountWarning = (tooBig: boolean) => <><span className="dot" style={{ width: 8, height: 8, background: "var(--brasa)" }} />{tooBig ? MAX_AMOUNT_MESSAGE : "Falta el monto"}</>;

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
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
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
      } else if (list.length) { setRows(list.map(toRow)); setEditing(null); }
      else { const k = newKey(); setRows([{ key: k, kind: "item", name: "", qty: 1, amount: "" }]); setEditing(k); }
      setLoading(false);
    };
    const known = cachedTable(billId);
    if (known) show(known);
    void prefetchRounds(billId);
    void prefetchTable(billId).then((error) => {
      if (!alive) return;
      if (error) { setError(error); setLoading(false); return; }
      const fresh = cachedTable(billId);
      if (fresh && !touched.current && JSON.stringify(fresh) !== JSON.stringify(known)) show(fresh);
    });
    return () => { alive = false; };
  }, [billId, receiptId, startEqual]);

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
  const matches = !totalError && diff === 0 && itemsSum > 0;
  const ok = !totalError && (equal ? total != null && total > 0 : canSaveReview(rows, diff));
  const itemCount = rows.filter((r) => r.kind === "item").length;

  const update = (key: string, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const remove = (key: string) => { setRows((rs) => rs.filter((r) => r.key !== key)); setEditing(null); };
  const add = (kind: Row["kind"]) => {
    const k = newKey();
    setRows((rs) => [...rs, { key: k, kind, name: kind === "discount" ? "Descuento" : "", qty: 1, amount: "" }]);
    setEditing(k);
  };

  async function save(trigger: HTMLButtonElement, confirmedIds: string[] = []) {
    if (!bill || !ok || total == null || saving) return;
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
        items: clean.map((r, i) => {
          const v = r.value;
          return {
            id: r.id,
            kind: r.kind, position: r.kind === "item" ? i : 1000 + i,
            name: r.name.trim() || (r.kind === "item" ? "Ítem" : "Descuento"),
            qty: Math.max(1, r.qty || 1),
            unit_price: r.kind === "item" ? Math.round(v / Math.max(1, r.qty || 1)) : null,
            line_total: r.kind === "item" ? v : -v,
          };
        }),
        receipt: {
          total, tip_pct: tipPct, status: "open", merchant: title.trim() || receipt?.merchant || null,
          split_mode: equal ? "equal" : "items",
          ...(equal ? { discount_total: 0, subtotal: total } : { discount_total: -discountSum, subtotal: itemsSum }),
        },
        confirmedItemIds: confirmedIds,
      });
      if (claimedItemIds) {
        setWarning({ trigger, itemIds: [...confirmedIds, ...claimedItemIds] });
        setSaving(false);
        return;
      }
      if (error) throw new Error(error);
      if (pending.current?.photo) await keepReceiptPhoto({ billId, ...pending.current.photo });
      await prefetchTable(billId);
      go(receiptId ? `/b/${billId}` : `/b/${billId}/qr`);
    } catch (e) {
      setWarning(null);
      setError(errorMessage(e));
      setSaving(false);
    }
  }

  if (loading) return <LogoLoader label="Cargando boleta…" />;

  const read = receipt?.parse_ok != null;
  const fromMesa = receiptId !== undefined && receipt?.status === "open";
  const chosen = read && !fromMesa;
  const suffix = receiptId ? `/${receiptId}` : "";
  const [backPath, backLabel] = fromMesa ? [`/b/${billId}`, "Volver a la salida"]
    : chosen ? [`/b/${billId}/division${suffix}`, "Volver a elegir cómo dividir"]
    : [`/b/${billId}/boleta${suffix}`, "Volver a la foto"];
  return (
    <main className="app" style={{ paddingTop: 16 }}
      onChangeCapture={() => { touched.current = true; }} onClickCapture={() => { touched.current = true; }}>
      <header className="step-top">
        <a href={`#${backPath}`} className="icon-44" aria-label={backLabel}>{BACK}</a>
        <p className="eyebrow">{extra ? "Otra boleta" : "Paso 2 de 3"}</p>
      </header>

      <div>
        <h1 style={{ fontSize: 30, lineHeight: 1.05, letterSpacing: "-.035em" }}>{equal ? "Partes iguales" : read ? "Revisa la boleta" : "Anota los gastos"}</h1>
        <div className="row" style={{ marginTop: 14, gap: 12 }}>
          {photo ? <PhotoThumb name={title.trim() || "la boleta"} load={loadPhoto} /> : <div className="mini-receipt" aria-hidden="true"><span /><span style={{ width: "70%" }} /><span /><span style={{ width: "80%" }} /><span /></div>}
          <p className="ink-2" style={{ fontSize: 14, lineHeight: 1.4 }}>
            {equal
              ? "Anota el total y se divide parejo entre todo el grupo."
              : read
              ? `Leímos ${itemCount} ${itemCount === 1 ? "ítem" : "ítems"}. Toca uno para corregir el nombre, la cantidad o el precio.`
              : "Agrega cada gasto con su monto y el total que pagaron."}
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
      <div>
        <div className="topbar" style={{ minHeight: 0, marginBottom: 8 }}>
          <p className="eyebrow">{read ? "Lo que leímos" : "Gastos"}</p>
          <p className="eyebrow">{itemCount} {itemCount === 1 ? "ítem" : "ítems"}</p>
        </div>
        <div className="list">
          {rows.map((r) => {
            const v = parseAmount(r.amount);
            const tooBig = exceedsMaxAmount(r.amount);
            const missing = tooBig || isMissingReviewAmount(r);
            const warningId = `review-amount-${r.key}`;
            if (editing === r.key) {
              return (
                <div key={r.key} className="edit-row">
                  <div className="edit-grid">
                    {r.kind === "item"
                      ? <label><span className="eyebrow">Cant.</span><input className="field mono" inputMode="numeric" value={r.qty || ""}
                          onChange={(e) => update(r.key, { qty: parseInt(e.target.value.replace(/\D/g, "").slice(0, 4), 10) || 0 })} /></label>
                      : null}
                    <label style={{ gridColumn: r.kind === "item" ? undefined : "1 / 3" }}><span className="eyebrow">{r.kind === "item" ? "Detalle" : "Descuento"}</span>
                      <input className="field" autoFocus value={r.name} placeholder={r.kind === "item" ? "Ej: Pizza" : "Descuento"}
                        onChange={(e) => update(r.key, { name: e.target.value })} /></label>
                    <label><span className="eyebrow">Monto</span><input className="field mono" inputMode="numeric" maxLength={15} value={r.amount} placeholder="0"
                      aria-invalid={missing || undefined} aria-describedby={missing ? warningId : undefined}
                      onChange={(e) => update(r.key, { amount: e.target.value })} /></label>
                  </div>
                  {missing && <p id={warningId} className="row" style={{ gap: 6, fontSize: 13, color: "var(--brasa-ink)" }}>{amountWarning(tooBig)}</p>}
                  <div className="row" style={{ justifyContent: "space-between" }}>
                    <button className="btn btn-ghost btn-sm" onClick={() => remove(r.key)}>Quitar</button>
                    <button className="btn btn-primary btn-sm" onClick={() => setEditing(null)}>Listo</button>
                  </div>
                </div>
              );
            }
            return (
              <button key={r.key} type="button" className={`read-row${missing ? " warn" : ""}`} onClick={() => setEditing(r.key)}
                aria-label={`Editar ${r.name || "ítem sin nombre"}`} aria-describedby={missing ? warningId : undefined}>
                <span className="read-line">
                  <span style={{ fontSize: 15, fontWeight: 500, color: r.kind === "discount" ? "var(--menta-ink)" : undefined }}>
                    {r.name || "Sin nombre"}{r.fresh && <span className="chip chip-indigo" style={{ marginLeft: 8, height: 22, fontSize: 12 }}>Nuevo</span>}{r.qty > 1 && <span className="muted" style={{ fontWeight: 400 }}> ×{r.qty}</span>}
                  </span>
                  <span className="row num" style={{ gap: 10, fontSize: 15, color: r.kind === "discount" ? "var(--menta-ink)" : undefined }}>
                    {!v ? "—" : `${r.kind === "discount" ? "−" : ""}${money(v, currency)}`}{PEN(missing ? "#c2370a" : "#9a9aa2")}
                  </span>
                </span>
                {missing && <span id={warningId} className="row" style={{ gap: 6, fontSize: 13, color: "var(--brasa-ink)" }}>{amountWarning(tooBig)}</span>}
              </button>
            );
          })}
        </div>
        <div className="row" style={{ gap: 4, marginTop: 4, flexWrap: "wrap" }}>
          <button type="button" className="link-btn" onClick={() => add("item")}>{PLUS}Agregar un ítem que falta</button>
          <button type="button" className="link-btn" onClick={() => add("discount")}>{PLUS}Descuento</button>
        </div>
      </div>

      <div className="check-box">
        <div className="row num" style={{ gap: 6, fontSize: 13, color: "var(--ink-2)", flexWrap: "wrap" }}>
          <span>Suma de ítems {money(computed, currency)} ·</span>
          <label className="row" style={{ gap: 6 }}>Total impreso
            <input className="total-input mono" inputMode="numeric" maxLength={15} value={totalText} placeholder="0" aria-label="Total impreso en la boleta"
              onChange={(e) => setTotalText(e.target.value)} />
          </label>
        </div>
        <p className="row" role="status" style={{ marginTop: 4, gap: 6, fontSize: 14, fontWeight: 500, color: matches ? "var(--menta-ink)" : "var(--brasa-ink)" }}>
          {totalError ?? (matches ? <>{CHECK}Cuadra con la boleta</>
            : diff == null ? "Falta el total impreso"
            : diff > 0 ? `Faltan ${money(diff, currency)} para cuadrar` : `Sobran ${money(-diff, currency)}`)}
        </p>
      </div>

      </>}

      <div>
        <TipPicker label="Propina de la boleta" value={tipPct} onChange={setTipPct} />
        <p className="num ink-2" style={{ marginTop: 8, fontSize: 13 }}>
          {tipPct > 0 && total != null && total > 0
            ? `Propina ${money(receiptTip({ total, tip_pct: tipPct }), currency)} · Total con propina ${money(total + receiptTip({ total, tip_pct: tipPct }), currency)}`
            : "Déjala en 0% si no corresponde o si ya viene incluida en el total."}
        </p>
      </div>

      {error && <div className="error">{error}</div>}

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
