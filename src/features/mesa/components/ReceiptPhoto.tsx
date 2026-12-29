import { useEffect, useState } from "react";
import { ModalSheet } from "@/components/ModalSheet";
import { fetchReceiptPhoto } from "../api/mesa";

type Props = { billId: string; receiptId: string; name: string };

/** Abre la foto con la que se leyó la boleta. */
export function ReceiptPhoto({ billId, receiptId, name }: Props) {
  const [trigger, setTrigger] = useState<HTMLElement | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<{ attempt: number; src: string | null; removed: boolean } | null>(null);
  const current = loaded?.attempt === attempt ? loaded : null;

  useEffect(() => {
    if (!trigger) return;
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
  }, [trigger, attempt, billId, receiptId]);

  return (
    <div className="receipt-photo">
      <span>Foto de la boleta</span>
      <button type="button" className="btn btn-ghost btn-sm" aria-label={`Ver foto de ${name}`}
        onClick={(e) => setTrigger(e.currentTarget)}>Ver foto</button>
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
