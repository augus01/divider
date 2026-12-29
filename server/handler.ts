import type { IncomingMessage, ServerResponse } from "node:http";
import { backend } from "./auth/backend.ts";
import { getSession, startGuest } from "./auth/session.ts";
import { isDataRoute, sendData } from "./data.ts";
import { logRequestError } from "./error-log.ts";
import { enforceOrigin, HttpError, json, showsErrorDetail } from "./http.ts";
import { receiptLogPath, sendReceipt } from "./receipts/routes.ts";

export async function handle(req: IncomingMessage, res: ServerResponse) {
  let path = "(unknown)";
  try {
    const url = new URL(req.url ?? "/", "http://localhost");
    enforceOrigin(req);
    if (url.pathname === "/api/session" && req.method === "GET") {
      path = url.pathname;
      const uid = await getSession(backend(), req);
      json(res, 200, { uid });
    } else if (url.pathname === "/api/session/guest" && req.method === "POST") {
      path = url.pathname;
      const { uid, cookie } = await startGuest(backend(), req);
      if (cookie) res.setHeader("Set-Cookie", cookie);
      json(res, cookie ? 201 : 200, { uid });
    } else if (url.pathname.startsWith("/api/data/")) {
      path = isDataRoute(req.method ?? "", url.pathname.slice("/api/data/".length)) ? url.pathname : "/api/data/*";
      await sendData(backend(), req, res, url);
    } else if (url.pathname.startsWith("/api/receipts/")) {
      path = receiptLogPath(req.method, url.pathname);
      await sendReceipt(backend(), req, res, url);
    } else {
      json(res, 404, { error: "Ruta no disponible." });
    }
  } catch (error) {
    const detail = error instanceof HttpError ? undefined : logRequestError("api.unhandled", req.method, path, error);
    if (res.headersSent) {
      res.destroy();
      return;
    }
    if (error instanceof HttpError) {
      if (error.status === 429) res.setHeader("Retry-After", "60");
      // TEMPORAL (diagnóstico en preview): la causa y las direcciones con que llegó esta misma solicitud.
      const debug = showsErrorDetail() && path === "/api/session/guest" ? {
        detail: error.detail,
        network: {
          forwardedFor: req.headers["x-forwarded-for"] ?? null,
          viewerAddress: req.headers["cloudfront-viewer-address"] ?? null,
          remoteAddress: req.socket.remoteAddress ?? null,
        },
      } : {};
      json(res, error.status, { error: error.message, ...debug });
    } else {
      json(res, 502, {
        error: "No pudimos completar la solicitud. Intenta de nuevo.",
        ...(showsErrorDetail() ? { detail } : {}),
      });
    }
  }
}
