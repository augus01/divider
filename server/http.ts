import type { IncomingMessage, ServerResponse } from "node:http";

export class HttpError extends Error {
  readonly status: number;
  // TEMPORAL (diagnóstico en preview): causa que solo se muestra en entornos de prueba.
  readonly detail?: unknown;

  constructor(status: number, message: string, detail?: unknown) {
    super(message);
    this.status = status;
    this.detail = detail;
  }
}

export function json(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
}

export async function readBody(req: IncomingMessage, max: number) {
  if (Number(req.headers["content-length"]) > max) throw new HttpError(413, "El archivo es demasiado grande.");
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array);
    size += bytes.length;
    if (size > max) {
      req.resume();
      throw new HttpError(413, "El archivo es demasiado grande.");
    }
    chunks.push(bytes);
  }
  return Buffer.concat(chunks);
}

export function enforceOrigin(req: IncomingMessage) {
  if (req.method === "GET" || req.method === "HEAD") return;
  const origin = req.headers.origin;
  if (origin === `https://${req.headers.host}` && req.headers["sec-fetch-site"] !== "cross-site") return;
  if (!process.env.AMPLIFY_DEPLOYMENT_ID && origin === `http://${req.headers.host}` &&
      req.headers["sec-fetch-site"] !== "cross-site") return;
  throw new HttpError(403, "Origen no permitido.");
}

// Solo los entornos de prueba de Amplify muestran la causa en la respuesta; producción nunca.
export function showsErrorDetail() {
  const name = process.env.AMPLIFY_ENVIRONMENT_NAME ?? "";
  return name === "preview" || name.startsWith("preview-");
}
