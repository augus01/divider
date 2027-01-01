import { useCallback } from "react";
import { PhotoThumb } from "@/components/PhotoThumb";
import { fetchReceiptPhoto } from "../api/salida";

/** La foto con la que se leyó la boleta. */
export function ReceiptPhoto({ billId, receiptId, name }: { billId: string; receiptId: string; name: string }) {
  const load = useCallback(() => fetchReceiptPhoto(billId, receiptId), [billId, receiptId]);
  return <PhotoThumb name={name} load={load} />;
}
