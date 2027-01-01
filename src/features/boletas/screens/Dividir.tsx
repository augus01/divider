import { useEffect, useRef, useState } from "react";
import { LanguageToggle } from "@/components/LanguageToggle";
import { LoadError } from "@/components/LoadError";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { prefetchTable, receiptTip, useTable } from "@/features/cuenta";
import { prefetchRounds } from "@/features/minijuegos";
import { prefetchPagos } from "@/features/pagos";
import { money } from "@/shared/format";
import { SHARED_COPY } from "@/shared/i18n";
import { setLocale } from "@/shared/locale";
import { appHref, go, replace } from "@/shared/navigation";
import { useLocale } from "@/shared/useLocale";
import { saveReceipt } from "../api/receipts";
import { BOLETAS_COPY } from "../domain/copy";
import { niceName } from "../domain/review";

const BACK = <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>;
const NEXT = <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 5l7 7-7 7" /></svg>;

/** Paso 2 de 3, recién leída la boleta: partes iguales (se guarda de inmediato) o por ítem (sigue a la revisión). */
export function Dividir({ billId, receiptId }: { billId: string; receiptId?: string }) {
  const locale = useLocale();
  const t = BOLETAS_COPY[locale];
  const { data, error: loadError, reload } = useTable(billId);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const suffix = receiptId ? `/${receiptId}` : "";
  const photoPath = `/b/${billId}/boleta${suffix}`;
  const totalPath = `/b/${billId}/pareja${suffix}`;

  const receipt = data && (receiptId ? data.receipts.find((r) => r.id === receiptId) : data.receipts[0]);
  const missing = data !== null && !receipt;
  useEffect(() => { void prefetchRounds(billId); void prefetchPagos(billId); }, [billId]);
  useEffect(() => { if (missing) replace(photoPath); }, [missing, photoPath]);

  if (!data && loadError) return <LoadError what={SHARED_COPY[locale].receiptWhat} onRetry={() => void reload()} />;
  if (!data || !receipt) return <ScreenSkeleton variant="review" label={t.loadingReceipt} />;

  const { bill, receipts } = data;
  const { total } = receipt;
  const items = data.items.filter((i) => i.receipt_id === receipt.id);
  const itemCount = items.filter((i) => i.kind === "item").length;
  const merchant = niceName(receipt.merchant);
  const hasTotal = total != null && total > 0;
  const tipValue = receiptTip(receipt);
  const hasTip = tipValue > 0;

  async function splitEqually() {
    if (!receipt || savingRef.current) return;
    if (!hasTotal) return go(totalPath);
    savingRef.current = true;
    setSaving(true); setError(null);
    try {
      // Los ítems leídos se conservan por si después prefieren dividir por ítem.
      const { error, claimedItemIds } = await saveReceipt({
        billId,
        receiptId: receipt.id,
        items: items.map(({ id, kind, position, name, qty, unit_price, line_total }) => ({ id, kind, position, name, qty, unit_price, line_total })),
        receipt: { status: "open", split_mode: "equal", merchant: merchant || null, total, subtotal: total, discount_total: 0 },
      });
      // La boleta cambió en otro dispositivo: se vuelve a cargar para que el próximo intento parta de lo que hay.
      if (claimedItemIds) void reload();
      const failed = error ?? await prefetchTable(billId);
      if (failed) { setError(failed); return; }
      go(receiptId ? `/b/${billId}` : `/b/${billId}/qr`);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  const isFirst = receipt === receipts[0];
  const backHref = isFirst && bill.is_demo ? appHref("/salidas") : appHref(photoPath);
  const backLabel = isFirst && bill.is_demo ? t.backToOutings : t.backToPhoto;
  const stepLabel = !isFirst ? t.anotherReceipt : bill.is_demo ? t.demoStep1of2 : t.step2of3;

  return (
    <main className="app" style={{ paddingTop: 16 }}>
      <header className="step-top">
        <a href={backHref} className="icon-44" aria-label={backLabel}>{BACK}</a>
        <div className="topbar-right">
          <p className="eyebrow">{stepLabel}</p>
          <LanguageToggle locale={locale} onChange={setLocale} />
        </div>
      </header>

      <div className="choice-total">
        <p className="eyebrow">{merchant ? t.totalWithMerchant(merchant) : t.receiptTotalLabel}</p>
        <p className="amount num">{hasTotal ? money(total, bill.currency) : "—"}</p>
        {hasTotal && hasTip && (
          <p className="num ink-2" style={{ fontSize: 14 }}>
            {receipt.tip_amount != null
              ? t.suggestedTipAmount(money(tipValue, bill.currency))
              : t.suggestedTipPct(receipt.tip_pct, money(tipValue, bill.currency))}
          </p>
        )}
        {!hasTotal && <p className="warn" role="status">{t.missingTotalWarn}</p>}
        {hasTotal && receipt.parse_ok === false && <p className="warn" role="status">{t.parseMismatchWarn}</p>}
        <a href={appHref(totalPath)} className="link-btn">{hasTotal ? hasTip ? t.fixTotalOrTip : t.fixTotal : t.enterTotal}</a>
      </div>

      <h1 style={{ fontSize: 28, lineHeight: 1.1, letterSpacing: "-.03em" }}>{t.howToSplit}</h1>

      <div className="stack" style={{ gap: 12 }}>
        <button type="button" className="choice choice-equal" disabled={saving} onClick={splitEqually}>
          <span>
            <strong>{t.equalTitle}</strong>
            <span className="desc">{t.equalDesc}</span>
          </span>
          {saving ? <span className="spinner" /> : NEXT}
        </button>
        <button type="button" className="choice" disabled={saving} onClick={() => go(`/b/${billId}/items${suffix}`)}>
          <span>
            <strong>{t.byItemTitle}</strong>
            <span className="desc">{itemCount > 0 ? t.byItemDescWithCount(itemCount) : t.byItemDescManual}</span>
          </span>
          {NEXT}
        </button>
      </div>

      {error && <div className="error" role="alert">{error}</div>}
    </main>
  );
}
