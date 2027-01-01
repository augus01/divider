# Research: Monto fijo de recargo, ruleta y cara o sello en minijuegos

**Feature**: `002-minijuegos-monto-ruleta-moneda`  
**Date**: 2026-12-30

## Decision 1: Determinación en servidor para juegos de azar sincronizados

- **Decision**: Sortear el ganador de `ruleta` dentro de la RPC `create_game_round` y resolver el lanzamiento de `moneda` dentro de una nueva RPC `flip_round_coin(p_round_id, p_choice)`, ambos usando `pg_catalog.random()` en PostgreSQL y guardando el resultado en `public.game_rounds`.
- **Rationale**: Todos los integrantes acceden desde dispositivos independientes mediante polling a `game_rounds`. Si el azar ocurriera en el cliente, distintos teléfonos podrían ver ganadores distintos o alguien podría recargar hasta ganar. Al resolverlo una sola vez en Postgres dentro de una transacción con bloqueo de fila (`for update` en `flip_round_coin`), el resultado es uniforme, inmutable, idempotente e idéntico en todos los dispositivos.
- **Alternatives considered**:
  - Usar una semilla compartida en el cliente derivada de `round.id`: haría predecible el ganador de `moneda` antes de elegir Cara o Sello (porque `round.id` ya existe cuando el retador elige).
  - Reutilizar `game_scores` codificando Cara/Sello como milisegundos: rompe semántica de puntajes, requiere hackear `score_ms` y ensucia la tabla general.

## Decision 2: Compatibilidad hacia atrás en `create_game_round` y `game_rounds`

- **Decision**: Agregar columnas opcionales (`castigo_amount`, `target_user_id`, `coin_choice`, `coin_result`) a `public.game_rounds`, ampliar los constraints `game` y `castigo_kind`, y reemplazar `create_game_round` con parámetros nuevos al final con `default null` (`p_castigo_amount integer default null`, `p_target_user_id text default null`).
- **Rationale**: Las rondas históricas de la base de datos no requieren migración de datos ni pierden validez. Además, las llamadas existentes (incluyendo pruebas E2E existentes que invocan `create_game_round` con 4 parámetros) siguen funcionando sin romperse.
- **Alternatives considered**:
  - Crear tablas separadas (`roulette_rounds`, `coin_rounds`): duplicaría lógica de `latestCompletedRound`, RLS, polling en `loadRoundResults`, historial en `Standings` y protección de cierre en `useSalida`.

## Decision 3: Base de cálculo (`owed` vs `totals` con propina) e invariante de suma cero

- **Decision**: Extender `computeRoundSurcharge(board, round, owed, totals = owed)` para conservar el comportamiento exacto de `recargo` porcentual sobre `owed`, mientras que `monto` (tope de descuento), `ruleta` y `moneda` operan sobre `totals` (`owed + tips`, es decir `closingAmounts`). Todos los repartos producen una instancia de `RoundSurcharge` (`losers` con `extra`, `others` con `discount`) donde `sum(extra) === sum(discount)` y ningún monto final es negativo.
- **Rationale**: El usuario confirmó que en «Ruleta» y «Cara o sello» no pagar significa quedar literalmente en `$0` (cubriendo consumo y propina). Reutilizar `RoundSurcharge` y `applyRoundSurcharge` permite que `tableView`, `Resumen`, `ConfirmSheet`, `Settlement` y `close_bill` funcionen sin bifurcaciones especiales ni riesgo de descuadrar la cuenta.
- **Alternatives considered**:
  - Aplicar Ruleta o Cara o sello solo sobre `owed` (sin propina): dejaría al ganador pagando su propina (ej. `$1.000` en vez de `$0`), contradiciendo «uno no paga» y la aclaración del usuario.

## Decision 4: Desglose modular para cumplir límite de 300 líneas efectivas (`oxlint`)

- **Decision**: Extraer el cálculo de ajustes de ronda a `src/features/minijuegos/domain/payout.ts`, el selector de retador a `src/features/minijuegos/components/TargetPicker.tsx`, las pantallas de los juegos nuevos a `src/features/minijuegos/components/RuletaGame.tsx` y `MonedaGame.tsx`, y los paneles de resultado de rondas a `src/features/minijuegos/components/RoundOutcome.tsx`.
- **Rationale**: `games.ts` (259 líneas), `Reflejos.tsx` (306 líneas) y `Ranking.tsx` (260 líneas) ya estaban cerca del límite estricto de 300 líneas efectivas impuesto por `.oxlintrc.json`. Separar responsabilidades por cohesión mantiene todos los archivos holgadamente bajo el límite y mejora la legibilidad y testeabilidad.
- **Alternatives considered**:
  - Agregar los nuevos flujos dentro de `Reflejos.tsx`, `Ranking.tsx` y `games.ts`: fallaría `npm run lint` (`max-lines`).

## Decision 5: Sincronización de observación en vivo para «Cara o sello»

- **Decision**: Reutilizar `lobby_presence.draft` para sincronizar en vivo `amount` y `target` antes de iniciar, y durante una ronda activa de `moneda` sin resolver (`coin_result == null`), refrescar `loadRoundResults` cada 1,5 segundos en la pantalla del juego para que quienes observan vean el lanzamiento casi al instante.
- **Rationale**: Respeta ADR 02 (solo `api/` habla con el servidor, sin nuevas dependencias ni websockets externos) y ofrece respuesta ágil en el teléfono de quienes observan sin sobrecargar el polling normal de 4 segundos en otras pantallas.
- **Alternatives considered**:
  - Mantener polling fijo de 4 segundos durante la espera de moneda: se siente lento cuando todos miran el teléfono esperando el lanzamiento.
