# Tasks: Grupos recurrentes, resumen para compartir, observabilidad, juegos en demo y soltar unidades

**Input**: Design documents from `/specs/003-grupos-resumen-cloudwatch-demo/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api-and-rpc.md, quickstart.md

**Tests**: Se incluyen pruebas unitarias (dominio, servidor y contratos) y pruebas E2E Playwright según las reglas del feature (`npm run check` y `npm run test:e2e` en verde).

**Organization**: Las tareas están agrupadas por historia de usuario para permitir implementación y validación independiente de cada incremento.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Ejecutable en paralelo (archivos distintos, sin dependencia de tareas incompletas).
- **[Story]**: Historia de usuario a la que pertenece (`[US1]` a `[US5]`).

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Alineación de constantes de retención y tipos compartidos base.

- [X] T001 [P] Add `GROUP_INACTIVE_DAYS = 90` to `src/shared/retention.ts` per `data-model.md` (`Retention` `'group'` = 90 days) and update `src/shared/retention.test.ts` to assert alignment with SQL `private.retention`
- [X] T002 [P] Add `group_id?: string | null` to `Bill` in `src/features/cuenta/domain/types.ts` per `data-model.md` (`Bill.group_id`)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Migración SQL completa con RLS, guards de demo, retención a 90 días y rate limits, más lista blanca de servidor.

- [X] T003 Create `migrations/20261230160000_groups_and_demo_games.sql` implementing:
  - `public.groups` (`Group.id`, `Group.code`, `Group.name`, `Group.created_by`, `Group.created_at`, `Group.last_activity_at` per `data-model.md`), `public.group_members` (`GroupMember.group_id`, `GroupMember.user_id`, `GroupMember.name`, `GroupMember.joined_at` per `data-model.md`), `public.bills.group_id` (`Bill.group_id` per `data-model.md`), trigger `bills_touch_group_activity`, helper `private.is_group_member` and strict RLS policies;
  - RPCs `create_group`, `join_group`, `create_group_bill`, `get_group_ledger`;
  - Updated `private.retention` (`'group'` = 90 days) and `private.purge_expired()` deleting inactive groups per `data-model.md`;
  - `public.game_scores` composite FK (`GameScore.(bill_id, user_id)` per `data-model.md`) and `public.game_rounds` target guard trigger (`GameRound.target_user_id` per `data-model.md`) plus RPCs `demo_lobby_ready`, `demo_submit_score`, `demo_flip_coin`;
  - Expanded `private.guest_rate_limits` and `take_guest_rate_limit` (`GuestRateLimit.action` per `data-model.md`, adding `'group'` and `'summary'`).
- [X] T004 Update `server/auth/backend.ts` to accept `"group"` and `"summary"` actions in `consumeRateLimit` (`GuestRateLimit.action` per `data-model.md`)
- [X] T005 Update `server/data.ts` to allow `groups` and `group_members` tables, `create_group`, `join_group`, `create_group_bill`, `get_group_ledger`, `flip_round_coin`, `demo_lobby_ready`, `demo_submit_score`, `demo_flip_coin` RPCs, apply `group` and `demo` rate limits, and keep `publicError` safe

**Checkpoint**: Base de datos, RLS, rate limits y rutas `/api/data/*` listos para todas las historias de usuario.

---

## Phase 3: User Story 1 - Grupos recurrentes con creación en un toque y saldo acumulado (Priority: P1)

**Goal**: Crear grupos con nombre en sesión de invitado, sumar integrantes una vez, abrir nuevas salidas en 1 toque visibles en «Mis salidas» sin escanear otro QR, mostrar saldo acumulado neto entre salidas cerradas y reflejar la retención de 90 días en `/privacidad`.

**Independent Test**: Crear «Los del lab», sumar a otro integrante con `#/g/:code`, abrir una salida en 1 toque, comprobar que el otro integrante la ve en «Mis salidas», cerrar dos salidas con pagos parciales, validar el saldo acumulado y verificar `/privacidad`.

### Tests for User Story 1

- [X] T006 [P] [US1] Write unit tests for accumulated pairwise net balances across closed bills (including paid transfers, bidirectional debts and settled groups) in `src/features/grupos/domain/balance.test.ts`
- [X] T007 [P] [US1] Update `src/features/privacidad/privacidad.test.ts` to assert the 90-day inactive group retention notice uses `GROUP_INACTIVE_DAYS`

### Implementation for User Story 1

- [X] T008 [P] [US1] Implement pure group accumulated balance calculator (`computeGroupBalances`, `describeGroupBalances`) using `settleUp` from `@/features/cuenta` in `src/features/grupos/domain/balance.ts`
- [X] T009 [P] [US1] Implement group API client (`fetchMyGroups`, `createGroup`, `joinGroup`, `createGroupBill`, `fetchGroupLedger`) in `src/features/grupos/api/grupos.ts`
- [X] T010 [P] [US1] Update `src/features/privacidad/screens/Privacidad.tsx` to include the 90-day inactive group deletion notice using `GROUP_INACTIVE_DAYS`
- [X] T011 [US1] Implement `useGrupos` and `useGrupo` hooks with loading, error and retry states in `src/features/grupos/hooks/useGrupos.ts` and `src/features/grupos/hooks/useGrupo.ts`
- [X] T012 [P] [US1] Create `NewGroupSheet.tsx` and `GroupsSection.tsx` UI components in `src/features/grupos/components/NewGroupSheet.tsx` and `src/features/grupos/components/GroupsSection.tsx`
- [X] T013 [P] [US1] Create `Grupo.tsx` (members, accumulated balance, one-tap «Nueva salida», invite QR/code, outings list, error with «Reintentar») and `JoinGroup.tsx` (`#/g/:code`) screens in `src/features/grupos/screens/Grupo.tsx` and `src/features/grupos/screens/JoinGroup.tsx`
- [X] T014 [US1] Create public barrel export `src/features/grupos/index.ts` (without exporting screens per ADR 01)
- [X] T015 [US1] Update `src/features/salidas/api/salidas.ts`, `src/features/salidas/hooks/useSalidas.ts` and `src/features/salidas/screens/Salidas.tsx` so group outings appear automatically in «Mis salidas» (even right after one-tap creation) and «Mis salidas» shows the Grupos section
- [X] T016 [US1] Wire routes `#/grupos/:groupId` and `#/g/:code` (with lazy screens) in `src/app/App.tsx`

**Checkpoint**: User Story 1 funcional y verificable de forma independiente.

---

## Phase 4: User Story 2 - Resumen listo para enviar por WhatsApp al cerrar la salida (Priority: P1)

**Goal**: Botón «Compartir resumen» en salidas cerradas con redacción en tono chileno vía Nova Pro en Bedrock, validación numérica estricta con fallback automático a plantilla fija y datos bancarios fuera por defecto (opcionales por casilla).

**Independent Test**: Cerrar una salida con datos bancarios cargados, abrir «Compartir resumen», comprobar texto exacto sin datos bancarios por defecto, activar casilla para incluirlos, y verificar en pruebas unitarias que fallos o montos alterados de Bedrock disparan la plantilla fija.

### Tests for User Story 2

- [X] T017 [P] [US2] Write unit tests for `buildFixedSummary`, `verifySummaryNumbers` (exact match, altered/missing/invented numbers, Chilean currency formatting) and `appendBankDetails` in `src/shared/summary.test.ts`
- [X] T018 [P] [US2] Write server tests for `POST /api/bills/:billId/summary` covering auth/membership, closed-bill check, rate limiting, Bedrock happy path, numeric mismatch fallback, Bedrock error fallback and no bank details sent to Bedrock in `server/summary.test.ts`

### Implementation for User Story 2

- [X] T019 [P] [US2] Implement pure summary types, fixed template, strict numeric verifier and deterministic bank-details formatter in `src/shared/summary.ts`
- [X] T020 [US2] Implement `POST /api/bills/:billId/summary` with RLS-backed closed-bill read, `summary` rate limit, Nova Pro Bedrock Converse call, strict numeric verification + fallback, and EMF token metrics in `server/summary.ts`, and wire route in `server/handler.ts`
- [X] T021 [P] [US2] Implement `requestBillSummary` API client in `src/features/salida/api/summary.ts`
- [X] T022 [US2] Create `ShareSummarySheet.tsx` modal (preview text, unchecked-by-default «Incluir datos para transferir», copy and WhatsApp link, error with «Reintentar») in `src/features/salida/components/ShareSummarySheet.tsx` and wire «Compartir resumen» button on closed bills in `src/features/salida/components/Resumen.tsx`

**Checkpoint**: User Story 2 funcional y verificable de forma independiente.

---

## Phase 5: User Story 3 - Soltar unidades sin ruido visual cuando un ítem con cantidad ya está completo (Priority: P2)

**Goal**: Eliminar el `+` deshabilitado y el «Editar división» de la fila superior cuando un ítem con `qty > 1` ya tiene todas sus unidades tomadas, ofreciendo una acción clara «Soltar» / «Soltar 1» y dejando «Editar división» en el detalle expandido de participantes.

**Independent Test**: En «Limonada ×2» / «Cappuccino ×2» con 2 de 2 unidades tomadas, verificar que aparece «Soltar» (o «Soltar 1» si tengo 2), sin botón `+` deshabilitado ni «Editar división» en la fila principal, y que al soltar se libera la unidad y el anfitrión sigue pudiendo editar la división al expandir «Entre N personas».

### Implementation for User Story 3

- [X] T023 [US3] Refactor multi-unit item controls in `src/features/salida/components/ItemList.tsx` so full items (`remaining === 0`) show «Soltar» (`myShares === 1`) or «Soltar 1» (`myShares > 1`) without a disabled `+`, and move host «Editar división» for multi-unit shared items into the expanded `Entre N personas` section
- [X] T024 [US3] Adjust styles for the expanded host edit action and unit release button in `src/app/index.css` if needed

**Checkpoint**: User Story 3 funcional y verificable de forma independiente.

---

## Phase 6: User Story 4 - Juegos completos con amigos simulados en la salida demo (Priority: P2)

**Goal**: Cata, Benja y Sofi entran al lobby de Juegos y marcan «Listo» solos en salidas demo, envían resultados simulados creíbles en todos los minijuegos (incluidos Ruleta y Cara o sello) y el recargo se aplica igual que en salidas reales; prohibido en salidas reales.

**Independent Test**: Abrir salida demo, entrar a Juegos, esperar a que los 3 simulados queden listos, jugar Reflejos con recargo, Ruleta y Cara o sello con simulado como retador, comprobar recargo en el resumen y confirmar que los RPCs demo de juego son rechazados en salidas reales.

### Tests for User Story 4

- [X] T025 [P] [US4] Write unit tests for simulated score generation ranges across all 8 timed/board games and coin-choice selection in `src/features/minijuegos/domain/demoGames.test.ts`

### Implementation for User Story 4

- [X] T026 [P] [US4] Implement pure simulated demo game planner and human-like score generators (`generateDemoScore`, `pickDemoCoinChoice`, `nextDemoLobbyStep`, `pendingDemoScorers`) in `src/features/minijuegos/domain/demoGames.ts`
- [X] T027 [P] [US4] Add `demoLobbyReady`, `demoSubmitScore` and `demoFlipCoin` RPC callers in `src/features/minijuegos/api/rounds.ts`
- [X] T028 [US4] Implement `useDemoGames` hook (ensures demo members joined, marks Cata/Benja/Sofi ready in lobby with heartbeat, submits simulated scores on active rounds and flips coin when a simulated member is the challenger) in `src/features/minijuegos/hooks/useDemoGames.ts`
- [X] T029 [US4] Wire `useDemoGames` in `src/features/minijuegos/screens/Ronda.tsx`, `src/features/minijuegos/screens/Reflejos.tsx` and `src/features/minijuegos/screens/Ranking.tsx` (passing `isDemo` from `data.bill.is_demo`)

**Checkpoint**: User Story 4 funcional y verificable de forma independiente.

---

## Phase 7: User Story 5 - Métricas de negocio en formato CloudWatch EMF y guía de observabilidad (Priority: P2)

**Goal**: Emitir métricas EMF de negocio desde el servidor (boletas leídas, segundos de lectura, boletas que cuadran sin corregir, tokens de Bedrock y salidas cerradas) con tope estricto de 10 métricas propias, y crear `docs/OBSERVABILIDAD.md` con JSON válidos de dashboard y alarma 5xx.

**Independent Test**: Pruebas unitarias validan líneas EMF emitidas por OCR, resumen y cierre de salida, el conteo `<= 10` métricas propias y la validez sintáctica de los JSON del dashboard y alarma en `docs/OBSERVABILIDAD.md`.

### Tests for User Story 5

- [X] T030 [P] [US5] Write unit tests for EMF serialization, `<= 10` custom metrics cap, and JSON validation of dashboard + 5xx alarm blocks inside `docs/OBSERVABILIDAD.md` in `server/metrics.test.ts`

### Implementation for User Story 5

- [X] T031 [P] [US5] Implement CloudWatch EMF emitter (`emitMetrics`, `METRIC_DEFINITIONS`, `MAX_CUSTOM_METRICS = 10`, `EmfMetricEvent` per `data-model.md`) in `server/metrics.ts`
- [X] T032 [US5] Capture Bedrock Converse `usage` (`inputTokens`, `outputTokens`) in `server/receipts/services.ts` and emit `ReceiptsParsed`, `ReceiptParseSeconds`, `ReceiptsBalancedWithoutEdit`, `BedrockInputTokens` and `BedrockOutputTokens` in `server/receipts/routes.ts`
- [X] T033 [US5] Emit `BillsClosed` metric on successful `rpc/close_bill` in `server/data.ts` and verify `BedrockInputTokens`/`BedrockOutputTokens` emission in `server/summary.ts`
- [X] T034 [P] [US5] Write `docs/OBSERVABILIDAD.md` documenting Amplify Gen 3 runtime logs + EMF extraction, the 6 custom metrics (`<= 10` free-tier budget), ready-to-apply CloudWatch Dashboard JSON (business + `AWS/AmplifyGen3` metrics) and 5xx Alarm JSON (`TreatMissingData: "notBreaching"`)

**Checkpoint**: User Story 5 funcional y verificable de forma independiente.

---

## Phase 8: Polish, E2E Verification & Convergence

**Purpose**: Pruebas E2E completas, estilos pulidos, lint de base de datos, checks completos y preparación de `dev` + PR.

- [X] T035 [P] Update `e2e/demo-and-units.spec.ts` to verify the new «Soltar» / «Soltar 1» unit-release UX (no disabled `+`, no top-row «Editar división», host edit inside expanded details) and demo games flow (lobby ready, Reflejos with surcharge, Ruleta, Cara o sello with simulated target, and rejection on real bills)
- [X] T036 [P] Create `e2e/groups-and-summary.spec.ts` verifying full group flow (create group, join by link, one-tap new bill visible in Mis salidas without new QR, accumulated balance across closed bills, non-member RLS denial) and WhatsApp share summary flow (exact amounts, bank details excluded by default and included on opt-in, closed-bill restriction)
- [X] T037 Add responsive CSS styles for groups, accumulated balance cards and summary modal in `src/app/index.css`
- [X] T038 Run `npm run check`, `npm run build`, `aws amplifygen3 local db lint --level error --fail-on error` and `npm run test:e2e`, fixing any issues until 100% green
- [X] T039 Run convergence check against `spec.md`, `plan.md` and `tasks.md`, confirm `.agents/skills/aws-amplify/` untouched and no AWS mutations, merge local branch into `dev`, push only `dev` and open a single PR to `main` without merging

---

## Dependencies & Execution Order

- **Phase 1 → Phase 2**: Completar constantes compartidas y migración/whitelist antes de las historias de usuario.
- **Phases 3, 4, 5, 6, 7**: Todas dependen de Phase 2 y pueden implementarse en paralelo o en orden de prioridad (`US1` → `US2` → `US3` → `US4` → `US5`).
- **Phase 8**: Depende de todas las historias anteriores para validación E2E integral y entrega.
