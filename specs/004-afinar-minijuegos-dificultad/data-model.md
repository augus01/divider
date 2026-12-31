# Data Model: Afinar minijuegos y nivel Difícil

## Entidades persistentes (PostgreSQL)

### `GameRound` (`public.game_rounds`)

Representa una ronda de minijuego creada por el anfitrión dentro de una salida.

| Campo | Tipo | Nulo | Restricciones |
|---|---|---|---|
| `GameRound.id` | `uuid` | No | PK (`gen_random_uuid()`). Usado como semilla determinista para tableros/tiempos. |
| `GameRound.bill_id` | `uuid` | No | FK a `public.bills(id)` con `on delete cascade`. |
| `GameRound.game` | `text` (`GameKind`) | No | Enum `'reflejos' \| 'pulso' \| 'latido' \| 'punteria' \| 'orden' \| 'colores' \| 'memoria' \| 'distinto' \| 'ruleta' \| 'moneda'`. |
| `GameRound.difficulty` | `text` (`GameDifficulty`) | No | **Nuevo**. Enum `'normal' \| 'dificil'`, default `'normal'`. Forzado a `'normal'` cuando `game in ('ruleta', 'moneda')`. Inmutable una vez creada la ronda. |
| `GameRound.castigo_kind` | `text` (`CastigoKind`) | No | Enum `'none' \| 'recargo' \| 'monto'`. Forzado a `'none'` en `latido`, `ruleta` y `moneda`. |
| `GameRound.castigo_pct` | `integer` | No | Enum `5 \| 10 \| 15 \| 20`, default `10`. |
| `GameRound.castigo_amount` | `integer` | Sí | `null` o entero en `[1, 100000000]`. Obligatorio si `castigo_kind = 'monto'`. |
| `GameRound.target_user_id` | `text` | Sí | FK a `auth."user"(id)`. Usado solo en `ruleta` y `moneda`. |
| `GameRound.coin_choice` | `text` | Sí | `'cara' \| 'sello' \| null`. |
| `GameRound.coin_result` | `text` | Sí | `'cara' \| 'sello' \| null`. |
| `GameRound.player_ids` | `text[]` | Sí | Jugadores presentes en la sala al iniciar la ronda. |
| `GameRound.created_by` | `text` | No | Usuario anfitrión que creó la ronda. |
| `GameRound.created_at` | `timestamptz` | No | Timestamp de creación. |

### `GameScore` (`public.game_scores`)

Puntaje individual de un integrante en una ronda de habilidad o ritmo.

| Campo | Tipo | Nulo | Restricciones |
|---|---|---|---|
| `GameScore.round_id` | `uuid` | No | PK compuesta con `user_id`, FK a `public.game_rounds(id)`. |
| `GameScore.bill_id` | `uuid` | No | FK a `public.bills(id)`. |
| `GameScore.user_id` | `text` | No | PK compuesta con `round_id`, FK a `auth."user"(id)`. |
| `GameScore.score_ms` | `integer` | No | **Actualizado**: `CHECK (score_ms >= 0 and score_ms <= 9000)`. Validado por `(GameRound.game, GameRound.difficulty)` en `submit_game_score` según la tabla de rangos abajo. |
| `GameScore.created_at` | `timestamptz` | No | Timestamp del primer guardado válido (inmutable). |

#### Tabla canónica de rangos válidos (`GameScore.score_ms` por `(game, difficulty)`)

| Juego | Normal (`min..max`) | Difícil (`min..max`) |
|---|---|---|
| `reflejos` | `100..5000` | `100..6000` |
| `pulso` | `0..5000` | `0..9000` |
| `latido` | `0..1000` | `0..1500` |
| `punteria` | `100..5000` | `100..6000` |
| `orden` | `100..5000` | `100..6000` |
| `colores` | `100..5000` | `100..6000` |
| `memoria` | `100..6000` | `100..8000` |
| `distinto` | `100..5000` | `100..8000` |
| `ruleta`, `moneda` | No aceptan puntaje (`0..0`) | No aceptan puntaje (`0..0`) |

### `GuestRateLimit` (`private.guest_rate_limits`)

| Campo | Tipo | Nulo | Restricciones |
|---|---|---|---|
| `GuestRateLimit.action` | `text` | No | **Actualizado**: Enum `'create' \| 'join' \| 'demo' \| 'claim' \| 'game'`. |
| `GuestRateLimit.subject` | `text` | No | Hash SHA-256 hexadecimal de 64 caracteres de la IP cliente. |
| `GuestRateLimit.minute` | `timestamptz` | No | Minuto truncado UTC. |
| `GuestRateLimit.attempts` | `integer` | No | Tope por minuto: `create=10`, `join=15`, `demo=60`, `claim=120`, `game=60`. |

## Entidades efímeras (cliente / lobby)

### `DraftConfig` (`lobby_presence.draft` JSONB)

Objeto JSON sincronizado en vivo entre integrantes de la sala (`pg_column_size(draft) <= 512`).

| Campo | Tipo | Nulo | Restricciones |
|---|---|---|---|
| `DraftConfig.game` | `GameKind` | No | Juego actualmente elegido en el lobby. |
| `DraftConfig.difficulty` | `GameDifficulty` | No | **Nuevo**: `'normal' \| 'dificil'`, default `'normal'`. |
| `DraftConfig.kind` | `CastigoKind` | No | `'none' \| 'recargo' \| 'monto'`. |
| `DraftConfig.pct` | `number` | No | `5 \| 10 \| 15 \| 20`. |
| `DraftConfig.amount` | `number \| null` | Sí | Entero en `[1, 100000000]` o `null`. |
| `DraftConfig.target` | `string \| null` | Sí | `user_id` del retador en `moneda`. |
| `DraftConfig.ts` | `number` | No | Timestamp en ms para resolver última actualización del anfitrión. |

### `PracticeAttempt` (`sessionStorage`)

| Campo | Tipo | Restricciones |
|---|---|---|
| `PracticeAttempt.key` | `string` | `divider:practica:${billId}:${readyKey}:${game}:${difficulty}`. Presencia del valor `"1"` bloquea un segundo intento para la misma combinación. |

## Transiciones de estado relevantes

- **Selector de configuración en el lobby (`GameConfig`)**:
  `Paso 1: Elegir juego` → (si juego clásico + acción continuar) → `Paso 2: Elegir dificultad (Normal/Difícil)` → (volver → Paso 1; listo → cierra hoja). Si juego de azar (`ruleta`/`moneda`) → `Listo` cierra directamente sin paso 2.
- **Modo Práctica**:
  `Disponible` → (usuario toca «Practicar») → `Marcada como usada + Jugando práctica` → (`Termina práctica` muestra resultado sin guardar y permite volver al lobby, o `Host inicia ronda real` cierra práctica y entra a `Countdown`).
- **Reflejos con penalización**:
  `ready` → `wait` → (toque temprano o toque en `decoy` → `falseStarts += 1`, fase `early` mostrando `+300 ms` acumulado, al tocar vuelve a `wait` con espera determinista del siguiente intento) → `go` → (toque → `score = min(max, round(reactionMs + falseStarts * 300))`).
