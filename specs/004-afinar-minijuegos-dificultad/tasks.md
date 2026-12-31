# Tasks: Afinar minijuegos y nivel Difícil

**Input**: Design documents from `specs/004-afinar-minijuegos-dificultad/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/minigames.md`, `quickstart.md`

## Phase 1: Setup & Foundational (Blocking Prerequisites)

**Purpose**: Base de datos, límites de peticiones en la API, PRNG determinista y tipos/rangos compartidos por nivel.

- [X] T001 Crear la migración `migrations/20261230150000_minigames_difficulty_and_seeds.sql` siguiendo `contracts/minigames.md` y las restricciones de `data-model.md` para `GameRound.id`, `GameRound.bill_id`, `GameRound.game`, `GameRound.difficulty`, `GameRound.castigo_kind`, `GameRound.castigo_pct`, `GameRound.castigo_amount`, `GameRound.target_user_id`, `GameRound.coin_choice`, `GameRound.coin_result`, `GameRound.player_ids`, `GameRound.created_by`, `GameRound.created_at`, `GameScore.round_id`, `GameScore.bill_id`, `GameScore.user_id`, `GameScore.score_ms`, `GameScore.created_at`, `GuestRateLimit.action`, `GuestRateLimit.subject`, `GuestRateLimit.minute` y `GuestRateLimit.attempts`
- [X] T002 [P] Actualizar `server/auth/backend.ts` y `server/data.ts` para incorporar `"flip_round_coin"` en `procedures` y aplicar `consumeRateLimit(config, "game", rateSubject(req))` en `rpc/create_game_round`, `rpc/submit_game_score` y `rpc/flip_round_coin` conforme a `data-model.md` (`GuestRateLimit.action`, `GuestRateLimit.subject`, `GuestRateLimit.attempts`) y `contracts/minigames.md`
- [X] T003 [P] Agregar pruebas de límite de peticiones `game` para `create_game_round`, `submit_game_score` y `flip_round_coin` en `server/handler.test.ts`
- [X] T004 [P] Implementar `GameDifficulty`, `scoreRange`, `roundDifficulty`, rangos `min`/`max` por nivel en `GAMES`, `plausible` y `computeLeaderboard` en `src/features/minijuegos/domain/games.ts` respetando `data-model.md` (`GameRound.difficulty`, `GameScore.score_ms`)
- [X] T005 [P] Actualizar `src/features/minijuegos/api/rounds.ts` y `src/features/minijuegos/api/rounds.test.ts` para enviar `p_difficulty` en `createRound` según `contracts/minigames.md`
- [X] T006 [P] Crear el hook `src/features/minijuegos/hooks/useReducedMotion.ts` para respetar `prefers-reduced-motion: reduce`

**Checkpoint**: Migración, límite de peticiones en API, tipos de dificultad y rangos por nivel listos.

---

## Phase 2: User Story 1 - Mismo tablero determinista por ronda para toda la sala (Priority: P1)

**Goal**: Garantizar que todos los jugadores de una misma ronda reciban exactamente el mismo tablero, secuencia, objetivo o espera derivados de `round.id`.

**Independent Test**: Evaluar `createRng`, `reflejosTrial`, `pulsoConfig`, `orderBoard`, `targets`, `inkWords`, `memoryCards` y `oddBoards` con la misma semilla dos veces y con semillas distintas, verificando determinismo 100% y variación entre rondas.

- [X] T007 [P] [US1] Crear el PRNG determinista `createRng` en `src/features/minijuegos/domain/seed.ts` (FNV-1a + Mulberry32) basado en `GameRound.id` (`data-model.md`)
- [X] T008 [P] [US1] Crear pruebas de determinismo y dispersión de semillas en `src/features/minijuegos/domain/seed.test.ts`
- [X] T009 [US1] Integrar semillas deterministas en `src/features/minijuegos/domain/timing.ts` y `src/features/minijuegos/domain/boards.ts` para los 8 minijuegos clásicos

**Checkpoint**: Los 8 minijuegos clásicos producen desafíos 100% deterministas a partir de una semilla de ronda.

---

## Phase 3: User Story 2 - Selector de nivel Normal o Difícil en el lobby con transición en la misma tarjeta (Priority: P1)

**Goal**: Permitir al anfitrión elegir Normal o Difícil con transición dentro de la misma tarjeta hacia un carrusel `CoverFlow` igual al de juegos y desde el botón de nivel junto al recargo, sincronizado en vivo para toda la sala y visible en juego, cuenta regresiva y ranking.

**Independent Test**: Elegir un juego clásico en el lobby, avanzar dentro de la misma hoja al carrusel de dificultad, elegir Difícil, verificar acceso directo junto al recargo, comprobar que un invitado ve `Difícil` en vivo antes de marcar listo y confirmar que la ronda creada persiste `difficulty = 'dificil'`.

- [X] T010 [P] [US2] Actualizar `src/features/minijuegos/hooks/useRound.ts` para incluir `DraftConfig.difficulty` (`data-model.md`: `DraftConfig.game`, `DraftConfig.difficulty`, `DraftConfig.kind`, `DraftConfig.pct`, `DraftConfig.amount`, `DraftConfig.target`, `DraftConfig.ts`), sincronizarlo en `lobby_presence` y pasarlo a `createRound`
- [X] T011 [P] [US2] Agregar portadas `Normal` y `Difícil`, arte de señal falsa y estilos de colores en `src/features/minijuegos/components/GameCover.tsx`
- [X] T012 [US2] Implementar la transición de 2 pasos dentro de la misma tarjeta (paso juego → paso dificultad con `CoverFlow` y botón volver) en `src/features/minijuegos/components/GameConfig.tsx`
- [X] T013 [US2] Actualizar `src/features/minijuegos/screens/Ronda.tsx` para mostrar el botón `Nivel` junto a `RecargoPicker`, la insignia y descripción por nivel visibles para todos en el banner, y abrir la hoja directamente en dificultad al tocar `Nivel`
- [X] T014 [P] [US2] Mostrar la insignia/etiqueta de nivel en `src/features/minijuegos/components/Countdown.tsx`, `src/features/minijuegos/screens/Ranking.tsx` y `src/features/minijuegos/components/Standings.tsx`

**Checkpoint**: El nivel Normal / Difícil se configura en la misma card con carrusel, aparece junto al recargo, se sincroniza en vivo y se refleja en todo el flujo de ronda y ranking.

---

## Phase 4: User Story 3 - Reglas afinadas y nivel Difícil para los 8 minijuegos clásicos (Priority: P1)

**Goal**: Implementar todas las reglas de Normal y Difícil de los 8 juegos, sus penalizaciones, accesibilidad (daltonismo y movimiento reducido) y validación completa de rangos de puntaje.

**Independent Test**: Jugar y probar con tests unitarios cada uno de los 8 juegos en Normal y Difícil verificando mecánicas, penalizaciones, rangos de puntaje y paridad TS/SQL.

- [X] T015 [P] [US3] Implementar la lógica pura de Reflejos (+300 ms por adelantarse/señal falsa en ambos niveles, espera 1,5–6 s y señal falsa determinista en Difícil), Pulso (objetivo 4–9 s determinista y reloj oculto a 0,5 s en Difícil) y Latido grupal (aceleración a mitad y desfase contra calendario acelerado) en `src/features/minijuegos/domain/timing.ts`
- [X] T016 [P] [US3] Implementar reglas Normal y Difícil en `src/features/minijuegos/domain/boards.ts`: Puntería (timeout 1,2 s, últimos 3 con trayectoria determinista), Orden (16 números en Difícil), Colores (12 palabras, cambio de regla a mitad, tintas aptas para daltonismo), Memoria (+500 ms por error en ambos niveles, 8 pares con 8 formas en Difícil, vistazo 400 ms) y El distinto (8 tableros hasta 6×6 y delta 4 en Difícil)
- [X] T017 [P] [US3] Actualizar textos e instrucciones por juego y dificultad (en español de Chile, tuteo, mayúscula inicial, sin emojis ni exclamaciones) en `src/features/minijuegos/domain/gameCopy.ts`
- [X] T018 [P] [US3] Actualizar `src/features/minijuegos/hooks/useBoard.ts` para soportar `seed`, `difficulty`, refs seguros de `step`/`misses` y `missAndAdvance` (para expiración de blanco en Puntería)
- [X] T019 [P] [US3] Actualizar los 5 componentes de tablero: `src/features/minijuegos/components/boards/Board.tsx`, `Punteria.tsx` (blancos más chicos, expiración 1,2 s, movimiento de últimos 3 respetando `useReducedMotion`), `Orden.tsx` (16→1 en 4×4), `Colores.tsx` (aviso de cambio de regla en pantalla), `Memoria.tsx` (+500 ms por error en ambos niveles, 8 formas SVG, vistazo 400 ms, 4×4) y `Distinto.tsx` (8 tableros hasta 6×6)
- [X] T020 [US3] Crear el motor compartido `src/features/minijuegos/components/SkillGame.tsx` integrando Reflejos (penalización +300 ms, señal falsa accesible con ícono y texto), Pulso (objetivo variable y reloj a 0,5 s), Latido (aceleración y apagado visual en últimos 3 toques con soporte `prefers-reduced-motion`) y los 5 tableros; refactorizar `src/features/minijuegos/screens/Reflejos.tsx` para usar `SkillGame`
- [X] T021 [P] [US3] Actualizar `src/app/index.css` con estilos para transición del carrusel de dificultad, botón/insignia de nivel, señal falsa de Reflejos, aviso de cambio de regla en Colores, blancos chicos en Puntería, cuadrículas 4×4 y 6×6 responsivas sin desborde y reglas `@media (prefers-reduced-motion: reduce)`
- [X] T022 [P] [US3] Agregar pruebas unitarias exhaustivas de semillas, reglas, daltonismo y puntajes por nivel (incluyendo paridad TS/SQL de `GameScore.score_ms`) en `src/features/minijuegos/domain/games.test.ts`, `src/features/minijuegos/domain/timing.test.ts` y `src/features/minijuegos/domain/boards.test.ts`

**Checkpoint**: Los 8 juegos clásicos funcionan en Normal y Difícil con semillas deterministas, penalizaciones, accesibilidad y tests unitarios completos.

---

## Phase 5: User Story 4 - Práctica única antes de la ronda (Priority: P2)

**Goal**: Permitir que cada integrante pruebe una vez el juego clásico y nivel seleccionados antes de la ronda sin guardar puntaje ni afectar el ranking, cerrándose si el anfitrión inicia la partida.

**Independent Test**: Tocar «Practicar» en el lobby, completar la partida de prueba comprobando que no guarda en BD y que al volver el botón queda como «Práctica usada», y verificar que cambiar de juego o dificultad habilita práctica para la nueva combinación.

- [X] T023 [P] [US4] Crear utilidades de seguimiento de práctica única en `src/features/minijuegos/domain/practice.ts` y pruebas en `src/features/minijuegos/domain/practice.test.ts` siguiendo `data-model.md` (`PracticeAttempt.key`)
- [X] T024 [US4] Integrar el botón «Practicar» / «Práctica usada» y el modo práctica con `SkillGame` en `src/features/minijuegos/screens/Ronda.tsx`, ocultándolo en juegos de azar y cerrándolo automáticamente si llega una ronda real

**Checkpoint**: Práctica única disponible antes de la ronda para anfitrión e invitados sin contaminar puntajes reales.

---

## Phase 6: User Story 5 - Landing actualizada con los 10 minijuegos y recargo en monto fijo (Priority: P3)

**Goal**: Actualizar la página de inicio para reflejar los 10 juegos vigentes (incluidos Ruleta y Cara o sello), los niveles Normal y Difícil, la práctica previa y el recargo en monto fijo.

**Independent Test**: Renderizar `Home` en pruebas unitarias y verificar la presencia de los 10 juegos, niveles, práctica, porcentaje 5–20% y recargo en monto fijo.

- [X] T025 [P] [US5] Actualizar la sección de minijuegos y apuestas en `src/features/inicio/screens/Home.tsx`
- [X] T026 [P] [US5] Actualizar y ampliar las pruebas de contenido en `src/features/inicio/screens/Home.test.ts`

**Checkpoint**: La landing refleja fielmente los 10 juegos y todas las modalidades de recargo y dificultad.

---

## Phase 7: Polish, E2E & Verification

**Purpose**: Cobertura E2E completa, verificación de migración SQL, lint/tipos/capas/tests y convergencia final.

- [X] T027 Ampliar `e2e/minigames.spec.ts` para cubrir la transición juego→dificultad en la misma card, sincronización de nivel Difícil con invitado, práctica única previa, partidas en Difícil (incluyendo tableros 4×4 y 6×6, cambio de regla en Colores, penalizaciones en Reflejos/Memoria, sin desborde en 320 px y movimiento reducido en Puntería) y la landing actualizada
- [X] T028 Ejecutar `npm run check`, `npm run build`, `aws amplifygen3 local db lint --level error --fail-on error` y `npm run test:e2e`, corrigiendo cualquier hallazgo hasta dejar todo en verde
- [X] T029 Ejecutar `/speckit-converge` contra `spec.md`, `plan.md` y `tasks.md` verificando cumplimiento total sin hallazgos pendientes

## Dependencies & Execution Order

- **Phase 1 (Foundational)** bloquea las historias de usuario porque define la migración SQL, los tipos `GameDifficulty` y los rangos por nivel.
- **Phase 2 (US1)**, **Phase 3 (US2)** y **Phase 4 (US3)** son todas P1 y se complementan: `seed.ts` (US1) alimenta `timing.ts` y `boards.ts` (US3), y `SkillGame.tsx` (US3) sirve de base a `Ronda.tsx` (US4).
- **Phase 5 (US4)** depende de `SkillGame.tsx` (T020) y `Ronda.tsx` (T013).
- **Phase 6 (US5)** es independiente y puede ejecutarse en paralelo con Phases 2–5.
- **Phase 7 (Polish)** se ejecuta al completar todas las historias.

## Implementation Strategy

1. Completar Phase 1 (migración, rate limits, `games.ts`, `rounds.ts`, `useReducedMotion.ts`).
2. Completar Phase 2 + Phase 4 dominio (`seed.ts`, `timing.ts`, `boards.ts`, `gameCopy.ts`, `useBoard.ts`) junto con sus pruebas unitarias.
3. Completar Phase 3 + Phase 4 UI (`GameCover.tsx`, `GameConfig.tsx`, `boards/*`, `SkillGame.tsx`, `Reflejos.tsx`, `Ronda.tsx`, `Countdown.tsx`, `Ranking.tsx`, `Standings.tsx`, `index.css`).
4. Completar Phase 5 (Práctica) y Phase 6 (Landing).
5. Ejecutar Phase 7 (E2E, `npm run check`, `db lint`, `npm run test:e2e` y `/speckit-converge`).
