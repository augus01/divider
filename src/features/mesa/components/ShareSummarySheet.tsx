import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ModalSheet } from "@/components/ModalSheet";
import { SheetClose } from "@/components/SheetClose";
import { describePayout, type PagosModel } from "@/features/pagos";
import { failureMessage } from "@/shared/errors";
import { appendBankDetails, whatsappShareUrl, type SummaryBankBlock } from "@/shared/summary";
import { requestBillSummary } from "../api/summary";
import type { MesaModel } from "../hooks/useMesa";

type Props = {
  trigger: HTMLButtonElement;
  mesa: MesaModel;
  pagos: PagosModel;
  onDismiss: () => void;
};

/** Arma y comparte un resumen breve para WhatsApp al cerrar la salida. */
export function ShareSummarySheet({ trigger, mesa, pagos, onDismiss }: Props) {
  const { billId, members, transfers, payoutsExpired, nameOf } = mesa;
  const [baseText, setBaseText] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [includeBank, setIncludeBank] = useState(false);
  const [copyNote, setCopyNote] = useState<string | null>(null);
  const copyTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => clearTimeout(copyTimer.current), []);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    const { data, error: reqError } = await requestBillSummary(billId, signal);
    if (signal?.aborted) return;
    if (reqError || !data?.text) {
      setError(failureMessage(reqError ?? { message: "" }, "No pudimos armar el resumen. Intenta de nuevo."));
      setBaseText(null);
    } else {
      setBaseText(data.text);
    }
    setLoading(false);
  }, [billId]);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const bankBlocks = useMemo<SummaryBankBlock[]>(() => {
    if (payoutsExpired) return [];
    const payeeIds = Array.from(new Set(transfers.map((t) => t.to)));
    return payeeIds.flatMap((payeeId) => {
      const details = pagos.details.find((p) => p.user_id === payeeId);
      if (!details) return [];
      const lines = describePayout(details).map(({ label, value }) => `${label}: ${value}`);
      const payeeName = members.find((m) => m.user_id === payeeId)?.name ?? nameOf(payeeId);
      return lines.length > 0 ? [{ payeeName, lines }] : [];
    });
  }, [payoutsExpired, transfers, pagos.details, members, nameOf]);

  const finalText = useMemo(() => {
    if (!baseText) return "";
    return includeBank ? appendBankDetails(baseText, bankBlocks) : baseText;
  }, [baseText, includeBank, bankBlocks]);

  async function copyText() {
    if (!finalText) return;
    clearTimeout(copyTimer.current);
    try {
      await navigator.clipboard.writeText(finalText);
      setCopyNote("Resumen copiado");
    } catch {
      setCopyNote("No pudimos copiar el resumen. Selecciónalo y cópialo a mano.");
    }
    copyTimer.current = window.setTimeout(() => setCopyNote(null), 2500);
  }

  return (
    <ModalSheet labelledBy="share-summary-title" trigger={trigger} onDismiss={onDismiss}>
      <div className="sheet">
        <div className="sheet-head">
          <h2 id="share-summary-title" style={{ fontSize: 20 }}>Resumen para enviar</h2>
          <SheetClose onClick={onDismiss} />
        </div>

        {loading && (
          <p className="row muted" style={{ fontSize: 14, padding: "12px 0" }}>
            <span className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} /> Armando resumen…
          </p>
        )}

        {!loading && error && (
          <div className="stack" style={{ gap: 12 }}>
            <div className="error" role="alert">{error}</div>
            <button type="button" className="btn btn-primary btn-md" onClick={() => void load()}>
              Reintentar
            </button>
          </div>
        )}

        {!loading && !error && baseText && (
          <div className="stack" style={{ gap: 14 }}>
            <pre className="summary-preview" aria-label="Texto del resumen">{finalText}</pre>

            {bankBlocks.length > 0 ? (
              <label className="summary-toggle">
                <input
                  type="checkbox"
                  checked={includeBank}
                  onChange={(e) => setIncludeBank(e.target.checked)}
                />
                <span>Incluir datos para transferir</span>
              </label>
            ) : (
              <p className="muted" style={{ fontSize: 13 }}>
                No se incluyen datos bancarios porque no hay datos guardados vigentes.
              </p>
            )}

            <div className="stack" style={{ gap: 8 }}>
              <a
                className="btn btn-primary btn-block"
                href={whatsappShareUrl(finalText)}
                target="_blank"
                rel="noopener noreferrer"
                data-sheet-focus
              >
                Abrir en WhatsApp
              </a>
              <button type="button" className="btn btn-ghost btn-md btn-block" onClick={() => void copyText()}>
                {copyNote === "Resumen copiado" ? "Resumen copiado" : "Copiar texto"}
              </button>
              {copyNote && copyNote !== "Resumen copiado" && (
                <p role="status" className="muted" style={{ fontSize: 13, textAlign: "center" }}>{copyNote}</p>
              )}
            </div>
          </div>
        )}
      </div>
    </ModalSheet>
  );
}
