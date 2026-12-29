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

const CLAIMS_CODE = "PT409";
const claimedIds = (error: { code?: string; message: string; details?: string }) =>
  error.code === CLAIMS_CODE && error.message === "receipt claims require confirmation" && error.details
    ? JSON.parse(error.details) as string[] : undefined;

/** Reemplaza una boleta con sus ítems. Con `claimedItemIds`, la base pide confirmar antes de borrar esos reclamos. */
export async function saveReceipt({ billId, receiptId, items, receipt, confirmedItemIds }: ReceiptDraft): Promise<SaveResult> {
  const { error } = await rpc("replace_receipt", {
    p_bill_id: billId,
    p_receipt_id: receiptId,
    p_items: items,
    p_receipt: receipt,
    p_confirmed_item_ids: confirmedItemIds,
  });
  const claimedItemIds = error ? claimedIds(error) : undefined;
  if (claimedItemIds) return { error: "Alguien ya eligió ítems de esta boleta. Revísala y vuelve a intentar.", claimedItemIds };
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

/** Lee la foto y reemplaza la boleta. Con `claimedItemIds`, hay ítems marcados que el anfitrión debe aceptar borrar. */
export async function readReceiptPhoto({ photoId, confirmedItemIds = [], ...slot }: ReceiptSlot & { photoId: string; confirmedItemIds?: string[] }): Promise<{ claimedItemIds?: string[] }> {
  const { error } = await api(`${receiptPath(slot)}/${encodeURIComponent(photoId)}/parse`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirmedItemIds }),
  });
  if (!error) return {};
  const claimedItemIds = claimedIds(error);
  if (claimedItemIds) return { claimedItemIds };
  throw new Error(error.code === "not_receipt"
    ? "Esto no parece una boleta. Prueba con otra foto o anótala a mano."
    : failureMessage(error, "No pudimos leer la boleta. Prueba con otra foto o anótala a mano."));
}

export function fetchReceiptPhoto({ photoId, ...slot }: ReceiptSlot & { photoId: string }) {
  return photo(`${receiptPath(slot)}/${encodeURIComponent(photoId)}`);
}
