import { readRows, rpc } from "@/infrastructure/http";
import { failureMessage } from "@/shared/errors";
import type { Bill, TableData } from "../domain/types";

export const TABLE_PARTS = ["bill", "members", "receipts", "items", "claims"] as const;
export type TablePart = (typeof TABLE_PARTS)[number];

const TABLES: Record<TablePart, string> = {
  bill: "bills", members: "bill_members", receipts: "receipts", items: "items", claims: "claims",
};

const query: Record<TablePart, Record<string, string>> = {
  bill: {},
  members: { order: "joined_at,user_id" },
  receipts: { select: "id,bill_id,status,split_mode,merchant,total,parse_ok,tip_pct,tip_amount,paid_by,photo_path,raw_parse", order: "created_at,id" },
  items: { order: "position,id" },
  claims: { order: "item_id,user_id" },
};

export async function fetchTablePart<K extends TablePart>(part: K, billId: string, signal?: AbortSignal) {
  const rows = await readRows<unknown>(TABLES[part], {
    ...query[part], [part === "bill" ? "id" : "bill_id"]: `eq.${billId}`,
  }, signal);
  if (rows.error) return { data: null, error: rows.error };
  const data = part === "bill" ? rows.data[0] : rows.data;
  if (data === undefined) return { data: null, error: { message: "not a member" } };
  return { data: data as TableData[K], error: null };
}

/** Crea una salida con `hostName` de anfitrión. Devuelve su id. */
export async function createBill(hostName: string, isDemo = false): Promise<string> {
  const { data, error } = await rpc<Bill>("create_bill", isDemo ? { host_name: hostName, p_is_demo: true } : { host_name: hostName });
  if (error) throw new Error(failureMessage(error, "No pudimos crear la salida. Intenta de nuevo."));
  return data.id;
}

export function deleteBill(billId: string) {
  return rpc<string[]>("delete_bill", { p_bill_id: billId });
}
