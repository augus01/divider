import { supabase } from "@/infrastructure/supabase";
import { failureMessage } from "@/shared/errors";
import type { Bill, TableData } from "../domain/types";

export const TABLE_PARTS = ["bill", "members", "receipts", "items", "claims"] as const;
export type TablePart = (typeof TABLE_PARTS)[number];

const TABLES: Record<TablePart, string> = {
  bill: "bills", members: "bill_members", receipts: "receipts", items: "items", claims: "claims",
};

const queries = {
  bill: (billId: string) => supabase.from("bills").select("*").eq("id", billId).single(),
  members: (billId: string) => supabase.from("bill_members").select("*").eq("bill_id", billId).order("joined_at"),
  receipts: (billId: string) => supabase.from("receipts").select("id, bill_id, status, split_mode, merchant, total, parse_ok, tip_pct, paid_by").eq("bill_id", billId).order("created_at"),
  items: (billId: string) => supabase.from("items").select("*").eq("bill_id", billId).order("position"),
  claims: (billId: string) => supabase.from("claims").select("*").eq("bill_id", billId),
};

export async function fetchTablePart<K extends TablePart>(part: K, billId: string) {
  const { data, error } = await queries[part](billId);
  return { data: data as TableData[K], error };
}

/** Avisa qué parte de la mesa cambió en Realtime. Devuelve la función que cierra el canal. */
export function subscribeToTable(billId: string, onChange: (...parts: TablePart[]) => void) {
  const channel = supabase.channel(`mesa:${billId}`, { config: { postgres_changes_options: { wait: true } } });
  for (const part of TABLE_PARTS) {
    const table = TABLES[part];
    const column = part === "bill" ? "id" : "bill_id";
    const filter = `${column}=eq.${billId}`;
    channel
      .on("postgres_changes", { event: "INSERT", schema: "public", table, filter }, () => onChange(part))
      .on("postgres_changes", { event: "UPDATE", schema: "public", table, filter }, () => onChange(part))
      // Supabase no filtra los DELETE y puede enviar solo su clave primaria.
      .on("postgres_changes", { event: "DELETE", schema: "public", table }, ({ old }) => {
        if (old[column] == null || old[column] === billId) onChange(part);
      });
  }
  channel.subscribe((status) => { if (status === "SUBSCRIBED") onChange(...TABLE_PARTS); });
  return () => { void supabase.removeChannel(channel); };
}

/** Crea una mesa con `hostName` de anfitrión. Devuelve su id. */
export async function createBill(hostName: string): Promise<string> {
  const { data, error } = await supabase.rpc("create_bill", { host_name: hostName });
  if (error) throw new Error(failureMessage(error, "No pudimos crear la salida. Intenta de nuevo."));
  return (data as Bill).id;
}
