# Data Model: Grupos recurrentes, resumen para compartir, observabilidad, juegos en demo y soltar unidades

**Date**: 2026-12-30 | **Spec**: [spec.md](./spec.md)

## 1. Entidades de base de datos (PostgreSQL / Amplify Gen 3)

### `Group` (`public.groups`)

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `uuid` | PK, `default gen_random_uuid()` | Identificador del grupo |
| `code` | `text` | `not null`, `unique`, `default upper(substr(md5(gen_random_uuid()::text), 1, 6))` | Código corto de 6 caracteres para compartir |
| `name` | `text` | `not null`, `check (char_length(btrim(name)) between 1 and 60)` | Nombre del grupo (ej. «Los del lab») |
| `created_by` | `text` | `not null`, FK `auth."user"(id) on delete cascade` | Sesión de invitado creadora |
| `created_at` | `timestamptz` | `not null default now()` | Fecha de creación |
| `last_activity_at` | `timestamptz` | `not null default now()` | Se actualiza al unirse un integrante o al crear/actualizar estado de una salida del grupo; base de la purga a 90 días |

- **RLS**: `SELECT` habilitado solo cuando `private.is_group_member(id)`. Sin `INSERT`/`UPDATE`/`DELETE` directos desde `anon`/`authenticated` (todo vía RPC `security definer`).

### `GroupMember` (`public.group_members`)

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `group_id` | `uuid` | PK (parte 1), FK `public.groups(id) on delete cascade` | Grupo al que pertenece |
| `user_id` | `text` | PK (parte 2), FK `auth."user"(id) on delete cascade` | Sesión de invitado (nunca `demo:*`) |
| `name` | `text` | `not null`, `check (char_length(btrim(name)) between 1 and 40)` | Nombre visible en el grupo y en nuevas salidas |
| `joined_at` | `timestamptz` | `not null default now()` | Fecha de incorporación |

- **Índices**: `group_members_user_idx (user_id, joined_at desc)`.
- **RLS**: `SELECT` habilitado solo cuando `private.is_group_member(group_id)`.

### `Bill` (`public.bills` — extensión)

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `group_id` | `uuid` | nullable, FK `public.groups(id) on delete set null` | Grupo desde donde se creó la salida (si aplica) |

- **Índices**: `bills_group_idx (group_id, created_at desc) where group_id is not null`.
- **Trigger**: `bills_touch_group_activity` (`after insert or update of status`) actualiza `groups.last_activity_at = now()` cuando `new.group_id is not null`.

### `GameScore` (`public.game_scores` — ajuste de FK para demo)

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `(bill_id, user_id)` | `(uuid, text)` | FK `public.bill_members(bill_id, user_id) on delete cascade` | Reemplaza FK directo a `auth."user"(id)` para admitir simulados únicamente en salidas demo (heredando la guarda de `bill_members`) |

### `GameRound` (`public.game_rounds` — guarda de `target_user_id` para demo)

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `target_user_id` | `text` | nullable, validado por trigger `game_rounds_guard_target` | Si no es nulo, debe existir en `public.bill_members(bill_id, target_user_id)`; si tiene prefijo `demo:`, la salida DEBE tener `is_demo = true` |

### `GuestRateLimit` (`private.guest_rate_limits` — extensión)

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `action` | `text` | `check (action in ('create', 'join', 'demo', 'claim', 'group', 'summary'))` | Agrega límites por minuto: `group` (30/min) y `summary` (20/min) |

### Retención (`private.retention` + `src/shared/retention.ts`)

| Kind | Value | Shared Constant | Purge Rule |
|---|---|---|---|
| `'group'` | `interval '90 days'` | `GROUP_INACTIVE_DAYS = 90` | `delete from public.groups where last_activity_at + private.retention('group') <= now()` |

## 2. Entidades de dominio en TypeScript

### `GroupBalance` (`src/features/grupos/domain/balance.ts`)

- `GroupLedgerBill`: `{ id: string; host_id: string; currency: string; closed_at: string | null; members: { user_id: string; name: string; amount_due: number | null }[]; receipts: { id: string; status: "review" | "open"; total: number | null; tip_pct: number; tip_amount: number | null; paid_by: string | null }[]; payments: { from_user: string; to_user: string }[] }`
- `PairBalance`: `{ from: string; to: string; amount: number; currency: string }` (siempre `amount > 0`, neto entre salidas cerradas impagas).

### `ShareSummary` (`src/shared/summary.ts`)

- `SummaryInput`: `{ merchant: string | null; currency: string; total: number; shares: { name: string; amount: number }[]; transfers: { fromName: string; toName: string; amount: number }[] }`
- `SummaryResponse`: `{ text: string; source: "bedrock" | "template" }`

### `EmfMetricEvent` (`server/metrics.ts`)

- `MetricName`: `"ReceiptsParsed" | "ReceiptParseSeconds" | "ReceiptsBalancedWithoutEdit" | "BedrockInputTokens" | "BedrockOutputTokens" | "BillsClosed"` (6 métricas <= límite estricto `MAX_CUSTOM_METRICS = 10`).
- `MetricUnit`: `"Count" | "Seconds"`.
