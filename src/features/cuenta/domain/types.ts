import type { RawReceipt } from "@/shared/receipt";

export type Bill = {
  id: string;
  code: string;
  host_id: string;
  status: "draft" | "review" | "open" | "closed";
  merchant: string | null;
  currency: string;
  subtotal: number | null;
  discount_total: number;
  total: number | null;
  receipt_path: string | null;
  parse_ok: boolean | null;
  created_at?: string;
  closed_at?: string | null;
  is_demo?: boolean;
  group_id?: string | null;
};

export type Item = {
  id: string;
  bill_id: string;
  receipt_id: string;
  kind: "item" | "discount";
  name: string;
  qty: number;
  unit_price: number | null;
  line_total: number;
  position: number;
};

/** Una boleta de la salida. `review` = el anfitrión todavía no la confirma. */
export type Receipt = {
  id: string;
  bill_id: string;
  status: "review" | "open";
  split_mode: "items" | "equal";
  merchant: string | null;
  total: number | null;
  parse_ok: boolean | null;
  /** Propina porcentual que se suma al total cuando `tip_amount` no está definido; 0 si no corresponde. */
  tip_pct: number;
  /** Propina exacta en pesos leída o fijada para la boleta; cuando existe, manda sobre `tip_pct`. */
  tip_amount?: number | null;
  /** Miembro que la pagó; sin valor, el anfitrión. */
  paid_by?: string | null;
  /** Llave de la foto con la que se leyó; sin valor, se anotó a mano. */
  photo_path?: string | null;
  /** Transcripción literal del escáner, para marcar datos por revisar en código. */
  raw_parse?: RawReceipt | null;
};

export type Claim = { item_id: string; user_id: string; bill_id: string; shares: number };

export type Member = {
  bill_id: string;
  user_id: string;
  name: string;
  is_host: boolean;
  is_simulated?: boolean;
  joined_at?: string;
  amount_due?: number | null;
};

/** Todo lo que se sabe de una salida. */
export type TableData = { bill: Bill; members: Member[]; receipts: Receipt[]; items: Item[]; claims: Claim[] };
