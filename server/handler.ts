import type { IncomingMessage, ServerResponse } from "node:http";
import { backend } from "./auth/backend.ts";
import { getSession, startGuest } from "./auth/session.ts";
import { sendData } from "./data.ts";
import { enforceOrigin, describeError, HttpError, json, showsErrorDetail } from "./http.ts";
import { sendReceipt } from "./receipts/routes.ts";

export async function handle(req: IncomingMessage, res: ServerResponse) {
  try {
    const url = new URL(req.url ?? "/", "http://localhost");
    enforceOrigin(req);
    if (url.pathname === "/api/session" && req.method === "GET") {
      const uid = await getSession(backend(), req);
      json(res, 200, { uid });
    } else if (url.pathname === "/api/session/guest" && req.method === "POST") {
      const { uid, cookie } = await startGuest(backend(), req);
      if (cookie) res.setHeader("Set-Cookie", cookie);
      json(res, cookie ? 201 : 200, { uid });
    } else if (url.pathname.startsWith("/api/data/")) {
      await sendData(backend(), req, res, url);
    } else if (url.pathname.startsWith("/api/receipts/")) {
      await sendReceipt(backend(), req, res, url);
    } else {
      json(res, 404, { error: "Ruta no disponible." });
    }
  } catch (error) {
    const detail = error instanceof HttpError ? undefined : describeError(req, error);
    if (detail) console.error("DIVIDER_ERROR " + JSON.stringify(detail));
    if (res.headersSent) {
      res.destroy();
      return;
    }
    if (error instanceof HttpError) {
      if (error.status === 429) res.setHeader("Retry-After", "60");
      json(res, error.status, { error: error.message });
    } else {
      json(res, 502, {
        error: "No pudimos completar la solicitud. Intenta de nuevo.",
        ...(showsErrorDetail() ? { detail } : {}),
      });
    }
  }
}
