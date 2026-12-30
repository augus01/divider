# Data Model: Monto fijo de recargo, ruleta y cara o sello en minijuegos

**Feature**: `002-minijuegos-monto-ruleta-moneda`  
**Date**: 2026-12-30

## Entity: `GameRound` (`public.game_rounds`)

Representa una ronda de minijuego asociada a una salida (`bills.id`).

| Field | Type | Nullable | Constraints & Validation Rules |
|---|---|---|---|
| `GameRound.id` | `uuid` | No | PK generada por Postgres (`gen_random_uuid()`). |
| `GameRound.bill_id` | `uuid` | No | FK a `public.bills(id)` con `on delete cascade`. |
| `GameRound.game` | `text` (`GameKind`) | No | Enum exacto: `'reflejos' \| 'pulso' \| 'latido' \| 'punteria' \| 'orden' \| 'colores' \| 'memoria' \| 'distinto' \| 'ruleta' \| 'moneda'`. |
| `GameRound.castigo_kind` | `text` (`CastigoKind`) | No | Default `'none'`. Enum exacto: `'none' \| 'recargo' \| 'monto'`. Forzado a `'none'` cuando `game` es `'latido'`, `'ruleta'` o `'moneda'`. |
| `GameRound.castigo_pct` | `integer` | No | Default `10`. Valores permitidos: `5 \| 10 \| 15 \| 20`. |
| `GameRound.castigo_amount` | `integer` | Sí | Debe ser `null` salvo cuando `castigo_kind = 'monto'`. Cuando no es `null`: entero en rango `[1, 100000000]`. Restricción de tabla: `(castigo_kind <> 'monto') or (castigo_amount is not null)`. |
| `GameRound.player_ids` | `text[]` | Sí | Lista ordenada de `user_id` presentes en el lobby al crear la ronda (incluye siempre al anfitrión). Para `ruleta` y `moneda` DEBE tener al menos 2 elementos (`cardinality(player_ids) >= 2`). |
| `GameRound.target_user_id` | `text` | Sí | FK a `auth."user"(id)` con `on delete set null`. En `ruleta`: ganador sorteado uniformemente dentro de `player_ids` al crear la ronda. En `moneda`: jugador elegido por el anfitrión dentro de `player_ids` al crear la ronda. En otros juegos: `null`. |
| `GameRound.coin_choice` | `text` (`CoinSide`) | Sí | Enum `'cara' \| 'sello'` o `null`. Solo se rellena en `moneda` al ejecutarse `flip_round_coin`; inmutable una vez fijado. |
| `GameRound.coin_result` | `text` (`CoinSide`) | Sí | Enum `'cara' \| 'sello'` o `null`. Solo se rellena en `moneda` junto con `coin_choice` mediante `pg_catalog.random() < 0.5`; inmutable una vez fijado. |
| `GameRound.created_by` | `text` | No | FK a `auth."user"(id)`; debe ser el anfitrión (`private.is_host(bill_id)`). |
| `GameRound.created_at` | `timestamptz` | No | Default `now()`. |

### State Transitions (`GameRound`)

- **Juegos de habilidad/ritmo**: `Creada (sin puntajes)` → `En curso (puntajes parciales)` → `Completada (todos los player_ids enviaron puntaje plausible)`.
- **`ruleta`**: `Creada y completada` (nace con `target_user_id` fijado y `cardinality(player_ids) >= 2`).
- **`moneda`**: `Creada en espera (target_user_id fijado, coin_choice = null, coin_result = null)` → `Completada (coin_choice y coin_result fijados por target_user_id vía flip_round_coin)`. No admite cambios posteriores.

## Entity: `DraftConfig` (`public.lobby_presence.draft`)

Borrador JSON sincronizado en vivo entre integrantes del lobby (`pg_column_size(draft) <= 512`).

| Field | Type | Nullable | Constraints & Validation Rules |
|---|---|---|---|
| `DraftConfig.game` | `GameKind` | No | Uno de los 10 juegos válidos. |
| `DraftConfig.kind` | `CastigoKind` | No | `'none' \| 'recargo' \| 'monto'`. |
| `DraftConfig.pct` | `number` | No | Uno de `5 \| 10 \| 15 \| 20`. |
| `DraftConfig.amount` | `number \| null` | Sí | Entero en `[1, 100000000]` cuando se usa monto fijo (default `2000`). |
| `DraftConfig.target` | `string \| null` | Sí | `user_id` del retador elegido para `moneda` (si no está en sala al iniciar, cae al anfitrión). |
| `DraftConfig.ts` | `number` | No | Timestamp en ms usado para resolver el borrador más reciente en sala. |

## Entity: `RoundSurcharge` (Dominio puro en memoria)

Resultado determinista del impacto financiero de una ronda completada sobre los montos a pagar.

| Field | Type | Nullable | Constraints & Validation Rules |
|---|---|---|---|
| `RoundSurcharge.extra` | `number` | No | Entero `>= 0`. Total transferido desde `losers` hacia `others`. |
| `RoundSurcharge.each` | `number` | No | Entero `>= 0`. `Math.floor(extra / Math.max(1, others.length))`. |
| `RoundSurcharge.losers` | `(LeaderboardEntry & { extra: number })[]` | No | Quienes pagan recargo (`extra >= 0`). La suma de `extra` es exactamente `RoundSurcharge.extra`. |
| `RoundSurcharge.others` | `(LeaderboardEntry & { discount: number })[]` | No | Quienes reciben descuento (`discount >= 0`). La suma de `discount` es exactamente `RoundSurcharge.extra`, y cada `discount <= base[uid]`. |

### Invariants

1. **Suma cero**: `sum(losers.extra) === sum(others.discount) === extra`.
2. **Sin negativos**: Para todo integrante `u`, `applyRoundSurcharge(base, payout)[u] >= 0`.
3. **Conservación del total**: `sum(applyRoundSurcharge(base, payout)) === sum(base) === split.tableTotal + tipTotal`.
4. **Determinismo**: El reparto de pesos sobrantes usa orden estable (`board.done` / `player_ids`) y `largestRemainder`, produciendo exactamente los mismos montos en todos los dispositivos.
