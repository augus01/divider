import { api, photo, rpc } from "@/infrastructure/http";
import type { Item, Receipt } from "@/features/cuenta";
import type { Reading } from "../domain/review";
import { failureMessage } from "@/shared/errors";

type ReceiptDraft = {
  billId: string;
  /** Sin valor, la primera boleta de la mesa. */
  receiptId: string | null;
  items: (Omit<Item, "id" | "bill_id" | "receipt_id"> & { id?: string })[];
  receipt: Partial<Pick<Receipt, "status" | "split_mode" | "merchant" | "total" | "parse_ok" | "tip_pct" | "tip_amount">> & {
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

/**
 * Lee la foto. Sin `preview` guarda la lectura en la boleta. Con `preview`, o si la boleta ya tiene ítems elegidos,
 * devuelve la lectura sin guardar nada para que el anfitrión la revise primero.
 */
export async function readReceiptPhoto({ photoId, preview = false, ...slot }: ReceiptSlot & { photoId: string; preview?: boolean }): Promise<Reading | null> {
  const { data, error } = await api<{ reading?: Reading }>(`${receiptPath(slot)}/${encodeURIComponent(photoId)}/parse`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ preview }),
  });
  if (!error) return data?.reading ?? null;
  if (!preview && claimedIds(error)) return readReceiptPhoto({ photoId, preview: true, ...slot });
  throw new Error(error.code === "not_receipt"
    ? "Esto no parece una boleta. Prueba con otra foto o anótala a mano."
    : failureMessage(error, "No pudimos leer la boleta. Prueba con otra foto o anótala a mano."));
}

/** Deja en la boleta la foto cuya lectura el anfitrión acaba de aceptar. Si falla, la boleta ya quedó guardada. */
export async function keepReceiptPhoto({ photoId, ...slot }: ReceiptSlot & { photoId: string }) {
  await api(`${receiptPath(slot)}/${encodeURIComponent(photoId)}/keep`, { method: "POST" });
}

/** La foto que el anfitrión revisa: la recién subida si trae `photoId`, o la que ya quedó guardada en la boleta. */
export function fetchReviewPhoto({ photoId, ...slot }: ReceiptSlot & { photoId?: string }) {
  return photo(photoId ? `${receiptPath(slot)}/${encodeURIComponent(photoId)}` : `${receiptPath(slot)}/photo`);
}
