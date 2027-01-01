import { createServer } from "node:http";
import { createHash } from "node:crypto";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { rateSubject } from "./auth/session.ts";
import { handle } from "./handler.ts";
import { HttpError } from "./http.ts";
import { publicError } from "./data.ts";

const mocks = vi.hoisted(() => ({
  auth: vi.fn<typeof fetch>(),
  data: vi.fn<typeof fetch>(),
  limit: vi.fn(),
  create: vi.fn(),
  put: vi.fn(),
  get: vi.fn(),
  remove: vi.fn(),
  transcribe: vi.fn(),
}));

vi.mock("./auth/backend.ts", () => ({
  backend: () => ({ url: "http://127.0.0.1:3001", key: "hpk_v1.local" }),
  backendAuth: (_config: unknown, path: string, options?: RequestInit) => mocks.auth(path, options),
  authAdmin: () => ({ createUser: mocks.create }),
  consumeRateLimit: mocks.limit,
  userData: (_config: unknown, token: string, path: string, options?: RequestInit) =>
    mocks.data(new URL(path, "http://127.0.0.1:3001/rest/"), {
      ...options, headers: { ...options?.headers, authorization: `Bearer ${token}` },
    }),
}));

vi.mock(import("./receipts/services.ts"), async (importOriginal) => ({
  ...await importOriginal(),
  receiptServices: () => ({ put: mocks.put, get: mocks.get, remove: mocks.remove, transcribe: mocks.transcribe }),
}));

const app = createServer(handle);
let origin = "";
const session = "amplifygen3.session_token=mock%2Esession";
const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
const bill = "cde28bcc-576b-4a7b-ac0a-ff47020237b3";
const receipt = `/api/receipts/${bill}/first`;
const payload = (body: unknown) => new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });

beforeAll(async () => {
  await new Promise<void>((resolve) => { app.listen(0, "127.0.0.1", resolve); });
  const address = app.address();
  if (!address || typeof address === "string") throw new Error("Missing test server port");
  origin = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => { app.close(() => resolve()); });
});

beforeEach(() => {
  vi.resetAllMocks();
  mocks.auth.mockImplementation(async (path) =>
    path === "token" ? payload({ token: "user-jwt" }) : payload({ user: { id: "guest" } }));
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("sesión invitada", () => {
  it("usa el cliente verificado por Hosting y no el prefijo que envía el cliente", () => {
    const req = {
      headers: { "x-forwarded-for": "192.0.2.99, 192.0.2.1, 192.0.2.2, 192.0.2.3, 192.0.2.4" },
      socket: { remoteAddress: "127.0.0.1" },
    };
    const hash = (address: string) => createHash("sha256").update(address).digest("hex");
    try {
      vi.stubEnv("AMPLIFY_DEPLOYMENT_ID", "test-deployment");
      expect(rateSubject(req)).toBe(hash("192.0.2.1"));
      expect(rateSubject({ ...req, headers: {} })).toBe(hash("127.0.0.1"));
      vi.stubEnv("AMPLIFY_DEPLOYMENT_ID", "");
      expect(rateSubject(req)).toBe(hash("127.0.0.1"));
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("responde 429 al pasar el límite de sesiones nuevas", async () => {
    mocks.auth.mockResolvedValue(new Response(null, { status: 401 }));
    mocks.limit.mockRejectedValue(new HttpError(429, "Hay demasiados intentos. Espera un minuto e intenta de nuevo."));
    const res = await fetch(`${origin}/api/session/guest`, { method: "POST", headers: { origin } });
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe("60");
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("no crea una identidad desde una visita sin cookie", async () => {
    const res = await fetch(`${origin}/api/session`);
    expect(await res.json()).toEqual({ uid: null });
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("crea una sesión de navegador y reutiliza la identidad si hay una cookie vigente", async () => {
    mocks.create.mockResolvedValue({ data: { user: { id: "guest" } } });
    mocks.auth.mockResolvedValueOnce(new Response("{}", { headers: {
      "set-cookie": `${session}; Max-Age=604800; Path=/`,
    } }));
    const url = `${origin}/api/session/guest`;
    const created = await fetch(url, { method: "POST", headers: { origin } });
    expect(created.status).toBe(201);
    expect(created.headers.get("set-cookie")).toBe(`${session}; Path=/; Max-Age=604800; HttpOnly; SameSite=Lax`);
    expect(await created.json()).toEqual({ uid: "guest" });

    const reused = await fetch(url, { method: "POST", headers: { origin, cookie: session } });
    expect(reused.status).toBe(200);
    expect(reused.headers.has("set-cookie")).toBe(false);
    expect(mocks.limit).toHaveBeenCalledTimes(1);
    expect(mocks.create).toHaveBeenCalledTimes(1);
  });

  it("rechaza un origen externo antes de crear usuarios", async () => {
    const res = await fetch(`${origin}/api/session/guest`, { method: "POST", headers: { origin: "https://example.org" } });
    expect(res.status).toBe(403);
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("la sesión demo lee solo la cookie demo y no la normal", async () => {
    const demoPair = "amplifygen3.session_token=demo-token";
    const demoCookie = `divider_demo_session=${Buffer.from(demoPair, "utf8").toString("base64url")}`;

    const noDemo = await fetch(`${origin}/api/session`, { headers: { cookie: session, "x-divider-demo": "1" } });
    expect(await noDemo.json()).toEqual({ uid: null });

    const noNormal = await fetch(`${origin}/api/session`, { headers: { cookie: demoCookie } });
    expect(await noNormal.json()).toEqual({ uid: null });

    mocks.auth.mockClear();
    mocks.data.mockImplementation(async () => payload([]));
    const unread = await fetch(`${origin}/api/data/items`, { headers: { cookie: demoCookie, "x-divider-demo": "1" } });
    expect(unread.status).toBe(200);
    expect(mocks.auth).toHaveBeenCalledWith("token", expect.objectContaining({
      headers: expect.objectContaining({ cookie: demoPair }),
    }));
  });

  it("crea y reutiliza una cookie demo de sesión sin tocar la normal", async () => {
    mocks.create.mockResolvedValue({ data: { user: { id: "demo-guest" } } });
    mocks.auth
      .mockResolvedValueOnce(new Response("{}", { headers: { "set-cookie": `${session}; Max-Age=604800; Path=/` } }));
    const url = `${origin}/api/session/guest`;
    const created = await fetch(url, { method: "POST", headers: { origin, "X-Divider-Demo": "1" } });
    const encoded = Buffer.from(session, "utf8").toString("base64url");
    expect(created.status).toBe(201);
    expect(created.headers.get("set-cookie")).toBe(
      `divider_demo_session=${encoded}; Path=/; HttpOnly; SameSite=Lax`,
    );
    expect(await created.json()).toEqual({ uid: "demo-guest" });

    mocks.auth.mockResolvedValueOnce(payload({ user: { id: "demo-guest" } }));
    const reused = await fetch(url, {
      method: "POST", headers: { origin, "X-Divider-Demo": "1", cookie: `divider_demo_session=${encoded}` },
    });
    expect(reused.status).toBe(200);
    expect(reused.headers.has("set-cookie")).toBe(false);
    expect(mocks.create).toHaveBeenCalledTimes(1);
  });

  it("informa si la sesión demo ya tiene perfil", async () => {
    const demoPair = "amplifygen3.session_token=demo-token";
    const demoCookie = `divider_demo_session=${Buffer.from(demoPair, "utf8").toString("base64url")}`;

    mocks.data.mockResolvedValueOnce(payload([{ id: "g1" }]));
    const withProfile = await fetch(`${origin}/api/session`, {
      headers: { cookie: demoCookie, "x-divider-demo": "1" },
    });
    expect(await withProfile.json()).toEqual({ uid: "guest", hasDemoProfile: true });
    const [calledUrl] = mocks.data.mock.calls[0] as [URL];
    expect(calledUrl.pathname).toBe("/rest/groups");
    expect(calledUrl.searchParams.get("created_by")).toBe("eq.guest");
    expect(calledUrl.searchParams.get("is_demo")).toBe("eq.true");

    mocks.data.mockResolvedValueOnce(payload([]));
    const withoutProfile = await fetch(`${origin}/api/session`, {
      headers: { cookie: demoCookie, "x-divider-demo": "1" },
    });
    expect(await withoutProfile.json()).toEqual({ uid: "guest", hasDemoProfile: false });
  });
});

describe("API de datos y boletas", () => {
  it("shares one token request between concurrent polling reads, but not between cookies or after a 401", async () => {
    const cookie = "amplifygen3.session_token=cache-test";
    let now = Date.now();
    vi.spyOn(Date, "now").mockImplementation(() => now);
    const token = () => "test." + Buffer.from(JSON.stringify({ exp: Math.floor(now / 1000) + 60 })).toString("base64url") + ".signature";
    mocks.auth.mockImplementation(async () => payload({ token: token() }));
    mocks.data.mockImplementation(async () => payload([]));
    const read = (table = "items", sessionCookie = cookie) =>
      fetch(origin + "/api/data/" + table, { headers: { cookie: sessionCookie } });
    const first = await Promise.all([read(), read("claims"), read("game_scores")]);
    expect(first.map((response) => response.status)).toEqual([200, 200, 200]);
    expect(mocks.auth).toHaveBeenCalledTimes(1);
    expect((await read("items", "amplifygen3.session_token=another-session")).status).toBe(200);
    expect(mocks.auth).toHaveBeenCalledTimes(2);
    now += 30_000;
    expect((await read()).status).toBe(200);
    expect(mocks.auth).toHaveBeenCalledTimes(3);
    mocks.data.mockResolvedValueOnce(new Response(null, { status: 401 }));
    expect((await read()).status).toBe(401);
    expect((await read()).status).toBe(200);
    expect(mocks.auth).toHaveBeenCalledTimes(4);
  });

  it("does not retain an uncacheable token or bypass auth when the cookie is missing", async () => {
    mocks.data.mockImplementation(async () => payload([]));
    const url = origin + "/api/data/items";
    expect((await fetch(url)).status).toBe(401);
    expect(mocks.auth).not.toHaveBeenCalled();
    expect((await fetch(url, { headers: { cookie: session } })).status).toBe(200);
    expect((await fetch(url, { headers: { cookie: session } })).status).toBe(200);
    expect(mocks.auth).toHaveBeenCalledTimes(2);
  });

  it("forwards Retry-After from an upstream 429", async () => {
    mocks.data.mockResolvedValue(new Response('{"code":"THROTTLED"}', {
      status: 429, headers: { "retry-after": "45", "content-type": "application/json" },
    }));
    const res = await fetch(origin + "/api/data/items", { headers: { cookie: session } });
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("45");
    expect(await res.json()).toEqual({ message: "No pudimos completar la solicitud." });
  });

  it("limita los intentos de unión y reenvía solo el token de la sesión", async () => {
    mocks.data.mockResolvedValue(payload(bill));
    const res = await fetch(`${origin}/api/data/rpc/join_bill`, {
      method: "POST", headers: { origin, cookie: session, "content-type": "application/json", authorization: "untrusted" },
      body: JSON.stringify({ bill_code: "CDDE28", member_name: "Invitado" }),
    });
    expect(res.status).toBe(200);
    expect(mocks.limit).toHaveBeenCalledWith(expect.anything(), "join", expect.stringMatching(/^[0-9a-f]{64}$/));
    expect(mocks.data).toHaveBeenCalledWith(expect.any(URL), expect.objectContaining({
      headers: { "content-type": "application/json", authorization: "Bearer user-jwt" },
    }));
  });

  it("abrir una salida cerrada por código pasa por el mismo límite de intentos", async () => {
    mocks.data.mockResolvedValue(payload(bill));
    mocks.limit.mockClear();
    const res = await fetch(`${origin}/api/data/rpc/view_closed_bill`, {
      method: "POST", headers: { origin, cookie: session, "content-type": "application/json" },
      body: JSON.stringify({ bill_code: "CDDE28" }),
    });
    expect(res.status).toBe(200);
    expect(mocks.limit).toHaveBeenCalledWith(expect.anything(), "join", expect.stringMatching(/^[0-9a-f]{64}$/));
  });

  it("aplica límite de frecuencia a las acciones demo, grupos, resumen y al ajuste de unidades", async () => {
    mocks.data.mockImplementation(async () => payload(true));
    for (const [rpcName, expectedAction, body] of [
      ["demo_join_member", "demo", { p_bill_id: bill, p_member_key: "cata" }],
      ["demo_claim_item", "demo", { p_bill_id: bill, p_member_key: "cata", p_item_id: bill }],
      ["demo_mark_paid", "demo", { p_bill_id: bill }],
      ["demo_lobby_ready", "demo", { p_bill_id: bill, p_member_key: "cata", p_ready_for: "start", p_draft: {} }],
      ["demo_submit_score", "demo", { p_round_id: bill, p_member_key: "cata", p_score_ms: 300 }],
      ["demo_flip_coin", "demo", { p_round_id: bill, p_choice: "cara" }],
      ["create_demo_profile", "demo", { p_host_name: "Augusto" }],
      ["set_item_claim", "claim", { p_item_id: bill, p_shares: 1 }],
      ["create_group", "group", { p_name: "Los del lab", p_member_name: "Ana" }],
      ["join_group", "group", { p_code: "ABC123", p_member_name: "Cata" }],
      ["join_group_bill", "group", { p_bill_id: bill }],
      ["create_group_bill", "group", { p_group_id: bill }],
    ] as const) {
      mocks.limit.mockClear();
      const res = await fetch(`${origin}/api/data/rpc/${rpcName}`, {
        method: "POST", headers: { origin, cookie: session, "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      expect(res.status).toBe(200);
      expect(mocks.limit).toHaveBeenCalledWith(expect.anything(), expectedAction, expect.stringMatching(/^[0-9a-f]{64}$/));
    }

    mocks.data.mockImplementation(async (url) => {
      const path = String(url);
      if (path.includes("/rest/bills?")) return payload([{ id: bill, host_id: "guest", status: "closed", merchant: "Café", currency: "CLP" }]);
      if (path.includes("/rest/bill_members?")) return payload([
        { user_id: "guest", name: "Ana", amount_due: 3000 },
        { user_id: "u2", name: "Cata", amount_due: 2000 },
      ]);
      return payload([{ id: "r1", total: 5000, tip_pct: 0, tip_amount: null, paid_by: "guest" }]);
    });
    mocks.limit.mockClear();
    const summaryRes = await fetch(`${origin}/api/bills/${bill}/summary`, {
      method: "POST", headers: { origin, cookie: session, "content-type": "application/json" }, body: "{}",
    });
    expect(summaryRes.status).toBe(200);
    expect(mocks.limit).toHaveBeenCalledWith(expect.anything(), "summary", expect.stringMatching(/^[0-9a-f]{64}$/));
    expect(await summaryRes.json()).toMatchObject({ source: "template", text: expect.stringContaining("$5.000") });

    mocks.limit.mockRejectedValueOnce(new HttpError(429, "Hay demasiados intentos. Espera un minuto e intenta de nuevo."));
    const throttled = await fetch(`${origin}/api/data/rpc/demo_join_member`, {
      method: "POST", headers: { origin, cookie: session, "content-type": "application/json" },
      body: JSON.stringify({ p_bill_id: bill, p_member_key: "cata" }),
    });
    expect(throttled.status).toBe(429);
    expect(throttled.headers.get("retry-after")).toBe("60");
  });

  it("aplica límite de frecuencia a las escrituras de minijuegos", async () => {
    mocks.data.mockImplementation(async () => payload({ id: bill }));
    for (const [rpcName, body] of [
      ["create_game_round", { p_bill_id: bill, p_game: "orden", p_difficulty: "dificil" }],
      ["submit_game_score", { p_round_id: bill, p_score_ms: 450 }],
      ["flip_round_coin", { p_round_id: bill, p_choice: "cara" }],
    ] as const) {
      mocks.limit.mockClear();
      const res = await fetch(`${origin}/api/data/rpc/${rpcName}`, {
        method: "POST", headers: { origin, cookie: session, "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      expect(res.status).toBe(200);
      expect(mocks.limit).toHaveBeenCalledWith(expect.anything(), "game", expect.stringMatching(/^[0-9a-f]{64}$/));
    }

    mocks.limit.mockRejectedValueOnce(new HttpError(429, "Hay demasiados intentos. Espera un minuto e intenta de nuevo."));
    const throttled = await fetch(`${origin}/api/data/rpc/create_game_round`, {
      method: "POST", headers: { origin, cookie: session, "content-type": "application/json" },
      body: JSON.stringify({ p_bill_id: bill, p_game: "reflejos", p_difficulty: "normal" }),
    });
    expect(throttled.status).toBe(429);
    expect(throttled.headers.get("retry-after")).toBe("60");
  });

  it("no permite que un miembro llame a S3 ni a Bedrock por una boleta ajena", async () => {
    mocks.data.mockResolvedValue(payload([{ host_id: "someone-else", status: "open" }]));
    const res = await fetch(`${origin}${receipt}`, {
      method: "PUT", headers: { origin, cookie: session, "content-type": "image/jpeg" }, body: jpg,
    });
    expect(res.status).toBe(403);
    expect(mocks.put).not.toHaveBeenCalled();
    expect(mocks.transcribe).not.toHaveBeenCalled();
  });

  it("conserva el resultado del borrado aunque falle la eliminación de la foto", async () => {
    const photo = `receipts/${bill}/first/bab94eb8-91bf-4a8b-bfe3-dd6b6c6818ab`;
    mocks.data.mockResolvedValue(payload([photo]));
    mocks.remove.mockRejectedValue(new Error("S3 no disponible"));
    const res = await fetch(`${origin}/api/data/rpc/delete_bill`, {
      method: "POST", headers: { origin, cookie: session, "content-type": "application/json" },
      body: JSON.stringify({ p_bill_id: bill }),
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual([photo]);
    expect(mocks.remove).toHaveBeenCalledExactlyOnceWith(photo);
  });

  it("no guarda una imagen vacía", async () => {
    mocks.data.mockResolvedValue(payload([{ host_id: "guest", status: "open" }]));
    const res = await fetch(`${origin}${receipt}`, {
      method: "PUT", headers: { origin, cookie: session, "content-type": "image/jpeg" },
    });
    expect(res.status).toBe(415);
    expect(mocks.put).not.toHaveBeenCalled();
  });

  it("guarda y descarga la foto, y persiste el resultado normalizado como el anfitrión", async () => {
    mocks.data.mockImplementation(async (url) => /rpc\/(replace_receipt|record_receipt_photo)$/.test(String(url))
      ? new Response(null, { status: 204 })
      : payload([{ host_id: "guest", status: "open" }]));
    mocks.get.mockResolvedValue(jpg);
    mocks.transcribe.mockResolvedValue({ items: [{ name: "Pizza", line_total: "12.000" }], total: "12.000" });

    const uploaded = await fetch(`${origin}${receipt}`, {
      method: "PUT", headers: { origin, cookie: session, "content-type": "image/jpeg" }, body: jpg,
    });
    expect(uploaded.status).toBe(201);
    const { photoId } = await uploaded.json() as { photoId: string };
    const key = `receipts/${bill}/first/${photoId}`;
    expect(mocks.put).toHaveBeenCalledWith(key, jpg, "jpeg");
    expect(mocks.data).toHaveBeenCalledWith(expect.objectContaining({ pathname: "/rest/rpc/record_receipt_photo" }),
      expect.objectContaining({ body: JSON.stringify({ p_bill_id: bill, p_key: key }) }));
    const downloaded = await fetch(`${origin}${receipt}/${photoId}`, { headers: { cookie: session } });
    expect(downloaded.headers.get("cache-control")).toBe("no-store");
    expect(Buffer.from(await downloaded.arrayBuffer())).toEqual(jpg);

    const parsed = await fetch(`${origin}${receipt}/${photoId}/parse`, { method: "POST", headers: { origin, cookie: session } });
    expect(parsed.status).toBe(200);
    expect(mocks.transcribe).toHaveBeenCalledWith(jpg, "jpeg");
    const lastBody = (rpc: string) =>
      JSON.parse(String(mocks.data.mock.calls.findLast(([path]) => String(path).endsWith(`rpc/${rpc}`))?.[1]?.body));
    expect(lastBody("replace_receipt")).toMatchObject({ p_bill_id: bill, p_receipt: { total: 12000, parse_ok: true } });
    expect(lastBody("set_receipt_photo")).toEqual({ p_bill_id: bill, p_receipt_id: null, p_photo_path: key });

    const saved = () => mocks.data.mock.calls.filter(([path]) => String(path).includes("replace_receipt")).length;
    const calls = saved();
    const preview = await fetch(`${origin}${receipt}/${photoId}/parse`, {
      method: "POST", headers: { origin, cookie: session, "content-type": "application/json" }, body: JSON.stringify({ preview: true }),
    });
    expect(await preview.json()).toEqual({ reading: {
      merchant: null, total: 12000, tip_pct: 0, tip_amount: null, printed_tip: 0, issues: [],
      items: [{ kind: "item", position: 0, name: "Pizza", qty: 1, unit_price: null, line_total: 12000, needs_review: false, review_reason: null }],
    } });
    mocks.transcribe.mockResolvedValueOnce({
      merchant: "Salida 17",
      items: [{ name: "Hamburguesa", qty: "2", line_total: "53.400" }],
      discounts: [{ name: "Descuento 40%", amount: "-21.360" }],
      subtotal: "53.400",
      tip_amount: "5.340",
      total: "37.380",
    });
    const exactTipPreview = await fetch(`${origin}${receipt}/${photoId}/parse`, {
      method: "POST", headers: { origin, cookie: session, "content-type": "application/json" }, body: JSON.stringify({ preview: true }),
    });
    expect(await exactTipPreview.json()).toEqual({ reading: {
      merchant: "Salida 17", total: 32040, tip_pct: 0, tip_amount: 5340, printed_tip: 5340, issues: [],
      items: [
        { kind: "item", position: 0, name: "Hamburguesa", qty: 2, unit_price: null, line_total: 53400, needs_review: false, review_reason: null },
        { kind: "discount", position: 1000, name: "Descuento 40%", qty: 1, unit_price: null, line_total: -21360, needs_review: false, review_reason: null },
      ],
    } });
    expect(saved()).toBe(calls);
    const linked = () => mocks.data.mock.calls.filter(([path]) => String(path).endsWith("rpc/set_receipt_photo")).length;
    const links = linked();
    const kept = await fetch(`${origin}${receipt}/${photoId}/keep`, { method: "POST", headers: { origin, cookie: session } });
    expect(kept.status).toBe(200);
    expect(linked()).toBe(links + 1);
    mocks.transcribe.mockResolvedValue({ items: [{ name: "", line_total: "" }] });
    const wall = await fetch(`${origin}${receipt}/${photoId}/parse`, { method: "POST", headers: { origin, cookie: session } });
    expect(wall.status).toBe(422);
    mocks.transcribe.mockResolvedValue({ is_receipt: false, items: [{ name: "Hamburguesa", line_total: "12.990" }], total: "12.990" });
    expect((await fetch(`${origin}${receipt}/${photoId}/parse`, { method: "POST", headers: { origin, cookie: session } })).status).toBe(422);
    expect(await wall.json()).toMatchObject({ code: "not_receipt", error: "Esto no parece una boleta." });
    expect(saved()).toBe(calls);
  });

  it("muestra la foto guardada a quien integra la salida, y lee igual si no puede guardarla", async () => {
    const receiptId = "5d0a5b0e-6f0e-4a35-9d0c-1f2f0b7f6a11";
    const key = `receipts/${bill}/first/530fe247-1b61-45b2-b1b3-f9db2c36bf85`;
    const view = `${origin}/api/receipts/${bill}/${receiptId}/photo`;
    mocks.get.mockResolvedValue(jpg);

    const answers = (rows: unknown[], member = true) => async (url: unknown) =>
      payload(String(url).includes("bill_members?") ? (member ? [{ user_id: "guest" }] : []) : rows);
    mocks.data.mockImplementation(answers([{ photo_path: key }]));
    const shown = await fetch(view, { headers: { cookie: session } });
    expect(shown.headers.get("content-type")).toBe("image/jpeg");
    expect(Buffer.from(await shown.arrayBuffer())).toEqual(jpg);
    expect(mocks.get).toHaveBeenCalledWith(key);
    expect(String(mocks.data.mock.lastCall?.[0])).toContain(`receipts?id=eq.${receiptId}&bill_id=eq.${bill}&select=photo_path`);

    mocks.get.mockClear();
    for (const rows of [[], [{ photo_path: null }], [{ photo_path: "receipts/otra-salida/first/foto" }]]) {
      mocks.data.mockImplementation(answers(rows));
      expect((await fetch(view, { headers: { cookie: session } })).status).toBe(404);
    }
    mocks.data.mockImplementation(answers([{ photo_path: key }], false));
    expect((await fetch(view, { headers: { cookie: session } })).status).toBe(403);
    expect((await fetch(view)).status).toBe(401);
    expect(mocks.get).not.toHaveBeenCalled();

    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.transcribe.mockResolvedValue({ items: [{ name: "Pizza", line_total: "12.000" }], total: "12.000" });
    mocks.data.mockImplementation(async (url) => String(url).endsWith("rpc/set_receipt_photo")
      ? new Response(null, { status: 404 })
      : String(url).endsWith("rpc/replace_receipt") ? new Response(null, { status: 204 }) : payload([{ host_id: "guest", status: "open" }]));
    const parsed = await fetch(`${origin}${receipt}/530fe247-1b61-45b2-b1b3-f9db2c36bf85/parse`, { method: "POST", headers: { origin, cookie: session } });
    expect(parsed.status).toBe(200);
    expect(log).toHaveBeenCalled();
  });

  it("registra la causa de un error inesperado sin la clave de Bedrock", async () => {
    vi.stubEnv("AWS_BEARER_TOKEN_BEDROCK", "clave-secreta");
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.data.mockImplementation(async () => payload([{ host_id: "guest", status: "open" }]));
    mocks.get.mockResolvedValue(jpg);
    mocks.transcribe.mockRejectedValue(Object.assign(new Error("Access Denied: token clave-secreta rechazado"), {
      name: "AccessDeniedException", $metadata: { httpStatusCode: 403, requestId: "aws-request-123" },
    }));
    const photoId = "bab94eb8-91bf-4a8b-bfe3-dd6b6c6818ab";

    vi.stubEnv("AMPLIFY_ENVIRONMENT_NAME", "");
    const parsed = await fetch(`${origin}${receipt}/${photoId}/parse`, { method: "POST", headers: { origin, cookie: session } });

    expect(parsed.status).toBe(502);
    expect(await parsed.json()).toEqual({ error: "No pudimos completar la solicitud. Intenta de nuevo." });
    for (const name of ["production", "", "staging"]) {
      vi.stubEnv("AMPLIFY_ENVIRONMENT_NAME", name);
      const hidden = await fetch(`${origin}${receipt}/${photoId}/parse`, { method: "POST", headers: { origin, cookie: session } });
      expect(hidden.status).toBe(502);
      expect(await hidden.json()).toEqual({ error: "No pudimos completar la solicitud. Intenta de nuevo." });
    }
    for (const name of ["preview", "preview-pr-50"]) {
      vi.stubEnv("AMPLIFY_ENVIRONMENT_NAME", name);
      const shown = await fetch(`${origin}${receipt}/${photoId}/parse`, { method: "POST", headers: { origin, cookie: session } });
      const text = await shown.text();
      expect(text).not.toContain("clave-secreta");
      expect(JSON.parse(text).detail).toMatchObject({ name: "AccessDeniedException", message: "Access Denied", httpStatusCode: 403 });
    }
    expect(JSON.stringify(log.mock.calls)).not.toContain("clave-secreta");
    expect(log.mock.calls[0]).toEqual(["api.unhandled", {
      method: "POST", path: "/api/receipts/:billId/:slot/:photoId/parse", name: "AccessDeniedException",
      message: "Access Denied", httpStatusCode: 403, requestId: "aws-request-123",
    }]);
  });
});

describe("diagnóstico de errores de boletas", () => {
  const photo = `${receipt}/530fe247-1b61-45b2-b1b3-f9db2c36bf85`;
  const awsError = (name: string, message: string, httpStatusCode: number) => Object.assign(new Error(message), {
    name,
    $metadata: { httpStatusCode, requestId: "aws-request-123", extendedRequestId: "not-for-logs" },
    stack: "stack-not-for-logs",
  });

  beforeEach(() => {
    mocks.data.mockResolvedValue(payload([{ host_id: "guest", status: "open" }]));
  });

  it("registra una falla inesperada al subir sin exponer la cookie, el cuerpo ni la consulta", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.put.mockRejectedValue(awsError("AccessDenied", "Access Denied; Cookie: secret; image: raw-bytes", 403));
    const res = await fetch(`${origin}${receipt}?token=secret`, {
      method: "PUT", headers: { origin, cookie: session, "content-type": "image/jpeg" }, body: jpg,
    });
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: "No pudimos completar la solicitud. Intenta de nuevo." });
    expect(log.mock.calls).toEqual([["api.unhandled", {
      method: "PUT", path: "/api/receipts/:billId/:slot",
      name: "AccessDenied", message: "Access Denied", httpStatusCode: 403, requestId: "aws-request-123",
    }]]);
  });

  it("registra la falla de S3 al leer para transcribir, sin registrarla dos veces", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.get.mockRejectedValue(awsError("NoSuchBucket", "The specified bucket does not exist", 404));
    const res = await fetch(`${origin}${photo}/parse`, { method: "POST", headers: { origin, cookie: session } });
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: "No pudimos descargar la foto." });
    expect(mocks.transcribe).not.toHaveBeenCalled();
    expect(log.mock.calls).toEqual([["receipt.get", {
      method: "POST", path: "/api/receipts/:billId/:slot/:photoId/parse",
      name: "NoSuchBucket", message: "The specified bucket does not exist", httpStatusCode: 404, requestId: "aws-request-123",
    }]]);
  });

  it("no registra una foto que no existe", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.get.mockRejectedValue(awsError("NoSuchKey", "The specified key does not exist", 404));
    const res = await fetch(`${origin}${photo}`, { headers: { cookie: session } });
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "La foto no existe." });
    expect(log).not.toHaveBeenCalled();
  });

  it("registra el nombre y la solicitud de Bedrock sin copiar un mensaje no reconocido", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.get.mockResolvedValue(jpg);
    mocks.transcribe.mockRejectedValue(awsError("ValidationException", "Unrecognized input: private-data", 400));
    const res = await fetch(`${origin}${photo}/parse`, { method: "POST", headers: { origin, cookie: session } });
    expect(res.status).toBe(502);
    expect(log.mock.calls).toEqual([["api.unhandled", {
      method: "POST", path: "/api/receipts/:billId/:slot/:photoId/parse",
      name: "ValidationException", message: "Unrecognized error message omitted", httpStatusCode: 400, requestId: "aws-request-123",
    }]]);
  });
});

describe("errores de la Data API", () => {
  it("no reenvía tablas, columnas, funciones ni permisos", async () => {
    mocks.data.mockResolvedValue(new Response(JSON.stringify({
      code: "42501", message: "permission denied for table claims", hint: "Grant the required privileges", details: null,
    }), { status: 403, headers: { "content-type": "application/json" } }));
    const res = await fetch(`${origin}/api/data/bills?select=nope`, { headers: { cookie: "amplifygen3.session_token=errores" } });
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ message: "No pudimos completar la solicitud." });
  });

  it("conserva solo los textos propios y los códigos que la app traduce", () => {
    expect(publicError(400, JSON.stringify({ code: "P0001", message: "bill not found", hint: "x" })))
      .toEqual({ code: "P0001", message: "bill not found" });
    expect(publicError(409, JSON.stringify({ code: "PT409", message: "receipt claims require confirmation", details: '["a"]', hint: null })))
      .toEqual({ code: "PT409", message: "receipt claims require confirmation", details: '["a"]' });
    expect(publicError(400, JSON.stringify({ code: "22003", message: "integer out of range for column total" })))
      .toEqual({ code: "22003", message: "out of range" });
    expect(publicError(400, JSON.stringify({ code: "23514", message: 'violates check constraint "items_amount_limit"' })))
      .toEqual({ code: "23514", message: "amount_limit" });
    expect(publicError(401, JSON.stringify({ code: "PGRST301", message: "JWT expired" }))).toEqual({ message: "not authenticated" });
    expect(publicError(404, JSON.stringify({ code: "PGRST202", message: "Could not find the function public.create_bill(wrong)" })))
      .toEqual({ message: "No pudimos completar la solicitud." });
    expect(publicError(502, "<html>")).toEqual({ message: "No pudimos completar la solicitud." });
  });
});
