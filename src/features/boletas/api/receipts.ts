import { api, photo, rpc } from "@/infrastructure/http";
import type { Item, Receipt } from "@/features/cuenta";
import { failureMessage } from "@/shared/errors";

type ReceiptDraft = {
  billId: string;
  /** Sin valor, la primera boleta de la mesa. */
  receiptId: string | null;
  items: (Omit<Item, "id" | "bill_id" | "receipt_id"> & { id?: string })[];
  receipt: Partial<Pick<Receipt, "status" | "split_mode" | "merchant" | "total" | "parse_ok" | "tip_pct">> & {
    currency?: string; subtotal: number | null; discount_total: number;
  };
  /** Ítems reclamados que el anfitrión ya aceptó cambiar. */
  confirmedItemIds?: string[];
};

type SaveResult = { error: string | null; claimedItemIds?: string[] };

/** Reemplaza una boleta con sus ítems. Con `claimedItemIds`, la base pide confirmar antes de borrar esos reclamos. */
export async function saveReceipt({ billId, receiptId, items, receipt, confirmedItemIds }: ReceiptDraft): Promise<SaveResult> {
  const { error } = await rpc("replace_receipt", {
    p_bill_id: billId,
    p_receipt_id: receiptId,
    p_items: items,
    p_receipt: receipt,
    p_confirmed_item_ids: confirmedItemIds,
  });
  if (error?.code === "PT409" && error.message === "receipt claims require confirmation" && error.details) {
    return { error: "Alguien ya eligió ítems de esta boleta. Revísala y vuelve a intentar.", claimedItemIds: JSON.parse(error.details) as string[] };
  }
  return { error: error ? failureMessage(error, "No pudimos guardar la boleta. Intenta de nuevo.") : null };
}

type ReceiptSlot = { billId: string; receiptId?: string };
const receiptPath = ({ billId, receiptId }: ReceiptSlot) => `receipts/${encodeURIComponent(billId)}/${encodeURIComponent(receiptId ?? "first")}`;

export async function uploadReceiptPhoto({ image, ...slot }: ReceiptSlot & { image: Blob }): Promise<string> {
  const { data, error } = await api<{ photoId: string }>(receiptPath(slot), {
    method: "PUT", headers: { "Content-Type": image.type }, body: image,
  });
  if (error) throw new Error(failureMessage(error, "No pudimos subir la foto. Intenta de nuevo."));
  return data.photoId;
}

export async function readReceiptPhoto({ photoId, ...slot }: ReceiptSlot & { photoId: string }) {
  const { error } = await api(`${receiptPath(slot)}/${encodeURIComponent(photoId)}/parse`, { method: "POST" });
  if (error) throw new Error(failureMessage(error, "No pudimos leer la boleta. Intenta de nuevo."));
}

export function fetchReceiptPhoto({ photoId, ...slot }: ReceiptSlot & { photoId: string }) {
  return photo(`${receiptPath(slot)}/${encodeURIComponent(photoId)}`);
}
