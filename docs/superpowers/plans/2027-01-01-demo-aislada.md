# Demo aislada bajo /demo Implementation Plan

> Nota: este plan se conserva como registro histórico. Las rutas con `#/` descritas aquí se migraron después a rutas limpias (`/demo/salidas`, `/salidas`, etc.).

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Servir toda la demo bajo `/demo#/...` con una sesión de invitado separada, sin cambiar el contenido actual de la demo ni contaminar la sesión normal.

**Architecture:** El pathname `/demo` marca el modo demo y las rutas del hash siguen iguales. El cliente manda `X-Divider-Demo: 1` en toda llamada de API hecha bajo `/demo`; el servidor lee y escribe una cookie de sesión `divider_demo_session` solo para esas llamadas y nunca toca `amplifygen3.session_token`. `/demo` crea o reutiliza un invitado demo desechable y su perfil de prueba con el contenido actual.

**Tech Stack:** React 19, Vite 8, TypeScript 7, Node HTTP server, Amplify Gen 3 local/auth, Vitest 5, Playwright 1.66.

**Spec:** `docs/superpowers/specs/2027-01-01-demo-aislada-design.md`

## Global Constraints

- Código nuevo en `src/features/<dominio>/`; de otro feature se importa solo `@/features/<dominio>`.
- La API del mismo origen se llama solo desde `features/<dominio>/api/`; `src/infrastructure/http.ts` solo lo importan `api/` y tests.
- Cálculos en `domain/`, sin React ni red, con pruebas. `src/components/` recibe todo por props.
- Exportar con nombre, sin `export default`; `type`, no `interface`; sin `any` ni `!`.
- Máximo 300 líneas por archivo sin contar comentarios ni líneas en blanco.
- Textos en español de Chile con tuteo y mayúscula solo inicial, sin emojis ni exclamaciones.
- Pantalla que carga datos muestra error con «Reintentar» si falla.
- Dependencias con versión exacta; no agregar dependencias nuevas.
- No cambiar el contenido ni los textos de la demo actual; las «boletas de prueba» de `Upload` y `boletas/api/demo.ts` quedan intactas.
- Correr `npm run check` antes de subir; si se toca un flujo, `npm run test:e2e` (necesita el stack local de Amplify).
- Cookie demo: `divider_demo_session`, HttpOnly, SameSite=Lax, Path=/, sin `Max-Age`; cabecera demo: `X-Divider-Demo: 1`.

## Review Focus

1. Un navegador con sesión normal existente entra a `/demo` y luego vuelve a `/#/salidas`: la sesión normal no se pierde ni aparecen datos demo (test de handler + e2e de aislamiento en Task 2 y 5).
2. Petición con `X-Divider-Demo: 1` sin cookie demo, o normal con solo cookie demo: no debe caer en la sesión de la otra ni devolver datos (test de handler en Task 2).
3. `/demo` sin hash, `/demo#/` y `/demo#/b/:id/resumen` resuelven dentro de demo; `/demo#/salidas` recargado conserva el perfil demo (test de rutas en Task 1 y e2e en Task 5).
4. La cabecera demo viaja en todas las llamadas de demo, incluidas las fotos, y nunca en las llamadas normales (test de `http.ts` en Task 3).
5. Una salida nueva creada dentro de `/demo` se marca `is_demo=true` y no aparece en `/#/salidas` normal (e2e en Task 5).

---

### Task 1: Helpers de ruta demo y resolución de rutas

**Files:**
- Create: `src/shared/demo.ts`
- Create: `src/shared/demo.test.ts`
- Modify: `src/shared/navigation.ts`
- Modify: `src/app/routes.ts`
- Modify: `src/app/routes.test.ts`

**Interfaces:**
- Produce `DEMO_PATH = "/demo"`, `DEMO_HEADER = "x-divider-demo"`, `isDemoPath(pathname: string): boolean`, `isDemoLocation(): boolean`, `goDemo(): void`.
- `parseHash(hash, pathname)` devuelve `{ name: "salidas" }` cuando `pathname` es de demo y el hash no apunta a otra ruta.

- [ ] **Step 1: Write the failing tests**

`src/shared/demo.test.ts`:

```ts
import { afterEach, expect, it, vi } from "vitest";
import { DEMO_HEADER, DEMO_PATH, isDemoLocation, isDemoPath } from "./demo";

afterEach(() => vi.unstubAllGlobals());

it("reconoce solo /demo y sus subrutas", () => {
  expect(DEMO_PATH).toBe("/demo");
  expect(DEMO_HEADER).toBe("x-divider-demo");
  expect(isDemoPath("/demo")).toBe(true);
  expect(isDemoPath("/demo/salidas")).toBe(true);
  expect(isDemoPath("/democracia")).toBe(false);
  expect(isDemoPath("/")).toBe(false);
});

it("lee el modo demo desde location solo si existe", () => {
  expect(isDemoLocation()).toBe(false);
  vi.stubGlobal("location", { pathname: "/demo" });
  expect(isDemoLocation()).toBe(true);
});
```

Agregar a `src/app/routes.test.ts` dentro del primer `it`:

```ts
expect(parseHash("", "/demo")).toEqual({ name: "salidas" });
expect(parseHash("#/", "/demo")).toEqual({ name: "salidas" });
expect(parseHash("#/b/bill-1/resumen", "/demo")).toEqual({ name: "summary", billId: "bill-1", arg: undefined });
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/shared/demo.test.ts src/app/routes.test.ts --pool=threads`
Expected: FAIL por `src/shared/demo.ts` inexistente y por `parseHash("", "/demo")` devolviendo `landing`.

- [ ] **Step 3: Implement helpers and route fallback**

En `src/shared/demo.ts`:

```ts
export const DEMO_PATH = "/demo";
export const DEMO_HEADER = "x-divider-demo";
export const isDemoPath = (pathname: string) => pathname === DEMO_PATH || pathname.startsWith(`${DEMO_PATH}/`);
export const isDemoLocation = () => typeof location !== "undefined" && isDemoPath(location.pathname);
```

En `src/shared/navigation.ts` agregar `goDemo` que navega con documento completo a `${DEMO_PATH}#/salidas` (`location.href = ...`).

En `src/app/routes.ts`, antes del `return { name: "landing" }`, retornar `{ name: "salidas" }` cuando `isDemoPath(pathname) && !a`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/shared/demo.test.ts src/app/routes.test.ts --pool=threads`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/shared/demo.ts src/shared/demo.test.ts src/shared/navigation.ts src/app/routes.ts src/app/routes.test.ts
git commit -m "Agrega helpers y rutas base para la demo aislada"
```

---

### Task 2: Sesión demo separada en el servidor

**Files:**
- Modify: `server/auth/session.ts`
- Modify: `server/auth/session.test.ts`
- Modify: `server/handler.test.ts`

**Interfaces:**
- Produce `demoBrowserCookie(lines: string[], secure: boolean): string | null` (cookie `divider_demo_session` con el par `amplifygen3.session_token=...` codificado en base64url y sin `Max-Age`).
- `startGuest`, `getSession` y `getUserToken` usan la cookie demo solo si `req.headers["x-divider-demo"] === "1"`; si no, usan la cookie normal como hoy.

- [ ] **Step 1: Write the failing tests**

En `server/auth/session.test.ts` importar `demoBrowserCookie` y agregar:

```ts
it("crea una cookie demo de sesión, sin Max-Age y con el par codificado", () => {
  const encoded = Buffer.from(token, "utf8").toString("base64url");
  expect(demoBrowserCookie([`${token}; Max-Age=34560000; Path=/`], false)).toBe(
    `divider_demo_session=${encoded}; Path=/; HttpOnly; SameSite=Lax`,
  );
  expect(demoBrowserCookie([`${token}; Max-Age=60; Path=/`], true)).toBe(
    `divider_demo_session=${encoded}; Path=/; HttpOnly; SameSite=Lax; Secure`,
  );
  expect(demoBrowserCookie(["__Host-amplifygen3.session_token=abc123; Max-Age=60"], false)).toBeNull();
});
```

En `server/handler.test.ts`, dentro de `describe("sesión invitada")`, agregar:

```ts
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
    .mockResolvedValueOnce(new Response(null, { status: 401 }))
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run server/auth/session.test.ts server/handler.test.ts --pool=threads`
Expected: FAIL por `demoBrowserCookie` inexistente y porque hoy la sesión demo usa la cookie normal.

- [ ] **Step 3: Implement demo session handling**

En `server/auth/session.ts`:

- Importar `DEMO_HEADER` desde `../../src/shared/demo.ts`.
- `isDemoRequest(req)` verdadero solo con `req.headers[DEMO_HEADER] === "1"`.
- `sessionCookie(req)` (recibe el request, no solo el string) devuelve el par normal o, si es demo, decodifica `divider_demo_session` con `Buffer.from(value, "base64url")` y valida con `cookiePattern`.
- Extraer un `sessionCookieFromSetCookie(lines, secure)` interno que devuelva `{ pair, maxAge }`; mantener `browserCookie` idéntico en salida y agregar `demoBrowserCookie` que codifica `pair` en base64url y arma `${DEMO_COOKIE}=...; Path=/; HttpOnly; SameSite=Lax` (más `; Secure` si corresponde).
- En `startGuest`, si es demo y ya hay sesión demo válida se reutiliza; si no, se crea invitado y se responde con `demoBrowserCookie(...)`. En normal se mantiene `browserCookie(...)`.
- `invalidateUserToken`, `getSession` y `getUserToken` pasan a usar `sessionCookie(req)`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run server/auth/session.test.ts server/handler.test.ts --pool=threads`
Expected: PASS. Los tests existentes de `browserCookie` y sesión normal siguen verdes.

- [ ] **Step 5: Commit**

```bash
git add server/auth/session.ts server/auth/session.test.ts server/handler.test.ts
git commit -m "Aísla la sesión demo con su propia cookie"
```

---

### Task 3: Cabecera demo en las llamadas del cliente

**Files:**
- Modify: `src/infrastructure/http.ts`
- Modify: `src/infrastructure/http.test.ts`

**Interfaces:**
- `request` agrega `X-Divider-Demo: 1` cuando `isDemoLocation()` es verdadero; conserva `credentials: "same-origin"` y cualquier header del `init`.

- [ ] **Step 1: Write the failing test**

Agregar a `src/infrastructure/http.test.ts` (importar también `api`):

```ts
it("agrega la cabecera demo solo cuando el pathname es /demo", async () => {
  vi.stubGlobal("location", { pathname: "/demo" });
  const fetcher = vi.fn().mockResolvedValue(Response.json({ uid: "demo" }));
  vi.stubGlobal("fetch", fetcher);

  await api("session");
  expect(fetcher).toHaveBeenCalledWith("/api/session", expect.objectContaining({
    credentials: "same-origin", headers: { "X-Divider-Demo": "1" },
  }));

  await photo("receipts/bill/first/photo");
  expect(fetcher).toHaveBeenLastCalledWith("/api/receipts/bill/first/photo", expect.objectContaining({
    credentials: "same-origin", headers: { "X-Divider-Demo": "1" },
  }));
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/infrastructure/http.test.ts --pool=threads`
Expected: FAIL porque no se envía la cabecera demo.

- [ ] **Step 3: Implement conditional header**

En `src/infrastructure/http.ts`, dentro de `request`, mezclar headers: si `isDemoLocation()`, setear `X-Divider-Demo: 1`; si hay headers, pasar el objeto combinado; si no hay, dejar las opciones exactamente como hoy para no romper tests existentes.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/infrastructure/http.test.ts --pool=threads`
Expected: PASS, incluidos los tests previos sin cabecera.

- [ ] **Step 5: Commit**

```bash
git add src/infrastructure/http.ts src/infrastructure/http.test.ts
git commit -m "Marca las llamadas de demo con su cabecera de sesión"
```

---

### Task 4: Pantalla de entrada de demo y compuerta en App

**Files:**
- Create: `src/features/salidas/screens/DemoEntry.tsx`
- Create: `src/features/salidas/screens/DemoEntry.test.tsx`
- Modify: `src/app/App.tsx`

**Interfaces:**
- `DemoEntry({ onSession }: { onSession: (uid: string) => void })`: formulario de nombre con los mismos textos actuales (`askTitle`, `askSubtitle`, `yourName`, `namePlaceholder`, `nameRequired`, `continueBtn`). Al enviar: `ensureSession()`, `createDemoProfile(name)`, `onSession(uid)`, `go("/salidas")`; errores visibles con `role="alert"`.
- `App`: normaliza `/demo` o `/demo/` a `/demo#/salidas` al arrancar; si `isDemoLocation()` y `uid === null` y la ruta requiere sesión, renderiza `DemoEntry`.

- [ ] **Step 1: Write the failing test**

`src/features/salidas/screens/DemoEntry.test.tsx`:

```tsx
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { DemoEntry } from "./DemoEntry";

it("pide el nombre para entrar a la demo", () => {
  const html = renderToStaticMarkup(createElement(DemoEntry, { onSession: () => {} }));
  expect(html).toContain("¿Cómo te llamas?");
  expect(html).toContain("Tu nombre");
  expect(html).toContain("Continuar");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/features/salidas/screens/DemoEntry.test.tsx --pool=threads`
Expected: FAIL porque el archivo no existe.

- [ ] **Step 3: Implement DemoEntry and App gate**

Crear `DemoEntry.tsx` reutilizando `Brand`, `LanguageToggle`, `useLocale`, `SALIDAS_COPY`, `storedName`, `ensureSession` y `createDemoProfile`; usar `busyRef` sincrónico para evitar doble envío y `errorMessage` para mostrar el error. Tras éxito: `onSession(uid)` y `go("/salidas")`.

En `src/app/App.tsx`:

- Importar `isDemoPath`/`isDemoLocation` de `@/shared/demo`.
- En el bloque de arranque (`typeof window !== "undefined"`), antes de `parseHash()`, si el pathname es de demo y `!location.hash || location.hash === "#/"`, hacer `history.replaceState(null, "", "/demo#/salidas")`.
- Agregar `DemoEntry` a `otherScreens` (carga diferida).
- Después de `if (uid === undefined) return fallback;`, agregar antes del return principal:

```tsx
if (isDemoLocation() && uid === null && requiresSessionToRender(route)) {
  return <Suspense fallback={fallback}><DemoEntry onSession={onSession} /></Suspense>;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/features/salidas/screens/DemoEntry.test.tsx src/app/routes.test.ts --pool=threads`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/salidas/screens/DemoEntry.tsx src/features/salidas/screens/DemoEntry.test.tsx src/app/App.tsx
git commit -m "Agrega la entrada de demo en /demo con sesión propia"
```

---

### Task 5: Botones Demo, ocultar en demo y pruebas E2E

**Files:**
- Modify: `src/features/inicio/screens/Home.tsx`
- Modify: `src/features/salidas/screens/Salidas.tsx`
- Modify: `src/features/salidas/components/NewBillSheet.tsx`
- Modify: `src/features/salidas/hooks/useNewBill.ts`
- Modify: `e2e/demo-and-units.spec.ts`
- Modify: `e2e/language-toggle.spec.ts`
- Create: `e2e/demo-isolation.spec.ts`

**Interfaces:**
- El botón «Demo» del landing y de `/#/salidas` llama a `goDemo()`; dentro de demo no se renderiza.
- `useNewBill().create(name: string)` ya no maneja demo: crea `createBill(name, isDemoLocation())`; `NewBillSheet` deja de recibir `demo`.
- «Boleta de prueba» de `Upload` no se modifica.

- [ ] **Step 1: Update and add the E2E tests (must fail before implementation)**

En `e2e/demo-and-units.spec.ts`:

- En el primer test, reemplazar la entrada por:

```ts
await page.getByRole("button", { name: "Demo", exact: true }).click();
await expect(page).toHaveURL(/\/demo#\/salidas$/);
await page.getByLabel("Tu nombre").fill("Augusto");
await page.getByRole("button", { name: "Continuar" }).click();
await expect(page.getByRole("heading", { name: "Mis salidas" })).toBeVisible();
await expect(page.getByRole("button", { name: "Demo", exact: true })).toHaveCount(0);
```

- Reemplazar el cierre (líneas 124-130) por:

```ts
// En Mis salidas la salida queda marcada como «Demo»; la app normal no muestra nada de la demo.
await page.getByRole("link", { name: "Mis salidas" }).click();
await expect(page.getByRole("heading", { name: "Mis salidas" })).toBeVisible();
await expect(page.getByRole("region", { name: "Anteriores" })).toContainText("Demo");
await page.goto("/");
await page.getByRole("link", { name: "Mis salidas", exact: true }).click();
await expect(page.getByRole("heading", { name: "Mis salidas" })).toBeVisible();
await expect(page.getByText("Café La Esquina")).toHaveCount(0);
await expect(page.getByText("Todavía no tienes salidas.")).toBeVisible();
```

- En el segundo test (juegos), después de tocar Demo, agregar `await expect(page).toHaveURL(/\/demo#\/salidas$/)`; el resto de los labels sigue igual.

En `e2e/language-toggle.spec.ts`, después de tocar Demo, agregar `await expect(page).toHaveURL(/\/demo#\/salidas$/)` y comprobar que `getByRole("button", { name: "Demo", exact: true })` tiene conteo 0 tras «My outings».

Crear `e2e/demo-isolation.spec.ts`:

```ts
import { expect, test } from "@playwright/test";

test("la demo vive aislada en /demo y no contamina la sesión normal", async ({ page, browser, baseURL }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  // Salida real en la sesión normal.
  await page.getByRole("button", { name: "Nueva salida" }).first().click();
  await page.getByLabel("Tu nombre").fill("Ana");
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("link", { name: "Anotar a mano" }).click();
  await page.getByLabel("Nombre de la salida").fill("Asado real");
  await page.getByLabel("Detalle").fill("Carbón");
  await page.getByLabel("Monto", { exact: true }).fill("10000");
  await page.getByRole("button", { name: "Listo", exact: true }).click();
  await page.getByLabel("Total impreso en la boleta").fill("10000");
  await page.getByRole("button", { name: "Todo bien, crear la salida" }).click();
  await page.goto("/#/salidas");
  await expect(page.getByRole("region", { name: "En curso" })).toContainText("Asado real");

  // Botón Demo de Mis salidas normal → /demo#/salidas.
  await page.getByRole("button", { name: "Demo", exact: true }).click();
  await expect(page).toHaveURL(/\/demo#\/salidas$/);
  await page.getByLabel("Tu nombre").fill("Juez");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByRole("heading", { name: "Mis salidas" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Grupos" })).toContainText("Crew");
  await expect(page.getByRole("region", { name: "En curso" })).toContainText("Café La Esquina");
  await expect(page.getByText("Asado real")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Demo", exact: true })).toHaveCount(0);

  // Una salida nueva dentro de demo se marca Demo y sigue aislada.
  const created = page.waitForResponse("**/api/data/rpc/create_bill");
  await page.getByRole("button", { name: "Nueva salida" }).click();
  expect((await (await created).json()).is_demo).toBe(true);
  await expect(page).toHaveURL(/\/demo#\/b\/[^/]+\/boleta$/);
  await page.goto("/demo#/salidas");
  await expect(page.getByRole("region", { name: "En curso" })).toContainText("Café La Esquina");

  // Recargar mantiene la demo.
  await page.reload();
  await expect(page.getByRole("region", { name: "Grupos" })).toContainText("Crew");
  await expect(page).toHaveURL(/\/demo#\/salidas$/);

  // La app normal conserva solo la salida real y el botón Demo.
  await page.goto("/#/salidas");
  await expect(page.getByRole("region", { name: "En curso" })).toContainText("Asado real");
  await expect(page.getByText("Café La Esquina")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Grupos" })).not.toContainText("Crew");
  await expect(page.getByRole("button", { name: "Demo", exact: true })).toBeVisible();

  // Otra ventana de navegador crea su propio perfil demo.
  const other = await browser.newContext();
  try {
    const fresh = await other.newPage();
    await fresh.goto(`${baseURL}/demo#/salidas`);
    await fresh.getByLabel("Tu nombre").fill("Otra Jueza");
    await fresh.getByRole("button", { name: "Continuar" }).click();
    await expect(fresh.getByRole("region", { name: "Grupos" })).toContainText("Crew");
  } finally {
    await other.close();
  }
});

test("entrar a /demo normaliza la ruta y el botón Demo del landing también entra", async ({ page }) => {
  await page.goto("/demo");
  await expect(page).toHaveURL(/\/demo#\/salidas$/);
  await expect(page.getByLabel("Tu nombre")).toBeVisible();

  await page.goto("/");
  await page.getByRole("button", { name: "Demo", exact: true }).click();
  await expect(page).toHaveURL(/\/demo#\/salidas$/);
  await expect(page.getByLabel("Tu nombre")).toBeVisible();
});
```

- [ ] **Step 2: Run E2E to verify they fail (con stack local activo)**

Run: `npx playwright test e2e/demo-isolation.spec.ts e2e/demo-and-units.spec.ts e2e/language-toggle.spec.ts`
Expected: FAIL en las expectativas de URL `/demo#/salidas` y del botón Demo oculto.

- [ ] **Step 3: Implement entry changes**

`src/features/inicio/screens/Home.tsx`:

- El botón Demo se renderiza solo si `!isDemoLocation()` y su `onClick` llama a `goDemo()`.
- Quitar la propiedad `demo` del estado `ask` y de `NewBillSheet`; el botón «Nueva salida» sigue abriendo el sheet normal.

`src/features/salidas/screens/Salidas.tsx`:

- El botón Demo del header se renderiza solo si `!isDemoLocation()` y llama a `goDemo()`.
- Quitar `demo` del estado `ask`, de `nueva(trigger)` y de `NewBillSheet`.

`src/features/salidas/components/NewBillSheet.tsx`:

- Eliminar la prop `demo` y los condicionales `!demo`; el sheet siempre muestra las pestañas de salida nueva / unirse.
- `submit()` llama `create(n)`.

`src/features/salidas/hooks/useNewBill.ts`:

- Quitar `createDemoProfile` y el parámetro `demo`.
- `create(name: string)` usa `await ensureSession()`, luego `const id = await createBill(name, isDemoLocation());` y navega a `/b/${id}/boleta`; el error sigue en `setError(errorMessage(e))`.

- [ ] **Step 4: Run unit and build checks**

Run: `npm run check`
Expected: lint, typecheck, capas y 347+ tests en verde.

- [ ] **Step 5: Run E2E to verify they pass (con stack local activo)**

Run: `npx playwright test e2e/demo-isolation.spec.ts e2e/demo-and-units.spec.ts e2e/language-toggle.spec.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/features/inicio/screens/Home.tsx src/features/salidas/screens/Salidas.tsx src/features/salidas/components/NewBillSheet.tsx src/features/salidas/hooks/useNewBill.ts e2e/demo-and-units.spec.ts e2e/language-toggle.spec.ts e2e/demo-isolation.spec.ts
git commit -m "Abre la demo en /demo y la aísla de Mis salidas normales"
```
