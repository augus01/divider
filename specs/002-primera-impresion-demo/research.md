# Research: Mejoras de primera impresión y demo de Divider

**Fecha**: 2026-12-30  
**Feature**: `002-primera-impresion-demo`

## 1. Landing primero sin spinner y acceso en un toque a «Mis salidas»

- **Decision**: Importar `Home` de forma síncrona en `src/app/App.tsx` y mapear la ruta raíz (`/` y `#/`) a `{ name: "landing" }`, manteniendo `#/como-funciona` como alias a la misma vista y moviendo la ruta dedicada de salidas a `#/salidas`. `AppContent` renderiza `Home` en el primer cuadro sin esperar `checkSession()` (evitando cualquier `LogoLoader`). En la barra superior de `Home` (visible tanto en móvil como en escritorio) se muestra un acceso directo «Mis salidas» a `#/salidas` (actualizado con un indicador discreto si el chequeo en segundo plano detecta salidas existentes), y `TableShell` apunta su enlace «Mis salidas» directamente a `#/salidas`.
- **Rationale**:
  - `Home` pesa menos de 10 KB minificado; importarlo en el paquete inicial elimina completamente el fallback `<Suspense>` (`Cargando pantalla…`) y el bloqueo `uid === undefined` al entrar a `/`.
  - Quien no tiene salidas ve la presentación al instante con 0 spinners y sin disparar `/api/session/guest`.
  - Quien tiene salidas llega a «Mis salidas» en 1 toque desde `/` (sin desplazarse) y en 1 toque desde cualquier salida.
  - `#/como-funciona` y `#/salidas` siguen funcionando sin romper enlaces guardados.
- **Alternatives considered**:
  - *Redirección automática desde `/` a `#/salidas` tras `checkSession()` + `fetchOutings()`*: provocaría un salto de pantalla tras cargar red en usuarios que vuelven o exigiría un spinner inicial en `/`, violando la condición «sin spinner» o degradando la estabilidad visual.

## 2. Demo viva con amigos simulados (Cata, Benja y Sofi), etiqueta «Demo» y purga en 24 horas

- **Decision**:
  - Agregar `is_demo boolean not null default false` (inmutable vía trigger `guard_bill_status`) en `public.bills` y `is_simulated boolean not null default false` en `public.bill_members`.
  - Reemplazar las llaves foráneas directas de `bill_members.user_id` y `claims.user_id` hacia `auth."user"(id)` por:
    1. Llave foránea compuesta `(bill_id, user_id) -> public.bill_members(bill_id, user_id) on delete cascade` en `public.claims`.
    2. Restricciones `CHECK` en `public.bill_members` (`not is_simulated or user_id in ('demo:cata', 'demo:benja', 'demo:sofi')`, `is_simulated or user_id not like 'demo:%'`, `not (is_simulated and is_host)`).
    3. Trigger `BEFORE INSERT OR UPDATE` (`security definer`) `bill_members_guard_simulated` en `public.bill_members` que valida: si `is_simulated` entonces la salida padre DEBE tener `is_demo = true`; si no es simulado entonces `user_id` DEBE existir en `auth."user"`.
  - Exponer tres RPC `security definer` exclusivas para anfitrión de salidas `is_demo = true`: `demo_join_member`, `demo_claim_item` y `demo_mark_paid`, registradas en `server/data.ts` con límite de frecuencia (`consumeRateLimit(config, "demo", ...)` en `private.guest_rate_limits`).
  - Orquestar el avance en vivo desde un hook en `src/features/salida/hooks/useDemoPlay.ts` (y función pura de planificación en `src/features/salida/domain/demoPlan.ts`):
    - En `Invitar` (`/qr`) y `Salida`: suma a Cata, Benja y Sofi secuencialmente (~900 ms entre cada uno).
    - En `Salida` (abierta, por ítem): cada simulado reclama en vivo ítems/unidades planificados dejando al menos una unidad/ítem libre para el usuario (p. ej. en «Café La Esquina», Cata toma 1 de 2 Cappuccino, Benja toma el Jugo natural y Sofi toma 1 de 2 Medialuna, dejando 1 Cappuccino y 1 Medialuna libres para el usuario).
    - Al cerrar la salida (`status === "closed"`): llama una sola vez de forma idempotente a `demo_mark_paid`, marcando «Ya pagué» para un deudor simulado y recargando los pagos para mostrar «Pagado» en vivo.
  - Agregar `DEMO_BILL_HOURS = 24` en `src/shared/retention.ts`, actualizar `private.retention('demo_bill')` a `interval '24 hours'` y purgar en `private.purge_expired()` toda salida con `is_demo = true and created_at + private.retention('demo_bill') <= now()` (abierta o cerrada, junto con cualquier foto pendiente).
- **Rationale**:
  - No toca el esquema `auth` administrado por Amplify/BetterAuth.
  - Garantiza a nivel de base de datos (restricciones + trigger + RPCs `security definer` + RLS) que los simulados nunca puedan entrar en salidas reales ni ser manipulados por terceros.
  - Como los simulados son filas reales de `bill_members`, `claims` y `transfer_payments`, todo el cálculo de `computeSplit`, `settleUp`, `expected_transfers`, `close_bill` y `Settlement` funciona exactamente igual que en una salida real y la boleta siempre cuadra al peso.
  - `lobby.ts` solo exige «listo» a personas activas en `lobby_presence`, por lo que los simulados no bloquean los minijuegos.
- **Alternatives considered**:
  - *Simular amigos solo en estado local del navegador*: rompería al recargar la página, no ejercitaría `close_bill`, `transfer_payments` ni `expected_transfers`, y divergiría de la lógica real de la app.
  - *Insertar filas falsas en `auth."user"`*: acopla migraciones a tablas internas de autenticación administradas por Amplify Auth y arriesga fallos de permisos o lint de esquema.

## 3. Capturas de la landing (pantallas 03 y 04 en blanco)

- **Decision**: Eliminar `loading="lazy"` de las imágenes de la sección «Así se ve» en `src/features/inicio/screens/Home.tsx` (cargando las 4 capturas de forma inmediata con `loading="eager"` / por defecto y `object-fit: cover` en `.screen img`), manteniendo las 4 imágenes PNG válidas de `public/pantallas/` (`salidas.png`, `foto.png`, `verificar.png`, `qr.png`, ~415 KB en total). Agregar una prueba Playwright dedicada (`e2e/landing-images.spec.ts`) que recorre `/` y `#/como-funciona` en móvil y escritorio, verifica HTTP 200 con `content-type: image/png`, `img.complete === true`, `naturalWidth > 0`, dimensiones visibles y contenido no en blanco en cada una de las 4 capturas.
- **Rationale**: En la grilla de 2 columnas en móvil, las pantallas `01` y `02` ocupan la primera fila mientras `03` (`verificar.png`) y `04` (`qr.png`) quedan en la segunda fila fuera del margen inicial de carga diferida; con `loading="lazy"`, en recorridos rápidos, capturas de página completa o carga móvil sin esperar intersección, los marcos `03` y `04` quedaban vacíos sobre el fondo blanco (`var(--canvas)`). Quitar `loading="lazy"` elimina la causa raíz y el e2e garantiza que ninguna regresión pase inadvertida.
- **Alternatives considered**:
  - *Mantener `loading="lazy"` con `IntersectionObserver` propio*: complejidad innecesaria para 4 PNGs livianos que forman parte central de la presentación.

## 4. Ítems con cantidad (`qty > 1`) asignables por unidad

- **Decision**:
  - **Dominio (`src/features/cuenta/domain/split.ts`)**: para cada ítem de una boleta `items`, definir el denominador efectivo como `denom = Math.max(item.qty, totalShares)` donde `totalShares = sum(c.shares)`. Si `totalShares < item.qty`, las unidades faltantes (`item.qty - totalShares`) acumulan su fracción `(item.qty - totalShares) / item.qty` en el cubo sin asignar (`sub[uids.length]`), `remainingByItem[item.id] = item.qty - totalShares`, y `ownedCount` solo suma el ítem cuando `totalShares >= item.qty` (`done` exige `remaining === 0` en todos los ítems). En `itemShares`, prorratear sobre `denom` (incluyendo un peso virtual sin dueño cuando `totalShares < item.qty`) para que el monto visible por persona en el ítem coincida siempre con `split.owed`.
  - **Base de datos (`migrations/20261230120400_demo_and_item_units.sql`)**:
    - Crear RPC `public.set_item_claim(p_item_id uuid, p_shares integer)` (`security definer`, con rate limit `'claim'` de 120/min en `server/data.ts`): bloquea la salida `for share` y el ítem `for update`, exige membresía y salida abierta en modo `items`, valida `p_shares between 0 and item.qty`; si `p_shares = 0` borra el reclamo; si `p_shares > 1` exige `other_shares + p_shares <= item.qty`; inserta o actualiza `claims.shares`.
    - Actualizar `public.close_bill` para que `has_unclaimed` considere también `coalesce(sum(c.shares) filter (where m.user_id is not null), 0) < i.qty`.
    - Actualizar `public.split_item` para que, al dividir en partes iguales un ítem con `qty > 1` entre `n` usuarios, asigne `shares = case when n >= qty then 1 when qty % n = 0 then qty / n else qty end`, garantizando que `sum(shares) >= qty` y la división quede 100% cubierta sin unidades sobrantes.
  - **UI (`ItemList.tsx`, `useSalida.ts`, `ReceiptCards.tsx`)**:
    - En ítems con `qty === 1`: se conserva exactamente el flujo actual (`Es mío` / `Sumarme` / `Quitar`, usando `POST/DELETE /api/data/claims` para compatibilidad total con las pruebas existentes).
    - En ítems con `qty > 1`: se muestra el estado de unidades (p. ej. `$5.000 · Faltan 2 de 2` / `Falta 1 de 2` / `2 de 2`), botón `Tomar 1` cuando el usuario tiene 0 y quedan unidades libres (`Sumarme` si ya se tomaron todas), y un control compacto `−  N  +` cuando el usuario tiene `N >= 1` unidades (con `+` deshabilitado si no quedan unidades libres y `−` liberando al llegar a 0). Los chips de asignación muestran `×N` cuando corresponde.
- **Rationale**: Reutiliza la columna existente `claims.shares` sin duplicar tablas, mantiene compatibilidad exacta con `qty === 1` y con el redondeo justo (`fairRounding.ts`), y asegura que tanto UI como Postgres impidan cerrar con unidades sin asignar.
- **Alternatives considered**:
  - *Explotar cada unidad en filas separadas de `items`*: rompería la correspondencia 1:1 con la boleta impresa, la edición en `Review` y la confirmación de reclamos `PT409`.

## 5. Pestañas instantáneas (Boletas, Resumen y Juegos)

- **Decision**:
  - Separar en `src/app/App.tsx` la precarga prioritaria de pestañas de salida (`preloadTableTabs`: `Salida`, `Ronda`, `Invitar`) de la precarga secundaria (`Join`, `Upload`, `Dividir`, `Review`, `Reflejos`, `Privacidad`) y dejar `Ranking` fuera de la precarga de landing/inicio (precargando `Ranking` solo cuando la salida está cerrada o se entra a juegos), manteniendo intacto el requisito de `e2e/lazy-screens.spec.ts`.
  - Disparar `preloadTableTabs()` inmediatamente al entrar a cualquier ruta de la app o salida (sin esperar a que termine `checkSession()`) y al interactuar con controles que llevan a la salida (`Salidas`, `Invitar`, `Dividir`, `Review`).
  - Incorporar caché de módulo + `prefetchPagos(billId)` en `src/features/pagos/hooks/usePagos.ts` (análogo a `useTable` y `useRound`) y precargar en paralelo `prefetchTable`, `prefetchRounds` y `prefetchPagos` desde `Salidas`, `Upload`, `Dividir`, `Review`, `Invitar`, `Salida` y `Ronda`.
- **Rationale**: Elimina las tres fuentes de espera al cambiar entre Boletas, Resumen y Juegos: (1) descarga tardía del chunk de `Ronda`/`Salida` bloqueada detrás de `checkSession()` y de 8 chunks no prioritarios, (2) carga de `useRound` en `Ronda` y (3) recarga sin caché de `usePagos` al entrar a `Resumen`.
- **Alternatives considered**:
  - *Incluir `Salida`, `Ronda` y `Ranking` en el bundle principal*: engrosaría innecesariamente la descarga inicial de la landing y rompería el test de carga diferida de `Ranking` (`e2e/lazy-screens.spec.ts`).

## 6. Pasos de la demo (no arrancar en «Paso 2 de 3»)

- **Decision**: Usar `bill.is_demo` como fuente de verdad para la numeración de pasos en `Dividir.tsx`, `Review.tsx` e `Invitar.tsx`:
  - Cuando `bill.is_demo === true` (y es la primera boleta): `Dividir` y `Review` muestran `Demo · Paso 1 de 2` (con enlace de regreso desde `Dividir` a `#/salidas`), e `Invitar` (fuera de salida) muestra `Demo · Paso 2 de 2`.
  - Cuando `bill.is_demo === false`: se mantienen exactamente `Paso 1 de 3` (`Upload`), `Paso 2 de 3` (`Dividir`, `Review`) y `Paso 3 de 3` (`Invitar`).
- **Rationale**: Como `bill.is_demo` viene persistido desde Postgres, los pasos permanecen correctos incluso si el usuario recarga el navegador en medio del flujo demo.
- **Alternatives considered**:
  - *Pasar un parámetro en el hash (`?demo=1`)*: se perdería al navegar o recargar y duplicaría estado ya persistido en `bills.is_demo`.
