import { useEffect, useId, useState } from "react";
import { ModalSheet } from "@/components/ModalSheet";
import { fetchReceiptPhoto } from "@/features/boletas";

const removedLabel = "La foto ya se borró";

type Props = { billId: string; path: string | null; closed: boolean; isHost: boolean };
type Photo = { src: string } | { removed: boolean };

export function ReceiptPhoto({ billId, path, closed, isHost }: Props) {
  if (!path) return closed ? <p className="receipt-photo ink-2">{removedLabel}</p> : null;
  if (!isHost) return null;
  const [prefix, ownerId, slot, photoId, extra] = path.split("/");
  if (prefix !== "receipts" || ownerId !== billId || !slot || !photoId || extra !== undefined) return null;
  return <PhotoViewer key={path} billId={billId} receiptId={slot === "first" ? undefined : slot} photoId={photoId} />;
}

function PhotoViewer({ billId, receiptId, photoId }: { billId: string; receiptId?: string; photoId: string }) {
  const id = useId();
  const [trigger, setTrigger] = useState<HTMLButtonElement | null>(null);
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!trigger) return;
    let cancelled = false;
    let src: string | undefined;
    void fetchReceiptPhoto({ billId, receiptId, photoId }).then(({ data, error }) => {
      if (cancelled) return;
      if (!error) {
        src = URL.createObjectURL(data);
        setPhoto({ src });
      } else {
        setPhoto({ removed: error.status === 404 });
      }
    });
    return () => {
      cancelled = true;
      if (src) URL.revokeObjectURL(src);
    };
  }, [trigger, billId, receiptId, photoId, attempt]);

  return (
    <div className="receipt-photo">
      {photo && "removed" in photo && photo.removed ? <p className="ink-2">{removedLabel}</p>
        : <div><button type="button" className="btn btn-ghost btn-md" onClick={(e) => {
          setPhoto(null);
          setTrigger(e.currentTarget);
        }}>Ver foto de la boleta</button></div>}
      {trigger && (
        <ModalSheet labelledBy={id} trigger={trigger} onDismiss={() => setTrigger(null)}>
          <div className="sheet receipt-photo">
            <h2 id={id}>Foto de la boleta</h2>
            {!photo ? <p role="status">Cargando la foto…</p> : "src" in photo
              ? <img src={photo.src} alt="Foto de la boleta" />
              : photo.removed ? <p role="status">{removedLabel}</p> : (
                <>
                  <div className="error" role="alert">No pudimos cargar la foto. Intenta de nuevo.</div>
                  <button type="button" className="btn btn-primary btn-block" onClick={() => {
                    setPhoto(null);
                    setAttempt((current) => current + 1);
                  }}>Reintentar</button>
                </>
              )}
            <button type="button" data-sheet-focus className="btn btn-ghost btn-block" onClick={() => setTrigger(null)}>Cerrar</button>
          </div>
        </ModalSheet>
      )}
    </div>
  );
}
