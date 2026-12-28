import { supabase } from "@/infrastructure/supabase";
import type { Bill, Claim, Item, Member, Receipt } from "@/features/cuenta";

export type OutingRow = {
  is_host: boolean;
  amount_due: number | null;
  bill: Pick<Bill, "id" | "code" | "merchant" | "status" | "total" | "currency"> & {
    created_at: string;
    closed_at: string | null;
    members: { count: number }[];
  };
};

/** Mesas de la persona, de la más reciente a la más antigua y sin borradores. `null` si no se pudieron leer. */
export async function fetchOutings(uid: string): Promise<OutingRow[] | null> {
  const { data, error } = await supabase
    .from("bill_members")
    .select("is_host, amount_due, joined_at, bill:bills(id, code, merchant, status, total, currency, created_at, closed_at, members:bill_members(count))")
    .eq("user_id", uid)
    .order("joined_at", { ascending: false });
  if (error) return null;
  return (data as unknown as { bill: OutingRow["bill"] | null }[])
    .filter((row): row is OutingRow => row.bill !== null && row.bill.status !== "draft");
}

/** Lo necesario para calcular el avance de varias mesas a la vez. `null` si algo no se pudo leer. */
export async function fetchOpenTables(billIds: string[]) {
  const [members, receipts, items, claims] = await Promise.all([
    supabase.from("bill_members").select("bill_id, user_id, name, is_host").in("bill_id", billIds),
    supabase.from("receipts").select("id, bill_id, status, split_mode, merchant, total, parse_ok").in("bill_id", billIds).order("created_at"),
    supabase.from("items").select("*").in("bill_id", billIds),
    supabase.from("claims").select("*").in("bill_id", billIds),
  ]);
  if (members.error || receipts.error || items.error || claims.error) return null;
  return {
    members: members.data as Member[],
    // El avance no muestra propina, por eso no se pide.
    receipts: receipts.data.map((receipt) => ({ ...receipt, tip_pct: 0 })) as Receipt[],
    items: items.data as Item[],
    claims: claims.data as Claim[],
  };
}
