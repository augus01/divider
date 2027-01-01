import { deleteRows, photo, rpc, writeData } from "@/infrastructure/http";

type Result = { error: { message: string } | null };

/** Entra a la salida con su código. Devuelve el id de la salida. */
/** Id de la salida cerrada con ese código, para ver su resumen sin sumarse. `null` si no hay una. */
export async function viewClosedBill(code: string) {
  const { data } = await rpc<string | null>("view_closed_bill", { bill_code: code });
  return data ?? null;
}

export async function joinBill(code: string, memberName: string) {
  const { data, error } = await rpc<string>("join_bill", { bill_code: code, member_name: memberName });
  return error ? { billId: null, error } : { billId: data, error: null };
}

export async function closeBill(
  billId: string, amounts: Record<string, number>, claimSnapshot: Record<string, Record<string, number>>,
): Promise<Result> {
  return rpc("close_bill", { b: billId, amounts, claim_snapshot: claimSnapshot });
}

export function anonymizeMyData(billId: string) {
  return rpc<void>("anonymize_my_data", { p_bill_id: billId });
}

export async function claimItem(billId: string, itemId: string): Promise<Result> {
  return writeData("claims", { item_id: itemId, bill_id: billId, shares: 1 });
}

export async function releaseItem(itemId: string, uid: string): Promise<Result> {
  return deleteRows("claims", { item_id: `eq.${itemId}`, user_id: `eq.${uid}` });
}

export async function splitItem(itemId: string, users: string[]): Promise<Result> {
  return rpc("split_item", { it: itemId, users });
}

export async function setItemClaim(itemId: string, shares: number): Promise<Result> {
  return rpc("set_item_claim", { p_item_id: itemId, p_shares: shares });
}

export async function demoJoinMember(billId: string, memberKey: "cata" | "benja" | "sofi") {
  return rpc<boolean>("demo_join_member", { p_bill_id: billId, p_member_key: memberKey });
}

export async function demoClaimItem(billId: string, memberKey: "cata" | "benja" | "sofi", itemId: string) {
  return rpc<boolean>("demo_claim_item", { p_bill_id: billId, p_member_key: memberKey, p_item_id: itemId });
}

export async function demoMarkPaid(billId: string) {
  return rpc<string | null>("demo_mark_paid", { p_bill_id: billId });
}

export async function deleteReceipt(receiptId: string): Promise<Result> {
  return rpc("delete_receipt", { p_receipt_id: receiptId });
}

export async function setReceiptPayer(receiptId: string, userId: string): Promise<Result> {
  return rpc("set_receipt_payer", { p_receipt_id: receiptId, p_user_id: userId });
}

export async function setReceiptTip(receiptId: string, pct: number, amount: number | null = null): Promise<Result> {
  return rpc("set_receipt_tip", { p_receipt_id: receiptId, p_tip_pct: pct, p_tip_amount: amount });
}

/** La foto guardada de una boleta; la puede ver cualquier integrante de la salida. */
export function fetchReceiptPhoto(billId: string, receiptId: string) {
  return photo(`receipts/${encodeURIComponent(billId)}/${encodeURIComponent(receiptId)}/photo`);
}
