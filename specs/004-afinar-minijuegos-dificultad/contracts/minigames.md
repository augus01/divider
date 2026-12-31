# Contracts: Afinar minijuegos y nivel Difícil

## 1. Contratos SQL / RPC (`migrations/20261230150000_minigames_difficulty_and_seeds.sql`)

### `public.create_game_round`

```sql
create function public.create_game_round(
  p_bill_id uuid,
  p_game text,
  p_castigo_kind text default 'none',
  p_castigo_pct integer default 10,
  p_castigo_amount integer default null,
  p_target_user_id text default null,
  p_difficulty text default 'normal'
) returns public.game_rounds
```

- **Auth / RLS**: `security definer set search_path = ''`, exige `auth.uid() is not null` y `private.is_host(p_bill_id)`. `grant execute` solo a `authenticated`; `revoke` de `anon, public`.
- **Validaciones**:
  - `p_difficulty` en `('normal', 'dificil')` (default `'normal'`); si no, `raise exception 'invalid difficulty'`.
  - Para `p_game in ('ruleta', 'moneda')`, `v_difficulty := 'normal'`.
  - Mantiene intactas todas las validaciones previas de `p_game`, `p_castigo_kind`, `p_castigo_pct`, `p_castigo_amount`, `p_target_user_id` y mínimo 2 jugadores en juegos de azar.

### `public.submit_game_score`

```sql
create or replace function public.submit_game_score(
  p_round_id uuid,
  p_score_ms integer
) returns public.game_scores
```

- **Auth / RLS**: mantiene validación de miembro, primer puntaje inmutable, elegibilidad (`joined_at`, `player_ids`) y ronda vigente (`round superseded`).
- **Validaciones de rango por `(r.game, r.difficulty)`**:
  - `reflejos`: normal `[100, 5000]`, dificil `[100, 6000]`
  - `pulso`: normal `[0, 5000]`, dificil `[0, 9000]`
  - `latido`: normal `[0, 1000]`, dificil `[0, 1500]`
  - `punteria`, `orden`, `colores`: normal `[100, 5000]`, dificil `[100, 6000]`
  - `memoria`: normal `[100, 6000]`, dificil `[100, 8000]`
  - `distinto`: normal `[100, 5000]`, dificil `[100, 8000]`
  - Fuera de rango → `raise exception 'invalid score'`.

### `public.take_guest_rate_limit`

- Añade `'game'` al `CHECK` de `private.guest_rate_limits.action` con límite de `60` intentos por minuto por sujeto.

## 2. Contrato de API del mismo origen (`server/data.ts`)

- `procedures` incluye `"flip_round_coin"` junto a `"create_game_round"` y `"submit_game_score"`.
- `gameWriteProcedures = new Set(["rpc/create_game_round", "rpc/submit_game_score", "rpc/flip_round_coin"])`.
- Antes de reenviar cualquiera de esas rutas a la Data API, `sendData` llama `await consumeRateLimit(config, "game", rateSubject(req))`. En exceso devuelve `429` con cabecera `Retry-After: 60`.

## 3. Contrato cliente API (`src/features/minijuegos/api/rounds.ts`)

```ts
export type CreateRoundInput = {
  game: GameKind;
  difficulty?: GameDifficulty;
  kind: CastigoKind;
  pct: number;
  amount?: number | null;
  target?: string | null;
};
```

- `createRound(billId, input)` invoca `rpc<GameRound>("create_game_round", { p_bill_id, p_game, p_castigo_kind, p_castigo_pct, p_castigo_amount, p_target_user_id, p_difficulty })`.

## 4. Contratos de dominio puro (`src/features/minijuegos/domain/`)

### `seed.ts`
- `createRng(seed: string, salt?: string): () => number` — retorna números en `[0, 1)` deterministas para `(seed, salt)`.

### `games.ts`
- `GameDifficulty = "normal" | "dificil"`
- `GameRound.difficulty?: GameDifficulty` (se normaliza a `"normal"` si falta en rondas históricas)
- `scoreRange(game: GameKind, difficulty?: GameDifficulty): { min: number; max: number }`
- `plausible(game: GameKind, ms: number | null | undefined, difficulty?: GameDifficulty): ms is number`
- `roundDifficulty(round: Pick<GameRound, "difficulty">): GameDifficulty`

### `timing.ts`
- `REFLEJOS_PENALTY_MS = 300`
- `reflejosTrial(seed: string, difficulty: GameDifficulty, attempt?: number): { waitMs: number; decoyAtMs: number | null; decoyDurationMs: number }`
  - Normal: `waitMs` en `[1500, 4000]`, `decoyAtMs = null`.
  - Difícil: `waitMs` en `[1500, 6000]`, con ~65% probabilidad `decoyAtMs` en `[700, waitMs - 900]` (cuando `waitMs >= 2000`) y `decoyDurationMs = 650`.
- `reflejosScore(reactionMs: number, falseStarts: number, difficulty: GameDifficulty): number`
  - Si `reactionMs < scoreRange("reflejos", difficulty).min` devuelve `Math.round(reactionMs)` (rechazado por `plausible`). En caso contrario devuelve `Math.min(max, Math.round(reactionMs + falseStarts * 300))`.
- `pulsoConfig(seed: string, difficulty: GameDifficulty): { targetMs: number; hideAtMs: number }`
  - Normal: `{ targetMs: 5000, hideAtMs: 1500 }`.
  - Difícil: `targetMs` determinista en `{4000, 4500, 5000, 5500, 6000, 6500, 7000, 7500, 8000, 8500, 9000}` y `hideAtMs = 500`.
- `latidoConfig(difficulty: GameDifficulty): { beats: number; timesMs: number[]; stopAtMs: number; hideVisualFromBeat: number | null; accelerateAtBeat: number | null }`
  - Normal: 8 toques a 600 ms (`[600, 1200, ..., 4800]`, más beat 0 en `0`), pulso visual siempre encendido.
  - Difícil: 8 toques, primeros 4 a 600 ms (`600, 1200, 1800, 2400`) y últimos 4 a 420 ms (`2820, 3240, 3660, 4080`), pulso visual apagado en los últimos 3 toques (`hideVisualFromBeat = 5`).
- `latidoScore(tapRelTimes: number[], difficulty: GameDifficulty): number`

### `boards.ts`
- `boardConfig(game: BoardGame, difficulty?: GameDifficulty): { steps: number; missMs: number }`
  - `punteria`: Normal `{ steps: 10, missMs: 300 }`, Difícil `{ steps: 10, missMs: 300 }` (+ timeout 1200 ms, tamaño menor, últimos 3 móviles).
  - `orden`: Normal `{ steps: 12, missMs: 500 }`, Difícil `{ steps: 16, missMs: 500 }` (descendente 16→1).
  - `colores`: Normal `{ steps: 8, missMs: 1000 }`, Difícil `{ steps: 12, missMs: 1000 }` (cambio de regla en paso 6).
  - `memoria`: Normal `{ steps: 12, missMs: 500 }`, Difícil `{ steps: 16, missMs: 500 }` (vistazo 650 ms / 400 ms).
  - `distinto`: Normal `{ steps: 6, missMs: 1000 }`, Difícil `{ steps: 8, missMs: 1000 }` (hasta 6×6 y delta 4).
- `boardScore(game: BoardGame, elapsedMs: number, misses: number, difficulty?: GameDifficulty): number`
- Todas las funciones generadoras aceptan `(random?: () => number, difficulty?: GameDifficulty)` o semilla:
  - `orderBoard(random, difficulty)`
  - `targets(random, difficulty)` (incluye parámetros de movimiento determinista para los últimos 3 en Difícil)
  - `inkWords(random, difficulty)` (incluye `wordId`, `word`, `ink`, `hex`, `rule: "ink" | "word"`)
  - `memoryCards(random, difficulty)` (6 o 8 pares de `SYMBOLS`)
  - `oddBoards(random, difficulty)` (6 o 8 niveles; en Difícil termina en `size: 6, delta: 4`)

## 5. Contratos de UI

### `GameConfig.tsx`
- Props: `{ game: GameKind; difficulty: GameDifficulty; initialStep?: "game" | "difficulty"; onChangeGame: (g: GameKind) => void; onChangeDifficulty: (d: GameDifficulty) => void; onDone: () => void }`.
- Dentro de la misma tarjeta/hoja modal:
  - Paso `"game"`: pestañas `Clásicos` / `Para los más valientes` + `CoverFlow` de juegos. Si el juego es clásico, botón primario `Elegir dificultad` que transiciona suavemente al paso `"difficulty"`; si es de azar, botón primario `Listo` que llama `onDone`.
  - Paso `"difficulty"`: cabecera con botón volver (`Cambiar juego`), `CoverFlow` con portadas `Normal` y `Difícil` (describiendo las reglas de ese juego en cada nivel), y botón primario `Listo` que llama `onDone`.

### `Ronda.tsx`
- Junto a `RecargoPicker`, botón `Nivel` (`Normal` o `Difícil`, deshabilitado en juegos de azar) que abre la hoja en `initialStep="difficulty"`.
- En el banner del juego elegido (visible para anfitrión e invitados), insignia con el nivel (`Normal` o `Difícil`) y descripción acorde al nivel.
- Para juegos clásicos, botón `Practicar` (habilitado una vez por `(billId, readyKey, game, difficulty)`, cambia a `Práctica usada` tras utilizarse).
