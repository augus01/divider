import { supabase } from "@/infrastructure/supabase";

type Result = { error: { message: string } | null };

/** Entra a la mesa con su código. Devuelve el id de la mesa. */
export async function joinBill(code: string, memberName: string) {
  const { data, error } = await supabase.rpc("join_bill", { bill_code: code, member_name: memberName });
  return { billId: data as string, error };
}

export async function closeBill(
  billId: string, amounts: Record<string, number>, claimSnapshot: Record<string, Record<string, number>>,
): Promise<Result> {
  return supabase.rpc("close_bill", { b: billId, amounts, claim_snapshot: claimSnapshot });
}

export async function claimItem(billId: string, itemId: string): Promise<Result> {
  return supabase.from("claims").insert({ item_id: itemId, bill_id: billId, shares: 1 });
}

export async function releaseItem(itemId: string, uid: string): Promise<Result> {
  return supabase.from("claims").delete().eq("item_id", itemId).eq("user_id", uid);
}

export async function splitItem(itemId: string, users: string[]): Promise<Result> {
  return supabase.rpc("split_item", { it: itemId, users });
}

export async function deleteReceipt(receiptId: string): Promise<Result> {
  return supabase.rpc("delete_receipt", { p_receipt_id: receiptId });
}

export async function setReceiptPayer(receiptId: string, userId: string): Promise<Result> {
  return supabase.rpc("set_receipt_payer", { p_receipt_id: receiptId, p_user_id: userId });
}

export async function setReceiptTip(receiptId: string, pct: number): Promise<Result> {
  return supabase.rpc("set_receipt_tip", { p_receipt_id: receiptId, p_tip_pct: pct });
}
