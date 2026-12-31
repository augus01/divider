import { useEffect, useRef, useState } from "react";
import { cachedTable, prefetchTable } from "@/features/cuenta";
import { errorMessage } from "@/shared/errors";
import { getLocale } from "@/shared/locale";
import { go } from "@/shared/navigation";
import { readReceiptPhoto, uploadReceiptPhoto } from "../api/receipts";
import { BOLETAS_COPY } from "../domain/copy";
import { keepReading } from "../domain/review";
import { compressImage } from "../lib/compressImage";

export type Phase = "pick" | "uploading" | "reading";

/**
 * Sube la foto y la lee. Una boleta que ya está en la salida no se reemplaza aquí:
 * la lectura nueva pasa a la revisión y solo se guarda cuando el anfitrión la acepta.
 */
export function usePhotoRead(billId: string, receiptId: string | undefined, donePath: string) {
  const [preview, setPreview] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("pick");
  const [error, setError] = useState<string | null>(null);
  const busyRef = useRef(false);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  async function read(file: Blob | undefined) {
    if (!file || busyRef.current) return;
    const t = BOLETAS_COPY[getLocale()];
    if (file.type && !file.type.startsWith("image/")) { setError(t.notAnImageError); return; }
    busyRef.current = true;
    setError(null);
    setPreview(URL.createObjectURL(file));
    try {
      setPhase("uploading");
      const image = await compressImage(file).catch(() => {
        throw new Error(t.heicError);
      });
      const photoId = await uploadReceiptPhoto({ billId, receiptId, image });

      setPhase("reading");
      if (!cachedTable(billId)) await prefetchTable(billId);
      const receipts = cachedTable(billId)?.receipts ?? [];
      const current = receiptId ? receipts.find((r) => r.id === receiptId) : receipts[0];
      const reading = await readReceiptPhoto({ billId, receiptId, photoId, preview: current?.status === "open" });
      if (reading && current) {
        keepReading(current.id, { ...reading, photo: { photoId, receiptId } });
        go(`/b/${billId}/revision/${current.id}`);
        return;
      }
      await prefetchTable(billId);
      go(donePath);
    } catch (e) {
      setPhase("pick");
      setPreview(null);
      console.error(e);
      setError(errorMessage(e));
    } finally {
      busyRef.current = false;
    }
  }

  return { preview, phase, error, read, setPhase, setError };
}
