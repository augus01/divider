import type { Bill, Claim, Item, Member, Receipt } from "@/features/cuenta";
import { readRows } from "@/infrastructure/http";
import { failureMessage } from "@/shared/errors";
import { getLocale } from "@/shared/locale";
import { SALIDAS_COPY } from "../domain/copy";

export type OutingRow = {
  is_host: boolean;
  amount_due: number | null;
  bill: Pick<Bill, "id" | "code" | "merchant" | "status" | "total" | "currency" | "is_demo" | "group_id"> & {
    created_at: string;
    closed_at: string | null;
    members: { user_id: string }[];
  };
};

/** Salidas de la persona, de la más reciente a la más antigua (incluye salidas recién creadas desde un grupo). */
export async function fetchOutings(uid: string): Promise<{ data: OutingRow[]; error: null } | { data: null; error: string }> {
  const { data, error } = await readRows<Omit<OutingRow, "bill"> & { bill: OutingRow["bill"] | null }>("bill_members", {
    select: "is_host,amount_due,joined_at,bill:bills(id,code,merchant,status,total,currency,is_demo,group_id,created_at,closed_at,members:bill_members(user_id))",
    user_id: `eq.${uid}`, order: "joined_at.desc",
  });
  if (error) return { data: null, error: failureMessage(error, SALIDAS_COPY[getLocale()].loadError) };
  return {
    data: data.filter((row): row is OutingRow => row.bill !== null && (row.bill.status !== "draft" || row.bill.group_id != null)),
    error: null,
  };
}

/** Lo necesario para calcular el avance de varias salidas a la vez. `null` si algo no se pudo leer. */
export async function fetchOpenTables(billIds: string[]) {
  if (!billIds.length) return { members: [], receipts: [], items: [], claims: [] };
  const bill_id = `in.(${billIds.join(",")})`;
  const [members, receipts, items, claims] = await Promise.all([
    readRows<Member>("bill_members", { bill_id, select: "bill_id,user_id,name,is_host" }),
    readRows<Omit<Receipt, "tip_pct">>("receipts", { bill_id, select: "id,bill_id,status,split_mode,merchant,total,parse_ok", order: "created_at" }),
    readRows<Item>("items", { bill_id }),
    readRows<Claim>("claims", { bill_id }),
  ]);
  if (members.error || receipts.error || items.error || claims.error) return null;
  return {
    members: members.data,
    // El avance no muestra propina, por eso no se pide.
    receipts: receipts.data.map((receipt) => ({ ...receipt, tip_pct: 0, tip_amount: null })),
    items: items.data,
    claims: claims.data,
  };
}
