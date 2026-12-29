import { useEffect, useState } from "react";
import { go } from "@/shared/navigation";
import { cachedTable, prefetchTable } from "@/features/cuenta";
import { errorMessage } from "@/shared/errors";
import { readReceiptPhoto, uploadReceiptPhoto } from "../api/receipts";
import { claimedItemIds } from "../domain/review";
import { compressImage } from "../lib/compressImage";

export type Phase = "pick" | "uploading" | "reading";
/** Foto que espera a que el anfitrión acepte borrar las marcas de la boleta que reemplaza. */
type Pending = { file: Blob; photoId?: string; itemIds: string[]; trigger: HTMLElement };

const focused = () => (document.activeElement instanceof HTMLElement ? document.activeElement : document.body);

/** Sube la foto y la lee. Si la boleta ya tiene ítems marcados, pide confirmar antes de reemplazarla. */
export function usePhotoRead(billId: string, receiptId: string | undefined, donePath: string) {
  const [preview, setPreview] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("pick");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  async function send(file: Blob, confirmed?: string[], uploaded?: string) {
    const trigger = pending?.trigger ?? focused();
    setPending(null);
    setError(null);
    if (!confirmed) {
      setPreview(URL.createObjectURL(file));
      const table = cachedTable(billId);
      const itemIds = table ? claimedItemIds(table, receiptId) : [];
      if (itemIds.length) { setPending({ file, itemIds, trigger }); return; }
    }
    try {
      setPhase("uploading");
      const image = uploaded ? null : await compressImage(file).catch(() => {
        throw new Error("No pudimos abrir esa foto. Si es HEIC, guárdala como JPG o súbela como captura de pantalla.");
      });
      const photoId = uploaded ?? await uploadReceiptPhoto({ billId, receiptId, image: image ?? file });

      setPhase("reading");
      const { claimedItemIds: claimed } = await readReceiptPhoto({ billId, receiptId, photoId, confirmedItemIds: confirmed });
      if (claimed) {
        setPhase("pick");
        setPending({ file, photoId, itemIds: [...(confirmed ?? []), ...claimed], trigger });
        return;
      }
      await prefetchTable(billId);
      go(donePath);
    } catch (e) {
      setPhase("pick");
      setPreview(null);
      console.error(e);
      setError(errorMessage(e));
    }
  }

  function read(file: Blob | undefined) {
    if (!file) return;
    if (file.type && !file.type.startsWith("image/")) { setError("Ese archivo no es una imagen. Elige una foto de la boleta."); return; }
    void send(file);
  }

  return {
    preview, phase, error, read, setPhase, setError,
    replacing: pending && {
      trigger: pending.trigger,
      cancel: () => { setPending(null); setPreview(null); },
      confirm: () => void send(pending.file, pending.itemIds, pending.photoId),
    },
  };
}
