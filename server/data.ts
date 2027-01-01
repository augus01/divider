import type { IncomingMessage, ServerResponse } from "node:http";
import { consumeRateLimit, userData, type Backend } from "./auth/backend.ts";
import { getUserToken, invalidateUserToken, rateSubject } from "./auth/session.ts";
import { HttpError, readBody } from "./http.ts";
import { maybeRunHourlyPurge, photoKeys, removePhotos } from "./maintenance.ts";
import { emitMetrics } from "./metrics.ts";

const tables = new Set([
  "bills", "bill_members", "items", "claims", "receipts", "game_rounds", "game_scores", "lobby_presence",
  "payout_details", "transfer_payments", "groups", "group_members",
]);
const procedures = new Set([
  "create_bill", "join_bill", "view_closed_bill", "close_bill", "split_item", "set_item_claim", "replace_receipt", "delete_receipt",
  "set_receipt_payer", "set_receipt_tip", "create_game_round", "flip_round_coin", "submit_game_score", "heartbeat_lobby",
  "delete_bill", "anonymize_my_data",
  "save_payout_details", "set_transfer_paid",
  "demo_join_member", "demo_claim_item", "demo_mark_paid",
  "demo_lobby_ready", "demo_submit_score", "demo_flip_coin",
  "create_group", "join_group", "join_group_bill", "create_group_bill", "get_group_ledger", "create_demo_profile",
]);
const demoProcedures = new Set([
  "rpc/demo_join_member", "rpc/demo_claim_item", "rpc/demo_mark_paid",
  "rpc/demo_lobby_ready", "rpc/demo_submit_score", "rpc/demo_flip_coin",
  "rpc/create_demo_profile",
]);
const groupWriteProcedures = new Set(["rpc/create_group", "rpc/join_group", "rpc/join_group_bill", "rpc/create_group_bill"]);
const gameWriteProcedures = new Set(["rpc/create_game_round", "rpc/submit_game_score", "rpc/flip_round_coin"]);

export function isDataRoute(method: string, path: string) {
  if (method === "GET") return tables.has(path);
  if (method === "DELETE") return path === "claims";
  return method === "POST" && (path === "claims" || (path.startsWith("rpc/") && procedures.has(path.slice(4))));
}

export async function sendData(config: Backend, req: IncomingMessage, res: ServerResponse, url: URL) {
  const path = url.pathname.slice("/api/data/".length);
  const method = req.method ?? "";
  if (!isDataRoute(method, path)) throw new HttpError(404, "Ruta no disponible.");
  const token = await getUserToken(config, req, method === "GET");
  if (path === "rpc/join_bill" || path === "rpc/view_closed_bill") await consumeRateLimit(config, "join", rateSubject(req));
  if (demoProcedures.has(path)) await consumeRateLimit(config, "demo", rateSubject(req));
  if (path === "rpc/set_item_claim") await consumeRateLimit(config, "claim", rateSubject(req));
  if (groupWriteProcedures.has(path)) await consumeRateLimit(config, "group", rateSubject(req));
  if (gameWriteProcedures.has(path)) await consumeRateLimit(config, "game", rateSubject(req));

  const headers: Record<string, string> = {};
  const prefer = req.headers.prefer;
  if (prefer === "return=representation" || prefer === "return=minimal") headers.prefer = prefer;
  let body: string | undefined;
  if (method === "POST") {
    if (req.headers["content-type"]?.split(";")[0] !== "application/json") {
      throw new HttpError(415, "Formato no permitido.");
    }
    headers["content-type"] = "application/json";
    body = (await readBody(req, 512 * 1024)).toString("utf8");
  }
  const result = await userData(config, token, path + url.search, { method, headers, body });
  if (result.status === 401) invalidateUserToken(config, req, token);
  if (result.ok && method === "GET" && path === "bills") maybeRunHourlyPurge(config);
  if (result.ok && method === "POST" && path === "rpc/close_bill") emitMetrics({ BillsClosed: 1 });
  const responseBody = await result.text();
  if (result.ok && method === "POST" && path === "rpc/delete_bill") {
    try {
      await removePhotos(config, photoKeys(JSON.parse(responseBody)));
    } catch {
      // El borrado de la salida ya se completó; la cola conserva la foto.
    }
  }
  const contentType = result.headers.get("content-type");
  const retryAfter = result.status === 429 ? result.headers.get("retry-after") : null;
  res.writeHead(result.status, {
    "Cache-Control": "no-store",
    ...(retryAfter ? { "Retry-After": retryAfter } : {}),
    ...(result.ok ? (contentType ? { "Content-Type": contentType } : {}) : { "Content-Type": "application/json" }),
  });
  res.end(result.ok ? responseBody : JSON.stringify(publicError(result.status, responseBody)));
}

// La Data API describe tablas, columnas, funciones y permisos en sus errores: al navegador solo llegan
// los textos fijos que levantan los procedimientos propios y los códigos que la app traduce.
export function publicError(status: number, text: string) {
  let body: { code?: unknown; message?: unknown; details?: unknown } = {};
  try {
    const parsed: unknown = JSON.parse(text);
    if (parsed && typeof parsed === "object") body = parsed;
  } catch { /* cuerpo sin JSON */ }
  const code = typeof body.code === "string" ? body.code : "";
  const message = typeof body.message === "string" ? body.message : "";
  if (status === 401) return { message: "not authenticated" };
  if (code === "P0001" && message.length <= 80) return { code, message };
  // Ítems ya elegidos de una boleta que se reemplaza: la app los necesita para pedir confirmación.
  if (code === "PT409" && typeof body.details === "string") return { code, message, details: body.details };
  if (code === "22003") return { code, message: "out of range" };
  if (code === "23514" && message.includes("amount_limit")) return { code, message: "amount_limit" };
  return { message: "No pudimos completar la solicitud." };
}
