import { randomUUID } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { normalize } from "../../src/shared/receipt.ts";
import { userData, type Backend } from "../auth/backend.ts";
import { getSession, getUserToken } from "../auth/session.ts";
import { logRequestError } from "../error-log.ts";
import { HttpError, json, readBody } from "../http.ts";
import { emitMetrics } from "../metrics.ts";
import { imageLimit, receiptServices, type Format, type ReceiptServices } from "./services.ts";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function receiptLogPath(method: string | undefined, pathname: string) {
  if (method === "PUT") return "/api/receipts/:billId/:slot";
  if (method === "POST" && pathname.endsWith("/parse")) return "/api/receipts/:billId/:slot/:photoId/parse";
  if (method === "POST" && pathname.endsWith("/keep")) return "/api/receipts/:billId/:slot/:photoId/keep";
  if (method === "GET" && pathname.endsWith("/photo")) return "/api/receipts/:billId/:receiptId/photo";
  if (method === "GET") return "/api/receipts/:billId/:slot/:photoId";
  return "/api/receipts/*";
}

export function imageFormat(bytes: Uint8Array): Format | null {
  const data = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (data.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "jpeg";
  if (data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (data.length >= 12 && data.toString("ascii", 0, 4) === "RIFF" && data.toString("ascii", 8, 12) === "WEBP") return "webp";
  return null;
}

async function owner(config: Backend, req: IncomingMessage, billId: string) {
  const uid = await getSession(config, req);
  if (!uid) throw new HttpError(401, "Tu sesión venció.");
  const token = await getUserToken(config, req);
  const answer = await userData(config, token, `bills?id=eq.${billId}&select=host_id,status`);
  if (!answer.ok) throw new HttpError(502, "No pudimos leer la salida.");
  const rows = await answer.json() as { host_id: string; status: string }[];
  if (rows[0]?.host_id !== uid) throw new HttpError(403, "Solo el anfitrión puede leer la boleta.");
  if (rows[0].status === "closed" && req.method !== "GET") throw new HttpError(409, "La salida ya está cerrada.");
  return token;
}

/** Llave de la foto guardada de una boleta. La lee cualquier integrante de la salida; quien solo mira una salida cerrada, no. */
async function savedPhotoKey(config: Backend, req: IncomingMessage, billId: string, receiptId: string) {
  const uid = await getSession(config, req);
  if (!uid) throw new HttpError(401, "Tu sesión venció.");
  const token = await getUserToken(config, req);
  const member = await userData(config, token, `bill_members?bill_id=eq.${billId}&user_id=eq.${encodeURIComponent(uid)}&select=user_id`);
  if (!member.ok) throw new HttpError(502, "No pudimos leer la salida.");
  if ((await member.json() as unknown[]).length === 0) throw new HttpError(403, "Solo quienes están en la salida pueden ver la foto.");
  const answer = await userData(config, token, `receipts?id=eq.${receiptId}&bill_id=eq.${billId}&select=photo_path`);
  if (!answer.ok) throw new HttpError(502, "No pudimos leer la boleta.");
  const key = (await answer.json() as { photo_path: string | null }[])[0]?.photo_path;
  if (!key?.startsWith(`receipts/${billId}/`)) throw new HttpError(404, "La boleta no tiene foto.");
  return key;
}

async function sendImage(res: ServerResponse, bytes: Uint8Array) {
  const format = imageFormat(bytes);
  if (!format) throw new HttpError(422, "No pudimos leer la foto.");
  res.writeHead(200, { "Content-Type": `image/${format}`, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
  res.end(bytes);
}

async function getImage(services: ReceiptServices, key: string, method: string | undefined, path: string) {
  try {
    return await services.get(key);
  } catch (error) {
    if (error instanceof HttpError) throw error;
    if (error instanceof Error && (error.name === "NoSuchKey" || ("code" in error && error.code === "ENOENT"))) {
      throw new HttpError(404, "La foto no existe.");
    }
    logRequestError("receipt.get", method, path, error);
    throw new HttpError(502, "No pudimos descargar la foto.");
  }
}

/** Lee la foto. Con `preview` devuelve la lectura sin tocar la boleta, para que el anfitrión la revise antes de reemplazarla. */
async function parse(
  config: Backend, token: string, services: ReceiptServices, billId: string, slot: string, bytes: Uint8Array, preview: boolean,
) {
  const format = imageFormat(bytes);
  if (!format) throw new HttpError(422, "No pudimos leer la foto.");
  const startedAt = Date.now();
  const raw = await services.transcribe(bytes, format);
  const usage = services.consumeUsage?.() ?? null;
  const n = normalize(raw);
  const notReceipt = raw.is_receipt === false || (n.items.length === 0 && !n.total);
  const elapsedSeconds = Number(((Date.now() - startedAt) / 1000).toFixed(3));
  const tokenMetrics = usage
    ? { BedrockInputTokens: usage.inputTokens, BedrockOutputTokens: usage.outputTokens }
    : {};
  emitMetrics({
    ReceiptsParsed: 1,
    ReceiptParseSeconds: elapsedSeconds,
    ReceiptsBalancedWithoutEdit: !notReceipt && n.ok ? 1 : 0,
    ...tokenMetrics,
  });
  if (notReceipt) return null;
  const items = [
    ...n.items.map((item, position) => ({
      kind: "item" as const, position, name: item.name, qty: item.qty, unit_price: item.unit_price, line_total: item.line_total,
    })),
    ...n.discounts.map((discount, i) => ({
      kind: "discount" as const, position: 1000 + i, name: discount.name, qty: 1, unit_price: null, line_total: discount.amount,
    })),
  ];
  if (preview) {
    return {
      reading: {
        merchant: n.merchant,
        total: n.total,
        tip_pct: n.tip_pct,
        tip_amount: n.tip_fixed,
        printed_tip: n.tip_amount,
        issues: n.issues,
        items: [
          ...n.items.map((item, position) => ({
            kind: "item" as const, position, name: item.name, qty: item.qty, unit_price: item.unit_price,
            line_total: item.line_total, needs_review: item.needs_review, review_reason: item.review_reason,
          })),
          ...n.discounts.map((discount, i) => ({
            kind: "discount" as const, position: 1000 + i, name: discount.name, qty: 1, unit_price: null,
            line_total: discount.amount, needs_review: false, review_reason: null,
          })),
        ],
      },
    };
  }
  return userData(config, token, "rpc/replace_receipt", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({
      p_bill_id: billId, p_receipt_id: slot === "first" ? null : slot, p_items: items,
      p_receipt: { status: "review", merchant: n.merchant, currency: n.currency, subtotal: n.subtotal,
        discount_total: n.discount_total, total: n.total, tip_pct: n.tip_pct, tip_amount: n.tip_fixed, parse_ok: n.ok, raw_parse: raw },
    }),
  });
}

/** Deja la foto en la boleta que se leyó con ella. Si falla, la lectura sigue siendo válida. */
async function rememberPhoto(config: Backend, token: string, billId: string, slot: string, key: string, path: string) {
  try {
    const answer = await userData(config, token, "rpc/set_receipt_photo", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ p_bill_id: billId, p_receipt_id: slot === "first" ? null : slot, p_photo_path: key }),
    });
    if (!answer.ok) throw new Error(`set_receipt_photo ${answer.status}`);
  } catch (error) {
    logRequestError("receipt.photo", "POST", path, error);
  }
}

async function wantsPreview(req: IncomingMessage) {
  const text = (await readBody(req, 1024)).toString("utf8");
  if (!text) return false;
  try { return (JSON.parse(text) as { preview?: unknown }).preview === true; } catch { throw new HttpError(400, "Solicitud no válida."); }
}

export async function sendReceipt(
  config: Backend, req: IncomingMessage, res: ServerResponse, url: URL,
  makeServices = receiptServices,
) {
  const [billId, slot, photoId, operation, extra] = url.pathname.slice("/api/receipts/".length).split("/");
  if (req.method === "GET" && photoId === "photo" && operation === undefined && uuid.test(billId) && uuid.test(slot)) {
    const saved = await savedPhotoKey(config, req, billId, slot);
    const logPath = receiptLogPath(req.method, url.pathname);
    return sendImage(res, await getImage(makeServices(config), saved, req.method, logPath));
  }
  const upload = req.method === "PUT" && photoId === undefined;
  const download = req.method === "GET" && operation === undefined;
  const ocr = req.method === "POST" && operation === "parse";
  // El anfitrión aceptó la lectura de una foto nueva: recién ahí la boleta pasa a mostrar esa foto.
  const keep = req.method === "POST" && operation === "keep";
  if (!uuid.test(billId) || !(slot === "first" || uuid.test(slot)) || extra !== undefined ||
      (!upload && !((download || ocr || keep) && uuid.test(photoId)))) throw new HttpError(404, "Ruta no disponible.");
  const token = await owner(config, req, billId);
  const services = makeServices(config);
  const id = upload ? randomUUID() : photoId;
  const key = `receipts/${billId}/${slot}/${id}`;
  const path = receiptLogPath(req.method, url.pathname);
  if (upload) {
    const bytes = await readBody(req, imageLimit);
    const format = imageFormat(bytes);
    if (!format || req.headers["content-type"] !== `image/${format}`) throw new HttpError(415, "Formato de imagen no permitido.");
    await services.put(key, bytes, format);
    try {
      const answer = await userData(config, token, "rpc/record_receipt_photo", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ p_bill_id: billId, p_key: key }),
      });
      if (!answer.ok) throw new HttpError(409, "No pudimos guardar la foto.");
    } catch (error) {
      await services.remove(key).catch(() => {});
      throw error;
    }
    json(res, 201, { photoId: id });
  } else if (keep) {
    await getImage(services, key, req.method, path);
    await rememberPhoto(config, token, billId, slot, key, path);
    json(res, 200, { ok: true });
  } else if (download) {
    await sendImage(res, await getImage(services, key, req.method, path));
  } else {
    const bytes = await getImage(services, key, req.method, path);
    const answer = await parse(config, token, services, billId, slot, bytes, await wantsPreview(req));
    if (!answer) json(res, 422, { error: "Esto no parece una boleta.", code: "not_receipt" });
    else if ("reading" in answer) json(res, 200, answer);
    else if (answer.ok) {
      await rememberPhoto(config, token, billId, slot, key, path);
      json(res, 200, { ok: true });
    }
    else {
      res.writeHead(answer.status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      res.end(await answer.text());
    }
  }
}
