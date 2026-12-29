import { useEffect, useState } from "react";
import { ModalSheet } from "@/components/ModalSheet";
import { fetchReceiptPhoto } from "../api/mesa";

type Props = { billId: string; receiptId: string; name: string };

/** Muestra en miniatura la foto con la que se leyó la boleta y la abre en grande. */
export function ReceiptPhoto({ billId, receiptId, name }: Props) {
  const [trigger, setTrigger] = useState<HTMLElement | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<{ attempt: number; src: string | null; removed: boolean } | null>(null);
  const current = loaded?.attempt === attempt ? loaded : null;

  useEffect(() => {
    let src: string | null = null;
    let gone = false;
    void fetchReceiptPhoto(billId, receiptId).then(({ data, error }) => {
      if (gone) return;
      src = data ? URL.createObjectURL(data) : null;
      setLoaded({ attempt, src, removed: error?.status === 404 });
    });
    return () => {
      gone = true;
      if (src) URL.revokeObjectURL(src);
    };
  }, [attempt, billId, receiptId]);

  return (
    <div className="receipt-photo">
      <p><span>Foto de la boleta</span> <span className="muted">Toca la foto para verla en grande</span></p>
      <button type="button" className="receipt-thumb" aria-label={`Ver foto de ${name}`}
        onClick={(e) => setTrigger(e.currentTarget)}>
        {current?.src ? <img src={current.src} alt="" /> : !current && <span className="spinner" aria-hidden="true" />}
        <svg aria-hidden="true" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7" />
        </svg>
      </button>
      {trigger && (
        <ModalSheet labelledBy="photo-title" trigger={trigger} onDismiss={() => setTrigger(null)}>
          <div className="sheet photo-sheet">
            <h2 id="photo-title">Foto de {name}</h2>
            {!current && <span className="spinner" role="status" aria-label="Cargando la foto" />}
            {current?.src && <img src={current.src} alt={`Foto de la boleta ${name}`} />}
            {current?.removed && <p role="status">La foto ya se borró.</p>}
            {current && !current.src && !current.removed && (
              <>
                <div className="error" role="alert">No pudimos cargar la foto.</div>
                <button type="button" className="btn btn-primary btn-block" onClick={() => setAttempt(attempt + 1)}>Reintentar</button>
              </>
            )}
            <button data-sheet-focus type="button" className="btn btn-ghost btn-block" onClick={() => setTrigger(null)}>Cerrar</button>
          </div>
        </ModalSheet>
      )}
    </div>
  );
}
