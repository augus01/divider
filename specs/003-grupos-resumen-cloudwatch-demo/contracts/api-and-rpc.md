# Interface Contracts: API HTTP, RPCs y eventos EMF

**Date**: 2026-12-30 | **Spec**: [spec.md](./spec.md)

## 1. RPCs de grupos (`/api/data/rpc/*`)

Todos requieren sesión autenticada (`getUserToken`), aplican rate limit `group` (30/min por cliente) y usan RLS/validación en PostgreSQL.

- **`POST /api/data/rpc/create_group`**
  - Input: `{ p_name: string, p_member_name: string }`
  - Output: `{ id, code, name, created_by, created_at, last_activity_at }`
  - Errors: `400` (`invalid group name`, `invalid member name`), `429` (rate limit).

- **`POST /api/data/rpc/join_group`**
  - Input: `{ p_code: string, p_member_name: string }`
  - Output: `{ id, code, name, created_by, created_at, last_activity_at }`
  - Behavior: Idempotente si `auth.uid()` ya pertenece al grupo; actualiza `last_activity_at`.
  - Errors: `400` (`group not found`, `invalid member name`), `429` (rate limit).

- **`POST /api/data/rpc/create_group_bill`**
  - Input: `{ p_group_id: string }`
  - Output: fila `public.bills` recién creada con `group_id = p_group_id`, `host_id = auth.uid()` y todos los `group_members` copiados a `bill_members`.
  - Errors: `400`/`403` (`not group member`), `429` (rate limit).

- **`POST /api/data/rpc/get_group_ledger`**
  - Input: `{ p_group_id: string }`
  - Output: `{ group: Group, members: GroupMember[], bills: GroupBillRow[], closed: GroupLedgerBill[] }`
  - Security: Rechaza con `not group member` si `auth.uid()` no pertenece al grupo.

- **`GET /api/data/groups` y `GET /api/data/group_members`**
  - Permitidas en `server/data.ts` (`tables`), filtradas automáticamente por RLS (`private.is_group_member`).

## 2. Resumen para compartir (`POST /api/bills/:billId/summary`)

- **Route**: `POST /api/bills/:billId/summary`
- **Auth & Limits**: Exige sesión válida (`401`), membresía en `bill_members` (`403`), salida con `status === "closed"` (`409`) y rate limit `summary` (`429`, 20/min).
- **Request body**: vacío o `{}` (los montos se leen y calculan en servidor; nunca recibe ni envía datos bancarios a Bedrock).
- **Response (`200`)**: `{ text: string, source: "bedrock" | "template" }`
- **Guarantees**:
  - `verifySummaryNumbers(text, input)` debe devolver `true` para aceptar `source: "bedrock"`.
  - Ante fallo de Bedrock, timeout o discrepancia numérica, responde `200` con `source: "template"` y la plantilla fija exacta.
  - Emite `BedrockInputTokens` y `BedrockOutputTokens` vía EMF cuando Bedrock responde.

## 3. RPCs de juegos en demo (`/api/data/rpc/*`)

Todos requieren sesión autenticada, aplican rate limit `demo` (60/min) y verifican `host_id = auth.uid()` e `is_demo = true` y `status = 'open'`. Además se habilita `rpc/flip_round_coin` en `server/data.ts`.

- **`POST /api/data/rpc/demo_lobby_ready`**
  - Input: `{ p_bill_id: string, p_member_key: "cata" | "benja" | "sofi", p_ready_for: string, p_draft: object }`
  - Output: `boolean`
  - Errors: `not host`, `not demo bill`, `bill not open`, `not member`.

- **`POST /api/data/rpc/demo_submit_score`**
  - Input: `{ p_round_id: string, p_member_key: "cata" | "benja" | "sofi", p_score_ms: number }`
  - Output: fila `public.game_scores`
  - Errors: `not host`, `not demo bill`, `invalid game`, `not in round`, `invalid score`.

- **`POST /api/data/rpc/demo_flip_coin`**
  - Input: `{ p_round_id: string, p_choice: "cara" | "sello" }`
  - Output: fila `public.game_rounds` actualizada con `coin_choice` y `coin_result`
  - Errors: `not host`, `not demo bill`, `invalid game`, `not simulated target`.

## 4. Contrato de métricas CloudWatch EMF (`server/metrics.ts`)

Cada evento emitido a `stdout` es una línea JSON con la forma:

```json
{
  "_aws": {
    "Timestamp": 1767139200000,
    "CloudWatchMetrics": [
      {
        "Namespace": "Divider/App",
        "Dimensions": [["Environment"]],
        "Metrics": [
          { "Name": "ReceiptsParsed", "Unit": "Count" },
          { "Name": "ReceiptParseSeconds", "Unit": "Seconds" },
          { "Name": "ReceiptsBalancedWithoutEdit", "Unit": "Count" }
        ]
      }
    ]
  },
  "Environment": "production",
  "ReceiptsParsed": 1,
  "ReceiptParseSeconds": 3.42,
  "ReceiptsBalancedWithoutEdit": 1
}
```

- Límite garantizado por constante y prueba unitaria: máximo 10 métricas propias en `Divider/App` (actualmente 6).

## 5. Rutas SPA nuevas

- `#/grupos/:groupId` — Vista del grupo (integrantes, saldo acumulado entre salidas, botón «Nueva salida» en un toque, historial de salidas y código/QR para invitar al grupo).
- `#/g/:code` — Unirse a un grupo mediante enlace o código corto.
