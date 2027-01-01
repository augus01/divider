# Contracts: RPCs SQL, API HTTP y dominio

**Fecha**: 2026-12-30  
**Feature**: `002-primera-impresion-demo`

## 1. Procedimientos PostgreSQL (`migrations/20261230120400_demo_and_item_units.sql`)

Todos los procedimientos nuevos se declaran `security definer set search_path = ''`, con `revoke execute ... from anon, public` y `grant execute ... to authenticated` (excepto `take_guest_rate_limit` que solo tiene grant a `service_role`).

### `public.create_bill(host_name text, p_is_demo boolean default false) returns public.bills`
- Reemplaza la firma `create_bill(text)` (`drop function public.create_bill(text)`).
- Exige `auth.uid() is not null`; llama a `private.purge_expired()`.
- Inserta `public.bills (host_id, is_demo)` con `coalesce(p_is_demo, false)` y al anfitrión en `public.bill_members` (`is_host = true, is_simulated = false`).

### `public.demo_join_member(p_bill_id uuid, p_member_key text) returns boolean`
- Exige `auth.uid() is not null`.
- Bloquea la salida `for no key update` verificando `id = p_bill_id and host_id = auth.uid()`. Si no existe -> `raise exception 'not host'`.
- Si `not bill.is_demo` -> `raise exception 'not demo bill'`.
- Si `bill.status <> 'open'` -> `raise exception 'bill not open'`.
- Mapea `p_member_key`: `'cata' -> ('demo:cata', 'Cata')`, `'benja' -> ('demo:benja', 'Benja')`, `'sofi' -> ('demo:sofi', 'Sofi')`; cualquier otro valor -> `raise exception 'invalid demo member'`.
- Inserta en `public.bill_members (bill_id, user_id, name, is_host, is_simulated)` con `on conflict do nothing`. Devuelve `true` si insertó, `false` si ya existía.

### `public.demo_claim_item(p_bill_id uuid, p_member_key text, p_item_id uuid) returns boolean`
- Exige `auth.uid() is not null`, `host_id = auth.uid()`, `bill.is_demo = true`, `bill.status = 'open'`.
- Mapea `p_member_key` a `v_user_id in ('demo:cata', 'demo:benja', 'demo:sofi')` y exige que exista en `public.bill_members` con `is_simulated = true`.
- Bloquea el ítem `for update` verificando que pertenezca a `p_bill_id`, `kind = 'item'` y su boleta esté `status = 'open'` y `split_mode = 'items'`.
- Si ese integrante simulado ya tiene reclamo en `p_item_id`, devuelve `false`.
- Calcula `v_taken = coalesce(sum(shares), 0)` sobre `public.claims` de `p_item_id`. Si `v_taken >= v_item.qty`, devuelve `false` (nunca sobrescribe ni supera las unidades disponibles).
- Inserta `public.claims (item_id, user_id, bill_id, shares)` con `shares = 1` (`on conflict do nothing`). Devuelve `true`.

### `public.demo_mark_paid(p_bill_id uuid) returns text`
- Exige `auth.uid() is not null`, `host_id = auth.uid()`, `bill.is_demo = true`, `bill.status = 'closed'` (bloqueando `for no key update`).
- Idempotencia: si ya existe una fila en `public.transfer_payments` para `bill_id = p_bill_id` cuyo `from_user` sea un miembro con `is_simulated = true`, devuelve `null`.
- Busca el primer par `(debtor, payee)` de `private.expected_transfers(p_bill_id)` donde `debtor` sea miembro `is_simulated = true`, ordenado por `array_position(array['demo:cata', 'demo:benja', 'demo:sofi'], debtor)`.
- Si existe: inserta en `public.transfer_payments (bill_id, from_user, to_user)` (`on conflict do nothing`), ejecuta la limpieza de `public.payout_details` si todos los deudores de `payee` ya pagaron, y devuelve `debtor`. Si no existe ningún deudor simulado, devuelve `null`.

### `public.set_item_claim(p_item_id uuid, p_shares integer) returns void`
- Exige `auth.uid() is not null` y `p_shares is not null`.
- Busca el ítem y su boleta + salida bloqueando `bills for share` e `items for update`.
- Exige `private.is_member(v_bill_id)`, `v_bill_status = 'open'`, `v_item.kind = 'item'` y `v_receipt.split_mode = 'items'`.
- Valida `p_shares >= 0 and p_shares <= v_item.qty`; si no -> `raise exception 'invalid shares'`.
- Si `p_shares = 0`: elimina el reclamo de `auth.uid()` en `p_item_id`.
- Si `p_shares > 1`: suma `v_other = coalesce(sum(shares), 0)` de los demás integrantes en `p_item_id`; si `v_other + p_shares > v_item.qty` -> `raise exception 'not enough units'`.
- Inserta o actualiza `(item_id, user_id, bill_id, shares)` con `p_shares`.

### `public.split_item(it uuid, users text[]) returns void`
- Igual verificación de anfitrión, estado `open` y membresía.
- Calcula `v_qty = item.qty`, `v_n = (select count(distinct u) from unnest(users) u)`, `v_shares = case when v_n >= v_qty then 1 when v_qty % v_n = 0 then v_qty / v_n else v_qty end`.
- Reemplaza los reclamos del ítem asignando `shares = v_shares` a cada usuario en `users`.

### `public.close_bill(b uuid, amounts jsonb, claim_snapshot jsonb) returns void`
- Mismas validaciones previas, extendiendo la detección de ítems incompletos:
  `bool_or(owners is null or total_shares < qty)` donde `total_shares = coalesce(sum(c.shares) filter (where m.user_id is not null), 0)`.

### `private.retention(kind text)` y `private.purge_expired()`
- `private.retention('demo_bill')` devuelve `interval '24 hours'`.
- `private.purge_expired()` selecciona para borrado tanto salidas cerradas vencidas (`not is_demo and status = 'closed' and closed_at + private.retention('bill') <= now()`) como salidas demo vencidas (`is_demo and created_at + private.retention('demo_bill') <= now()`), encolando primero sus fotos en `private.pending_photo_deletions` y borrando luego las filas de `public.bills` (cascada a `bill_members`, `receipts`, `items`, `claims`, `payout_details`, `transfer_payments`, `game_rounds`, `game_scores`, `lobby_presence`, `closed_bill_viewers`).

---

## 2. API HTTP del servidor (`server/data.ts` y `server/auth/backend.ts`)

- **Lista blanca de procedimientos (`procedures`)**: se agregan `"demo_join_member"`, `"demo_claim_item"`, `"demo_mark_paid"` y `"set_item_claim"`.
- **Rate limit (`consumeRateLimit`)**:
  - `rpc/demo_join_member`, `rpc/demo_claim_item`, `rpc/demo_mark_paid` -> `consumeRateLimit(config, "demo", rateSubject(req))` (60/min).
  - `rpc/set_item_claim` -> `consumeRateLimit(config, "claim", rateSubject(req))` (120/min).
  - Si se excede el límite -> HTTP `429` con cabecera `Retry-After: 60` y mensaje `"Hay demasiados intentos. Espera un minuto e intenta de nuevo."`.
- **Errores públicos (`publicError`)**: los mensajes cortos de `P0001` (`not host`, `not demo bill`, `not enough units`, `invalid shares`, `bill closed`, etc.) ya pasan filtrados y son traducidos al español de Chile en el cliente.

---

## 3. Contratos de dominio y SPA

- `src/shared/retention.ts`: exporta `DEMO_BILL_HOURS = 24` junto a `PAYOUT_DAYS`, `RECEIPT_PHOTO_DAYS`, `BILL_DAYS` y `PAYOUT_FORM_NOTICE`.
- `src/features/cuenta/domain/split.ts`:
  - `itemShares(total, claims, balance?, minShares = 1)` prorratea sobre `Math.max(minShares, totalShares)` y devuelve `{ userId, amount, fraction, shares }[]`.
  - `Split` agrega `remainingByItem: Record<string, number>` (unidades faltantes por ítem; 0 cuando el ítem está completamente cubierto).
  - `Split["lines"][string]` agrega campo opcional `units?: number` cuando el ítem tiene `qty > 1` y `totalShares <= qty`.
- `src/features/salida/domain/demoPlan.ts`:
  - `DEMO_FRIENDS = [{ key: "cata", userId: "demo:cata", name: "Cata" }, { key: "benja", userId: "demo:benja", name: "Benja" }, { key: "sofi", userId: "demo:sofi", name: "Sofi" }] as const`.
  - `nextDemoAction(data, payments)`: función pura determinista que decide la siguiente acción pendiente en una salida `bill.is_demo`:
    1. Si `bill.status === "open"` y falta algún miembro de `DEMO_FRIENDS`: `{ kind: "join", memberKey }`.
    2. Si `bill.status === "open"`, los 3 ya entraron y hay boletas abiertas en modo `items`: elige el siguiente reclamo planificado de un simulado que aún no ha reclamado, siempre garantizando que quede al menos 1 unidad/ítem libre para el anfitrión -> `{ kind: "claim", memberKey, itemId }`.
    3. Si `bill.status === "closed"` y ningún simulado aparece aún en `payments` (y hay al menos un simulado deudor en `transfers`): `{ kind: "pay" }`.
    4. En cualquier otro caso: `null` (demo completa).
- `src/features/pagos/hooks/usePagos.ts` (re-exportado en `src/features/pagos/index.ts`):
  - Agrega caché por `billId` + `prefetchPagos(billId)` para que `Resumen` y `Settlement` abran sin parpadeo ni espera al cambiar de pestaña.
