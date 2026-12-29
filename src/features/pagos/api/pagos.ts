import { readRows, rpc } from "@/infrastructure/http";
import type { MemberPayout, PayoutDetails } from "../domain/payout";
import type { Payment } from "../domain/payments";

export async function fetchPagos(billId: string, signal?: AbortSignal) {
  const bill_id = `eq.${billId}`;
  const [details, payments] = await Promise.all([
    readRows<MemberPayout>("payout_details", {
      select: "user_id,holder_name,document_id,bank,account_type,account_number,email", bill_id, order: "user_id",
    }, signal),
    readRows<Payment>("transfer_payments", { select: "from_user,to_user", bill_id, order: "from_user,to_user" }, signal),
  ]);
  if (details.error) return { data: null, error: details.error };
  if (payments.error) return { data: null, error: payments.error };
  return { data: { details: details.data, payments: payments.data }, error: null };
}

export const savePayoutDetails = (billId: string, d: PayoutDetails) => rpc("save_payout_details", {
  p_bill_id: billId, p_holder_name: d.holder_name, p_document_id: d.document_id, p_bank: d.bank,
  p_account_type: d.account_type, p_account_number: d.account_number, p_email: d.email,
});

export const setTransferPaid = (billId: string, to: string, paid: boolean) =>
  rpc("set_transfer_paid", { p_bill_id: billId, p_to_user: to, p_paid: paid });
