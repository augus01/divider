# Data Model: Mejoras de primera impresión y demo de Divider

**Fecha**: 2026-12-30  
**Feature**: `002-primera-impresion-demo`

## Entidades y campos con restricciones

### `Bill` (`public.bills` / `src/features/cuenta/domain/types.ts`)

| Campo | Tipo | Restricción canónica | Descripción |
|---|---|---|---|
| `Bill.is_demo` | `boolean NOT NULL DEFAULT false` | Inmutable después de crear la fila (trigger `guard_bill_status` rechaza cualquier cambio `new.is_demo is distinct from old.is_demo`). | Indica si la salida fue creada mediante «Probar sin boleta» desde inicio o «Mis salidas». Habilita amigos simulados, etiqueta «Demo», pasos 1–2 de 2 y purga en 24 horas. |

**Reglas de ciclo de vida de `Bill`**:
- Creación: `create_bill(host_name text, p_is_demo boolean default false)` inserta `is_demo = coalesce(p_is_demo, false)`.
- Purga: si `Bill.is_demo = true`, se elimina cuando `created_at + private.retention('demo_bill') <= now()`, sin importar si `status` es `draft`, `review`, `open` o `closed`. Si `Bill.is_demo = false`, conserva la purga existente (`status = 'closed' and closed_at + private.retention('bill') <= now()`).

---

### `Member` (`public.bill_members` / `src/features/cuenta/domain/types.ts`)

| Campo | Tipo | Restricción canónica | Descripción |
|---|---|---|---|
| `Member.is_simulated` | `boolean NOT NULL DEFAULT false` | `CHECK (not (is_simulated and is_host))`. Solo puede ser `true` si la `Bill` padre tiene `is_demo = true` (validado en trigger `bill_members_guard_simulated`). | Distingue integrantes simulados de usuarios reales autenticados. |
| `Member.user_id` | `text NOT NULL` | `CHECK (not is_simulated or user_id in ('demo:cata', 'demo:benja', 'demo:sofi'))` y `CHECK (is_simulated or user_id not like 'demo:%')`. Si `is_simulated = false`, el trigger `bill_members_guard_simulated` exige que exista en `auth."user"(id)`. | Identificador único del integrante dentro de la salida (`PK (bill_id, user_id)`). |

**Integrantes simulados permitidos**:
- `('demo:cata', 'Cata')`
- `('demo:benja', 'Benja')`
- `('demo:sofi', 'Sofi')`

---

### `Item` (`public.items` / `src/features/cuenta/domain/types.ts`)

| Campo | Tipo | Restricción canónica | Descripción |
|---|---|---|---|
| `Item.qty` | `integer NOT NULL DEFAULT 1` | `CHECK (qty > 0)` (existente). | Cantidad entera de unidades del ítem. Cuando `qty > 1`, habilita asignación por unidades individuales y exige `sum(claims.shares) >= qty` para considerarse asignado por completo. |

---

### `Claim` (`public.claims` / `src/features/cuenta/domain/types.ts`)

| Campo | Tipo | Restricción canónica | Descripción |
|---|---|---|---|
| `Claim.shares` | `integer NOT NULL DEFAULT 1` | `CHECK (shares > 0)`. En `set_item_claim(p_item_id, p_shares)`: `p_shares between 0 and item.qty`; cuando `p_shares = 0` se elimina la fila; cuando `p_shares > 1` se exige `other_shares + p_shares <= item.qty`. | Unidades reclamadas por el integrante (o participaciones iguales al usar `split_item`). |
| `Claim.(bill_id, user_id)` | FK compuesta | `FOREIGN KEY (bill_id, user_id) REFERENCES public.bill_members(bill_id, user_id) ON DELETE CASCADE`. | Garantiza que todo reclamo pertenezca a un integrante real o simulado de la misma salida y se borre en cascada con la salida. |

**Reglas de reparto y cierre**:
- Para cada ítem `kind = 'item'` de una boleta `split_mode = 'items'`:
  - `totalShares = sum(c.shares)` sobre integrantes válidos de la salida.
  - `remainingUnits = max(0, item.qty - totalShares)`.
  - Denominador de prorrateo: `denom = max(item.qty, totalShares)`.
  - El ítem está completamente asignado si y solo si `totalShares >= item.qty` (`remainingUnits = 0`).
  - `close_bill` rechaza el cierre con `'unclaimed items'` si cualquier ítem de una boleta `items` tiene `totalShares < item.qty`.
- Al dividir con `split_item(it, users)` sobre `n = cardinality(users)` usuarios distintos:
  - `shares_per_user = case when n >= item.qty then 1 when item.qty % n = 0 then item.qty / n else item.qty end`.
  - Garantiza `n * shares_per_user >= item.qty` (0 unidades pendientes) y proporción exacta `1 / n` para cada persona seleccionada.

---

### `Retention` (`private.retention(kind text)` / `src/shared/retention.ts`)

| Clave | Constante TS | Valor SQL | Descripción |
|---|---|---|---|
| `Retention.demo_bill` | `DEMO_BILL_HOURS = 24` | `interval '24 hours'` | Plazo máximo de conservación de salidas demo desde `created_at` antes de ser eliminadas por `private.purge_expired()`. |
| `Retention.payout` | `PAYOUT_DAYS = 7` | `interval '7 days'` | Sin cambios. |
| `Retention.receipt_photo` | `RECEIPT_PHOTO_DAYS = 7` | `interval '7 days'` | Sin cambios. |
| `Retention.bill` | `BILL_DAYS = 30` | `interval '30 days'` | Sin cambios. |

---

### `GuestRateLimit` (`private.guest_rate_limits`)

| Campo | Tipo | Restricción canónica | Descripción |
|---|---|---|---|
| `GuestRateLimit.action` | `text NOT NULL` | `CHECK (action in ('create', 'join', 'demo', 'claim'))`. Límites por minuto: `'create' -> 10`, `'join' -> 15`, `'demo' -> 60`, `'claim' -> 120`. | Controla la frecuencia por sujeto (`rateSubject(req)`) para creación de sesión, unión por código, acciones demo y ajuste de unidades en reclamos. |

---

### Transiciones de estado de una salida Demo

```text
[Click "Probar sin boleta" en Home o Salidas]
   └─ create_bill(host_name, p_is_demo = true) -> Bill(status='draft', is_demo=true)
   └─ loadDemoReceipt(billId)                  -> Receipt(status='review'), Bill(status='review')
   └─ Navega a #/b/{id}/division               -> "Demo · Paso 1 de 2"
       ├─ "Partes iguales" -> saveReceipt(open, equal) -> #/b/{id}/qr ("Demo · Paso 2 de 2")
       └─ "Por ítem" -> Review ("Demo · Paso 1 de 2") -> saveReceipt(open, items) -> #/b/{id}/qr ("Demo · Paso 2 de 2")
           └─ Invitar / Salida: demo_join_member('cata' -> 'benja' -> 'sofi') en vivo
           └─ Salida (si items): demo_claim_item en vivo (dejando unidades/ítems libres para el usuario)
           └─ Usuario completa unidades/ítems restantes y cierra (close_bill) -> Bill(status='closed')
           └─ Resumen / Salida cerrada: demo_mark_paid(billId) marca 1 simulado como "Pagado" en vivo (idempotente)
           └─ Purga automática a las 24 horas desde created_at
```
