import { timingSafeEqual } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { defaultChainCredentialsProvider } from "@aws-amplifygen3/auth-js/server";
import { createClient } from "@aws-amplifygen3/backend-client-js";
import { backend, type Backend } from "./auth/backend.ts";
import { HttpError, json } from "./http.ts";
import { receiptServices } from "./receipts/services.ts";

const hourMs = 60 * 60 * 1000;
let nextPurgeAt = 0;

export function isValidMaintenanceToken(provided: string | undefined, expected: string | undefined): boolean {
  if (!provided || !expected) return false;
  const actual = Buffer.from(provided);
  const secret = Buffer.from(expected);
  return actual.length === secret.length && timingSafeEqual(actual, secret);
}

export function photoKeys(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((key): key is string => typeof key === "string" && key.length > 0) : [];
}

export async function removePhotos(config: Backend, keys: string[], makeServices = receiptServices): Promise<string[]> {
  if (keys.length === 0) return [];
  const services = makeServices(config);
  const deleted: string[] = [];
  for (const key of keys) {
    try {
      await services.remove(key);
      deleted.push(key);
    } catch {
      // La cola conserva la foto para el próximo intento.
    }
  }
  return deleted;
}

export async function runPurge(config: Backend, force: boolean, makeServices = receiptServices): Promise<{ deletedPhotos: number }> {
  try {
    const admin = createClient(config.url, { awsCredentialsProvider: defaultChainCredentialsProvider("privacy retention") });
    const { data, error } = await admin.rpc("run_purge_expired", { p_force: force });
    if (error) throw error;
    const deleted = await removePhotos(config, photoKeys(data), makeServices);
    if (deleted.length > 0) {
      const ack = await admin.rpc("ack_deleted_photos", { p_keys: deleted });
      if (ack.error) throw ack.error;
    }
    return { deletedPhotos: deleted.length };
  } catch {
    throw new HttpError(503, "No pudimos completar el borrado. Intenta de nuevo.");
  }
}

export function maybeRunHourlyPurge(config: Backend) {
  const now = Date.now();
  if (now < nextPurgeAt) return;
  nextPurgeAt = now + hourMs;
  void runPurge(config, false).catch(() => {});
}

export async function sendMaintenancePurge(
  req: IncomingMessage, res: ServerResponse, getBackend = backend,
) {
  const header = req.headers["x-maintenance-token"];
  const bearer = req.headers.authorization?.match(/^Bearer (.+)$/i)?.[1];
  const expected = process.env.MAINTENANCE_TOKEN;
  if (!isValidMaintenanceToken(typeof header === "string" ? header : undefined, expected) &&
      !isValidMaintenanceToken(bearer, expected)) {
    throw new HttpError(404, "Ruta no disponible.");
  }
  json(res, 200, { ok: true, ...await runPurge(getBackend(), true) });
}
