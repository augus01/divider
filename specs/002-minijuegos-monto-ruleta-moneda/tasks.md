---

description: "Lista de tareas para monto fijo de recargo, ruleta y cara o sello en minijuegos"
---

# Tasks: Monto fijo de recargo, ruleta y cara o sello en minijuegos

**Input**: Documentos de diseño en `specs/002-minijuegos-monto-ruleta-moneda/`  
**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/minigames.md](./contracts/minigames.md)

**Tests**: Se incluyen pruebas unitarias de dominio, API y salida (ADR 03) más pruebas E2E de flujo completo en Playwright (SC-004).

**Organization**: Las tareas se agrupan por fase base y por historia de usuario (US1–US4) para permitir implementación y verificación incremental.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Puede ejecutarse en paralelo (archivos distintos, sin dependencia en tareas pendientes)
- **[Story]**: Historia de usuario asociada (`US1`, `US2`, `US3`, `US4`)
- Cada tarea indica rutas exactas de archivo

## Phase 1: Setup (Migración y contratos de base de datos)

**Purpose**: Preparar el esquema PostgreSQL y las RPCs que habilitan monto fijo, ruleta y cara o sello manteniendo compatibilidad con rondas existentes.

- [X] T001 Crear la migración `migrations/20261230130000_minigames_fixed_roulette_coin.sql` ampliando `public.game_rounds` y las RPCs `create_game_round`, `flip_round_coin` y `submit_game_score` según `contracts/minigames.md` y las restricciones de `data-model.md` para `GameRound.id`, `GameRound.bill_id`, `GameRound.game`, `GameRound.castigo_kind`, `GameRound.castigo_pct`, `GameRound.castigo_amount`, `GameRound.player_ids`, `GameRound.target_user_id`, `GameRound.coin_choice`, `GameRound.coin_result`, `GameRound.created_by` y `GameRound.created_at`

---

## Phase 2: Foundational (Dominio base, API y estado compartido de minijuegos)

**Purpose**: Establecer los tipos compartidos, el motor puro de cálculos (`payout.ts`), el cliente API y el hook `useRound` sobre los que se construyen todas las historias.

- [X] T002 Actualizar tipos, catálogo de 10 juegos, helpers de azar/elegibilidad, `computeLeaderboard`, `latestCompletedRound` y `computeTableLeaderboard` en `src/features/minijuegos/domain/games.ts` siguiendo `data-model.md` (`GameRound.game`, `GameRound.castigo_kind`, `GameRound.castigo_pct`, `GameRound.castigo_amount`, `GameRound.player_ids`, `GameRound.target_user_id`, `GameRound.coin_choice`, `GameRound.coin_result`) y re-exportar ajustes desde `src/features/minijuegos/index.ts`
- [X] T003 Crear el módulo puro `src/features/minijuegos/domain/payout.ts` con `computeRoundSurcharge` y `applyRoundSurcharge` para recargo porcentual, recargo por monto fijo con división equitativa en empate, ruleta (ganador `$0` con propina y reparto en partes iguales) y cara o sello (gana `$0` o pierde doble topado a capacidad de los demás), respetando `data-model.md` (`RoundSurcharge.extra`, `RoundSurcharge.each`, `RoundSurcharge.losers`, `RoundSurcharge.others`)
- [X] T004 [P] Actualizar `src/features/minijuegos/api/rounds.ts` (ampliar `createRound` y agregar `flipRoundCoin` según `contracts/minigames.md`) y `src/features/minijuegos/hooks/useRound.ts` (extender `DraftConfig` conforme a `data-model.md` para `DraftConfig.game`, `DraftConfig.kind`, `DraftConfig.pct`, `DraftConfig.amount`, `DraftConfig.target`, `DraftConfig.ts`; exponer `flipCoin` y polling rápido mientras espera lanzamiento de moneda)
- [X] T005 [P] Actualizar portadas/paletas de `ruleta` y `moneda` en `src/features/minijuegos/components/GameCover.tsx` y textos de fase en `src/features/minijuegos/domain/gameCopy.ts` en español de Chile sin emojis ni exclamaciones

**Checkpoint**: Base de datos, dominio puro, cliente RPC, hook y catálogo de 10 juegos listos.

---

## Phase 3: User Story 1 - Recargo con monto fijo además de porcentaje (Priority: P1)

**Goal**: Permitir al anfitrión configurar recargo por monto fijo (sugerencias o valor libre), sincronizarlo en vivo en el lobby y aplicarlo con división entre empatados y conservación del total.

**Independent Test**: En el lobby con un juego competitivo, elegir monto fijo (ej. `$3.000`), verificar que todos ven el monto en vivo, completar la ronda (incluyendo caso de empate en último lugar) y validar que el ajuste suma cero y conserva el total.

### Tests for User Story 1

- [X] T006 [P] [US1] Agregar pruebas unitarias de recargo por monto fijo (único último, empate dividido con pesos sobrantes, tope por capacidad de descuento y validación de `GameRound.castigo_amount` de `data-model.md`) en `src/features/minijuegos/domain/payout.test.ts`
- [X] T007 [P] [US1] Agregar pruebas unitarias de `createRound` con monto fijo y `flipRoundCoin` en `src/features/minijuegos/api/rounds.test.ts`

### Implementation for User Story 1

- [X] T008 [US1] Actualizar `src/features/minijuegos/components/RecargoPicker.tsx` para ofrecer `Sin recargo`, `Porcentaje` y `Monto fijo` (atajos rápidos y campo numérico en moneda de la salida validando `GameRound.castigo_amount` de `data-model.md` y respetando estado deshabilitado con etiqueta propia para juegos sin recargo)
- [X] T009 [US1] Integrar la visualización en vivo de monto fijo, validación de monto válido antes de iniciar y etiquetas de `RecargoPicker` en `src/features/minijuegos/screens/Ronda.tsx` y el encabezado del juego en `src/features/minijuegos/screens/Reflejos.tsx`

**Checkpoint**: User Story 1 completa y verificable con pruebas unitarias y en lobby/juego.

---

## Phase 4: User Story 2 - Minijuego «Ruleta» donde uno no paga (Priority: P1)

**Goal**: Incorporar «Ruleta» al carrusel y pantalla de juego con mínimo 2 jugadores, sorteo inmutable en servidor, ruleta SVG animada sincronizada y reparto equitativo de consumo más propina del ganador entre los demás.

**Independent Test**: Con 2+ jugadores en sala, elegir «Ruleta», confirmar «Estoy listo», iniciar y verificar que ambos teléfonos ven la ruleta caer en el mismo ganador (también tras recargar) y el resumen deja al ganador en `$0` repartiendo su total en partes iguales.

### Tests for User Story 2

- [X] T010 [P] [US2] Agregar pruebas unitarias de `ruleta` (sorteo ganador en `$0` con consumo y propina, reparto equitativo con pesos sobrantes, ganador con `$0`, menos de 2 jugadores, tabla general sin contaminar `avgScoreMs`) en `src/features/minijuegos/domain/payout.test.ts` y `src/features/minijuegos/domain/games.test.ts`

### Implementation for User Story 2

- [X] T011 [P] [US2] Crear el componente `src/features/minijuegos/components/RuletaGame.tsx` con ruleta SVG por participante, animación sincronizada hacia `GameRound.target_user_id` (`data-model.md`), soporte `prefers-reduced-motion` y acciones hacia resultado y resumen
- [X] T012 [US2] Integrar las reglas de mínimo 2 jugadores en sala y badge «Uno no paga» para `ruleta` en `src/features/minijuegos/screens/Ronda.tsx`
- [X] T013 [US2] Despachar rondas de `ruleta` hacia `RuletaGame` en `src/features/minijuegos/screens/Reflejos.tsx` usando `GameRound.target_user_id` (`data-model.md`)

**Checkpoint**: User Story 2 completa y sincronizada entre dispositivos.

---

## Phase 5: User Story 3 - Minijuego «Cara o sello» donde no pagas o pagas doble (Priority: P1)

**Goal**: Incorporar «Cara o sello» con selección de retador en el lobby, confirmación «Estoy listo» de toda la sala, lanzamiento inmutable solo por el retador mientras los demás observan en vivo, y ajuste `$0` o doble topado a capacidad de los demás.

**Independent Test**: Con 2+ jugadores en sala, elegir «Cara o sello» y designar retador, confirmar «Estoy listo» en toda la sala, verificar que el invitado observa mientras el retador elige Cara o Sello, y confirmar resultado idéntico tras animación/recarga y montos exactos en Resumen.

### Tests for User Story 3

- [X] T014 [P] [US3] Agregar pruebas unitarias de `moneda` (ronda sin lanzar no reemplaza anterior, acierto → `$0` repartido en partes iguales, fallo → doble o tope absorbible repartido como descuento equitativo, invariante suma cero y no negativos) en `src/features/minijuegos/domain/payout.test.ts` y `src/features/minijuegos/domain/games.test.ts`

### Implementation for User Story 3

- [X] T015 [P] [US3] Crear el componente `src/features/minijuegos/components/TargetPicker.tsx` para que el anfitrión elija en un sheet qué jugador conectado en sala se la juega en «Cara o sello»
- [X] T016 [P] [US3] Crear el componente `src/features/minijuegos/components/MonedaGame.tsx` con selección Cara/Sello exclusiva del retador, vista de observación en vivo para los demás, manejo de error con reintento y animación de moneda 3D sincronizada
- [X] T017 [US3] Integrar `TargetPicker`, fallback si el retador sale de la sala, badge «[Nombre] no paga o paga doble» y envío de `target` al iniciar en `src/features/minijuegos/screens/Ronda.tsx`
- [X] T018 [US3] Despachar rondas de `moneda` hacia `MonedaGame` en `src/features/minijuegos/screens/Reflejos.tsx` consumiendo `GameRound.target_user_id`, `GameRound.coin_choice` y `GameRound.coin_result` (`data-model.md`)

**Checkpoint**: User Story 3 completa con sincronización en vivo y lanzamiento idempotente.

---

## Phase 6: User Story 4 - Integración en historial, ranking, resumen y cierre (Priority: P2)

**Goal**: Reflejar coherentemente recargo fijo, Ruleta y Cara o sello en el ranking, historial de rondas, Resumen de la salida y cierre de cuenta sin superar el límite de 300 líneas por archivo.

**Independent Test**: Mezclar rondas competitivas con monto fijo, Ruleta y Cara o sello en una salida y verificar historial sin «ms» falsos, desglose correcto en Resumen y montos guardados idénticos al cerrar.

### Tests for User Story 4

- [X] T019 [P] [US4] Ampliar pruebas de integración de `tableView` y `amountsToPay` con monto fijo, Ruleta (con propina → `$0`) y Cara o sello (gana, pierde y pendiente) en `src/features/salida/domain/tableView.test.ts`

### Implementation for User Story 4

- [X] T020 [P] [US4] Crear `src/features/minijuegos/components/RoundOutcome.tsx` para renderizar los resultados y desgloses de recargo porcentual, monto fijo, Ruleta y Cara o sello en la pantalla de Ranking
- [X] T021 [US4] Actualizar `src/features/minijuegos/screens/Ranking.tsx` para usar `closingAmounts` como base de totales, delegar tarjetas de resultado a `RoundOutcome` y manejar rondas de azar y monto fijo (manteniendo `< 300` líneas efectivas)
- [X] T022 [P] [US4] Actualizar `src/features/minijuegos/components/Standings.tsx` para formatear el historial de rondas de `ruleta` y `moneda` sin milisegundos falsos
- [X] T023 [US4] Actualizar `src/features/salida/domain/tableView.ts` (pasar `closingAmounts` a `computeRoundSurcharge` y soportar `breakdownOf` cuando `owed === 0` con ajuste de juego) y `src/features/salida/components/EveryoneOwes.tsx` (mostrar monto si hay ajuste de juego o `finalOf > 0`)

**Checkpoint**: Todas las pantallas y cálculos de salida reflejan de extremo a extremo los tres cambios.

---

## Phase 7: Polish, Estilos y Verificación End-to-End

**Purpose**: Estilos visuales responsivos y accesibles, pruebas E2E completas en Playwright y validación final con `npm run check` y `npm run build`.

- [X] T024 Agregar estilos responsivos y accesibles (incluyendo `prefers-reduced-motion`) para el campo de monto fijo, la ruleta SVG y la moneda 3D en `src/app/index.css`
- [X] T025 Actualizar y ampliar `e2e/minigames.spec.ts` (carrusel de 10 juegos, selector de recargo por monto fijo, partida completa de Ruleta con 2 integrantes hasta Resumen/cierre y partida completa de Cara o sello con 2 integrantes observando hasta Resumen/cierre)
- [ ] T026 Ejecutar `npm run check`, `npm run build` y `npm run test:e2e` (verificando migración aplicada) conforme a `quickstart.md` y corregir cualquier incidencia antes de cerrar (`npm run check` y `npm run build` aprobados; `npm run test:e2e` y `local db lint` pendientes de iniciar Docker / `aws amplifygen3 local run`)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup / Migration)**: Sin dependencias; define el contrato SQL.
- **Phase 2 (Foundational)**: Depende de Phase 1 (alineación de nombres y constraints); bloquea US1–US4.
- **Phase 3 (US1)**, **Phase 4 (US2)** y **Phase 5 (US3)**: Dependen de Phase 2; sus componentes nuevos (`RecargoPicker`, `RuletaGame`, `TargetPicker`, `MonedaGame`) pueden construirse en paralelo y luego integrarse en `Ronda.tsx` y `Reflejos.tsx`.
- **Phase 6 (US4)**: Depende de Phase 2 y complementa US1–US3 en `Ranking.tsx`, `Standings.tsx` y `salida/`.
- **Phase 7 (Polish & E2E)**: Depende de US1–US4 completas.

### Parallel Opportunities

- En Phase 2: `T004` (`rounds.ts` + `useRound.ts`) y `T005` (`GameCover.tsx` + `gameCopy.ts`) corren en paralelo tras `T002` y `T003`.
- En Phase 3–5: `T006`/`T007`/`T010`/`T014` (pruebas), `T011` (`RuletaGame.tsx`), `T015` (`TargetPicker.tsx`), `T016` (`MonedaGame.tsx`) y `T020` (`RoundOutcome.tsx`) operan en archivos distintos y pueden crearse en paralelo.
- En Phase 6: `T019`, `T020`, `T022` y `T023` tocan archivos independientes.

## Implementation Strategy

### MVP First (User Story 1)

1. Completar Phase 1 (`T001`) y Phase 2 (`T002`–`T005`).
2. Completar Phase 3 (`T006`–`T009`) para habilitar recargo por monto fijo.
3. Continuar con Phase 4 (Ruleta), Phase 5 (Cara o sello), Phase 6 (Integración Ranking/Resumen/Cierre) y Phase 7 (CSS + E2E + `npm run check`).
