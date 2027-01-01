# Contracts: Minijuegos (Monto fijo, Ruleta y Cara o sello)

**Feature**: `002-minijuegos-monto-ruleta-moneda`  
**Date**: 2026-12-30

## 1. PostgreSQL RPC Contracts

### `public.create_game_round`

Crea una nueva ronda para la salida. Solo ejecutable por `authenticated` y validada por `private.is_host(p_bill_id)`.

- **Input**:
  - `p_bill_id uuid` (requerido)
  - `p_game text` (requerido; uno de los 10 `GameKind`)
  - `p_castigo_kind text default 'none'` (`'none' | 'recargo' | 'monto'`)
  - `p_castigo_pct integer default 10` (`5 | 10 | 15 | 20`)
  - `p_castigo_amount integer default null` (requerido y en `1..100000000` si `p_castigo_kind = 'monto'` en juego con ranking)
  - `p_target_user_id text default null` (opcional en `moneda`; si se omite usa `auth.uid()`; debe pertenecer a los jugadores presentes en sala)
- **Output**: Fila completa de `public.game_rounds`.
- **Errors**:
  - `'not authenticated'`
  - `'not host'`
  - `'invalid game'`
  - `'need at least two players'` (cuando `p_game in ('ruleta', 'moneda')` y hay `< 2` presentes)
  - `'invalid target player'` (cuando `p_game = 'moneda'` y `p_target_user_id` no está en `player_ids`)
  - `'invalid castigo'`
  - `'invalid pct'`
  - `'invalid amount'`

### `public.flip_round_coin`

Ejecuta el lanzamiento de moneda de una ronda de `moneda`. Solo ejecutable por `authenticated` y solo por `target_user_id` cuando aún no se ha lanzado.

- **Input**:
  - `p_round_id uuid` (requerido)
  - `p_choice text` (requerido; `'cara' | 'sello'`)
- **Output**: Fila actualizada (o ya resuelta, idempotente) de `public.game_rounds`.
- **Errors**:
  - `'not authenticated'`
  - `'invalid choice'`
  - `'round not found'`
  - `'invalid game'` (si `r.game <> 'moneda'`)
  - `'not member'`
  - `'not target player'` (si aún no se lanza y `auth.uid() <> r.target_user_id`)
  - `'round superseded'` (si existe una ronda más nueva en la salida antes de lanzar)

### `public.submit_game_score`

Se mantiene igual para los 8 juegos de habilidad/ritmo, rechazando explícitamente rondas de `ruleta` o `moneda` con `'invalid game'`.

## 2. Client API Contract (`src/features/minijuegos/api/rounds.ts`)

- `createRound(billId, { game, kind, pct, amount, target })` → llama `rpc<GameRound>("create_game_round", ...)`
- `flipRoundCoin(roundId, choice)` → llama `rpc<GameRound>("flip_round_coin", { p_round_id: roundId, p_choice: choice })`
- `loadRoundResults(billId, signal)` → continúa leyendo `game_rounds` y `game_scores` (automáticamente incluye las columnas nuevas `castigo_amount`, `target_user_id`, `coin_choice`, `coin_result`).

## 3. Feature Public Boundary (`src/features/minijuegos/index.ts`)

Exporta hacia otros features (`salida`):
- `loadRoundResults`
- `applyRoundSurcharge`, `computeRoundSurcharge`, `latestCompletedRound`
- `type GameRound`, `type GameScore`
- `prefetchRounds`, `useFollowHost`, `useRound`

Firma compatible de `computeRoundSurcharge`:
`computeRoundSurcharge(board: RoundLeaderboard, round: GameRound, owed: Record<string, number>, totals?: Record<string, number>): RoundSurcharge | null`

## 4. UI Contracts (Lobby y Juego)

- **`RecargoPicker`**:
  - Props: `{ value: { kind: CastigoKind; pct: number; amount: number | null }; applies: boolean; disabledLabel?: string; currency: string; onChange: (patch: { kind: CastigoKind; pct: number; amount: number | null }) => void }`
  - Muestra opciones `Sin recargo`, `Porcentaje` (`5%`, `10%`, `15%`, `20%`) y `Monto fijo` (atajos `$1.000`, `$2.000`, `$5.000`, `$10.000` + campo numérico `$` para monto libre).
- **`TargetPicker`** (solo visible para el anfitrión cuando `game === "moneda"`):
  - Props: `{ players: { uid: string; name: string }[]; value: string; uid: string; onChange: (target: string) => void }`
  - Permite elegir qué jugador conectado en sala se la juega en «Cara o sello».
- **`RuletaGame`**:
  - Props: `{ round: GameRound; members: Member[]; uid: string; billId: string }`
  - Anima una ruleta SVG con los participantes de la ronda que siempre cae en `round.target_user_id`.
- **`MonedaGame`**:
  - Props: `{ round: GameRound; members: Member[]; uid: string; billId: string; onFlip: (choice: CoinSide) => Promise<{ round: GameRound | null; error: string | null }> }`
  - Muestra selección de `Cara` / `Sello` solo a `round.target_user_id` y vista de observación en vivo al resto; al resolverse anima la moneda hacia `round.coin_result` en todos los dispositivos.
