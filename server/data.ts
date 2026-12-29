import type { IncomingMessage, ServerResponse } from "node:http";
import { consumeRateLimit, userData, type Backend } from "./auth/backend.ts";
import { getUserToken, invalidateUserToken, rateSubject } from "./auth/session.ts";
import { HttpError, readBody } from "./http.ts";
import { maybeRunHourlyPurge, photoKeys, removePhotos } from "./maintenance.ts";

const tables = new Set(["bills", "bill_members", "items", "claims", "receipts", "game_rounds", "game_scores", "lobby_presence",
  "payout_details", "transfer_payments"]);
const procedures = new Set([
  "create_bill", "join_bill", "close_bill", "split_item", "replace_receipt", "delete_receipt",
  "set_receipt_payer", "set_receipt_tip", "create_game_round", "submit_game_score", "heartbeat_lobby",
  "delete_bill", "anonymize_my_data",
  "save_payout_details", "set_transfer_paid",
]);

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
  if (path === "rpc/join_bill") await consumeRateLimit(config, "join", rateSubject(req));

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
  const responseBody = await result.text();
  if (result.ok && method === "POST" && path === "rpc/delete_bill") {
    try {
      await removePhotos(config, photoKeys(JSON.parse(responseBody)));
    } catch {
      // El borrado de la mesa ya se completó; la cola conserva la foto.
    }
  }
  const contentType = result.headers.get("content-type");
  const retryAfter = result.status === 429 ? result.headers.get("retry-after") : null;
  res.writeHead(result.status, {
    "Cache-Control": "no-store",
    ...(retryAfter ? { "Retry-After": retryAfter } : {}),
    ...(contentType ? { "Content-Type": contentType } : {}),
  });
  res.end(responseBody);
}
