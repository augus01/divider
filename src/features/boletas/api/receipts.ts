import { supabase } from "@/infrastructure/supabase";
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
  const { error } = await supabase.rpc("replace_receipt", {
    p_bill_id: billId,
    p_receipt_id: receiptId,
    p_items: items,
    p_receipt: receipt,
    p_confirmed_item_ids: confirmedItemIds,
  });
  if (error?.code === "PT409" && error.message === "receipt claims require confirmation") {
    return { error: "Alguien ya eligió ítems de esta boleta. Revísala y vuelve a intentar.", claimedItemIds: JSON.parse(error.details) as string[] };
  }
  return { error: error ? failureMessage(error, "No pudimos guardar la boleta. Intenta de nuevo.") : null };
}

type Photo = { billId: string; uid: string; receiptId?: string; image: Blob };

/** Guarda la foto. Devuelve su ruta en Storage. */
export async function uploadReceiptPhoto({ billId, uid, receiptId, image }: Photo): Promise<string> {
  const path = `${uid}/${billId}-${Date.now()}.jpg`;
  const upload = await supabase.storage.from("receipts").upload(path, image, { contentType: "image/jpeg", upsert: true });
  if (upload.error) throw new Error(failureMessage(upload.error, "No pudimos subir la foto. Intenta de nuevo."));
  if (!receiptId) {
    const update = await supabase.from("bills").update({ receipt_path: path }).eq("id", billId);
    if (update.error) throw new Error(failureMessage(update.error, "No pudimos guardar la foto. Intenta de nuevo."));
  }
  return path;
}

/** Pide a la Edge Function que lea la foto ya subida. */
export async function readReceiptPhoto({ billId, receiptId, path }: { billId: string; receiptId?: string; path: string }) {
  const { error } = await supabase.functions.invoke("parse-receipt", {
    body: receiptId ? { receipt: { id: receiptId, bill_id: billId, path } } : { bill_id: billId },
  });
  if (!error) return;
  const response = (error as { context?: Response }).context;
  const body = response ? await response.json().catch(() => null) as { error?: string } | null : null;
  throw new Error(body?.error ?? (error as Error).message);
}
