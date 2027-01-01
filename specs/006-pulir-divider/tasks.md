---

description: "Lista de tareas ordenada por historia de usuario para Pulir Divider"
---

# Tasks: Pulir Divider

**Input**: Design documents from `specs/006-pulir-divider/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/ui-and-loading.md`, `quickstart.md`

**Tests**: Se incluyen pruebas unitarias y E2E explícitamente requeridas por la especificación (presupuesto de carga en frío, lobby demo rápido, resumen sin duplicados, landing en escritorio, estados de error y recorrido completo).

**Organization**: Tareas agrupadas por historia de usuario (US1–US5) para permitir implementación y validación incremental e independiente.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Puede ejecutarse en paralelo (archivos distintos, sin dependencia en curso)
- **[Story]**: Historia de usuario a la que pertenece la tarea (`[US1]`..`[US5]`)

---

## Phase 1: Setup (Base compartida)

**Purpose**: Confirmar línea base limpia y preparar los bloques compartidos que usan varias historias sin duplicar lógica.

- [X] T001 Verificar línea base limpia con `npm run check` en el worktree de `006-pulir-divider`
- [X] T002 [P] Crear componente presentacional `ScreenSkeleton` con variantes por pantalla y `role="status"` en `src/components/ScreenSkeleton.tsx` (per `contracts/ui-and-loading.md` y ADR 01)
- [X] T003 [P] Agregar estilos `.screen-skeleton`, shimmer con soporte `prefers-reduced-motion: reduce`, `.summary-toggle` y `.split-shares-wrap`/`.split-shares-edit` y eliminar la redefinición duplicada de `.field` en `src/app/index.css`

---

## Phase 2: Foundational (Infraestructura transversal de errores y rutas)

**Purpose**: Centralizar parseo puro de rutas y traducción de errores HTTP 401/red que bloquean US1 y US5.

- [X] T004 [P] Crear módulo puro `parseHash`, `skeletonForRoute` y `requiresSessionToRender` en `src/app/routes.ts` siguiendo `data-model.md` (`Route.name`, `Route.billId`, `Route.groupId`, `Route.code`)
- [X] T005 [P] Escribir pruebas unitarias de `parseHash`, `skeletonForRoute` y `requiresSessionToRender` en `src/app/routes.test.ts`
- [X] T006 [P] Actualizar `failureMessage` en `src/shared/errors.ts` para traducir `Failure.status` igual a `401` y mensajes de sesión vencida a `"Tu sesión venció. Recarga la página e intenta de nuevo."` per `data-model.md` (`Failure.status`, `Failure.message`, `Failure.code`)
- [X] T007 [P] Ampliar pruebas unitarias de `failureMessage` (401, sesión vencida, red, límite de monto) en `src/shared/errors.test.ts`
- [X] T008 Corregir enlace `"Ir a mis salidas"` de `#/` a `#/salidas` en `src/components/LoadError.tsx`

**Checkpoint**: Esqueletos, parseo de rutas y traducción de sesión vencida listos para todas las historias.

---

## Phase 3: User Story 1 - Primera carga rápida y sin pantalla de logo girando (Priority: P1) 🎯 MVP

**Goal**: Lanzar sesión, chunk de pantalla según la ruta y precarga de datos en paralelo desde el arranque, mostrar `ScreenSkeleton` en lugar de `LogoLoader`, renderizar `Join`/`JoinGroup` sin esperar sesión y proteger con E2E de presupuesto de tiempo.

**Independent Test**: Abrir `#/b/:billId` y `#/m/:code` en carga en frío; comprobar peticiones paralelas, ausencia de `.logo-loader` y tiempo `< 1500 ms` en `e2e/cold-load.spec.ts`.

- [X] T009 [P] [US1] Deduplicar `checkSession()` en vuelo para compartir la verificación iniciada al arranque en `src/features/cuenta/api/session.ts` per `data-model.md` (In-Flight Prefetch Deduplication)
- [X] T010 [P] [US1] Deduplicar `prefetchTable(billId)` en vuelo y reutilizar su resultado al montar `useTable` en `src/features/cuenta/hooks/useTable.ts` (y cubrir en `src/features/cuenta/hooks/useTable.test.ts`)
- [X] T011 [P] [US1] Deduplicar `prefetchRounds(billId)` en vuelo y reutilizarlo al montar `useRound` en `src/features/minijuegos/hooks/useRound.ts`
- [X] T012 [P] [US1] Deduplicar `prefetchPagos(billId)` en vuelo y reutilizarlo al montar `usePagos` en `src/features/pagos/hooks/usePagos.ts`
- [X] T013 [P] [US1] Agregar caché y `prefetchGroup(groupId)` deduplicado en `src/features/grupos/hooks/useGrupo.ts` y exportarlo en `src/features/grupos/index.ts`
- [X] T014 [US1] Refactorizar `src/app/App.tsx` para iniciar al arranque en paralelo `checkSession`, precarga del chunk exacto según `parseHash()` y precarga de datos de la ruta, no bloquear `Join`/`JoinGroup` por `uid === undefined`, y usar `ScreenSkeleton` en vez de `LogoLoader`
- [X] T015 [P] [US1] Reemplazar `LogoLoader` por `ScreenSkeleton` en pantallas de carga de `src/features/salida/screens/Salida.tsx`, `src/features/salida/screens/Invitar.tsx`, `src/features/boletas/screens/Dividir.tsx` y `src/features/boletas/screens/Review.tsx`
- [X] T016 [P] [US1] Reemplazar `LogoLoader` por `ScreenSkeleton` en pantallas de carga de `src/features/minijuegos/screens/Ronda.tsx`, `src/features/minijuegos/screens/Reflejos.tsx`, `src/features/minijuegos/screens/Ranking.tsx`, `src/features/salidas/screens/Salidas.tsx` y `src/features/grupos/screens/Grupo.tsx`
- [X] T017 [US1] Crear prueba E2E de carga en frío con medición de tiempo (`< 1500 ms`), verificación de paralelismo sesión + chunk + datos, apertura directa de QR sin bloqueo por sesión y cero `.logo-loader` en `e2e/cold-load.spec.ts`

**Checkpoint**: Carga en frío paralela, esqueletos activos y presupuesto E2E verificado.

---

## Phase 4: User Story 2 - Lobby de Juegos en la demo inmediato (Priority: P1)

**Goal**: Hacer que Cata, Benja y Sofi entren y queden «Listo» apenas se abre el lobby de Juegos en la demo (tanto primera ronda como «Otra ronda»).

**Independent Test**: Abrir Juegos en una salida demo y comprobar «Todos listos» en `< 2500 ms` sin quedar en «Fuera».

- [X] T018 [P] [US2] Agregar función pura `pendingDemoLobbyMembers(players, readyKey)` en `src/features/minijuegos/domain/demoGames.ts` per `data-model.md` (Demo Lobby Synchronization) y cubrirla en `src/features/minijuegos/domain/demoGames.test.ts`
- [X] T019 [US2] Actualizar `src/features/minijuegos/hooks/useDemoGames.ts` para registrar a los amigos simulados pendientes en paralelo con 0 ms de demora inicial, recargar salida y lobby en paralelo y re-ejecutar sin carreras cuando cambia `readyKey`
- [X] T020 [US2] Ajustar el presupuesto de espera del lobby demo en `e2e/demo-and-units.spec.ts` para exigir «Todos listos» en `< 2500 ms` al abrir Juegos y al volver tras «Otra ronda»

**Checkpoint**: Lobby demo muestra «Todos listos» apenas se abre.

---

## Phase 5: User Story 3 - Resumen claro sin información duplicada (Priority: P1)

**Goal**: Mostrar una única lista de integrantes en Resumen y una sola explicación de saldo por persona en Transferencias sin repetir «Pagaste… − tu parte… = te deben…».

**Independent Test**: Abrir Resumen con 3+ personas y verificar 1 sola lista de integrantes y que la explicación propia aparezca 1 sola vez.

- [X] T021 [P] [US3] Implementar `explainTransfers(transfers, ctx)` retornando `TransferBreakdown` (`ownLine` única y `byTransfer` solo con la contraparte y cobertura parcial) en `src/features/salida/domain/transferDetail.ts` per `data-model.md` (`TransferBreakdown.ownLine`, `TransferBreakdown.byTransfer`)
- [X] T022 [P] [US3] Ampliar pruebas unitarias de `explainTransfers` y `explainTransfer` verificando no repetición y privacidad frente a terceros en `src/features/salida/domain/transferDetail.test.ts`
- [X] T023 [US3] Exponer `transferBreakdown` desde `src/features/salida/domain/tableView.ts` y renderizar `ownLine` una sola vez encima de las transferencias en `src/features/salida/components/Settlement.tsx` (con estilo `.transfer-own-summary` en `src/app/index.css`)
- [X] T024 [US3] Eliminar `<Participants />` (tira duplicada de fichas) de `src/features/salida/components/Resumen.tsx` dejando únicamente la lista de integrantes (`Integrantes (N)`)

**Checkpoint**: Resumen sin duplicación de integrantes ni de explicación de saldo.

---

## Phase 6: User Story 4 - Landing en computador con botones en una sola línea (Priority: P2)

**Goal**: Asegurar que «Nueva salida», «Probar sin boleta», «Ver mis salidas» y «Mis salidas» en escritorio (`>= 900 px`) queden en una sola línea sin partir texto ni desbordar.

**Independent Test**: Verificar en Playwright a 900 px, 1024 px y 1280 px que cada etiqueta ocupa una sola línea, los 3 botones del hero comparten fila y `scrollWidth <= viewport.width`.

- [X] T025 [US4] Reorganizar las acciones del hero en `src/features/inicio/screens/Home.tsx` sacando `.eyebrow` fuera de `.hero-ctas` e integrando «Ver mis salidas» en la fila principal de escritorio junto a «Nueva salida» y «Probar sin boleta»
- [X] T026 [US4] Ajustar reglas responsive de `.home .nav-desktop`, `.home .hero-grid` y `.home .hero-ctas` con `white-space: nowrap` y espaciado calibrado para 900 px+ en `src/app/index.css`

**Checkpoint**: Portada en computador limpia y en una sola línea desde 900 px en adelante.

---

## Phase 7: User Story 5 - Revisión integral de flujos y estados de error en teléfono y computador (Priority: P1)

**Goal**: Corregir todas las fallas de formularios, pantallas de error sin reintento, fallo de Bedrock, sesión vencida y doble toque, y cubrir todos los flujos y correcciones con pruebas E2E en móvil y computador.

**Independent Test**: Ejecutar `e2e/polish-fixes.spec.ts` cubriendo cada falla corregida, los 4 estados de error y el recorrido completo anfitrión/invitado en móvil y escritorio.

- [X] T027 [P] [US5] Migrar campos de `src/features/grupos/components/NewGroupSheet.tsx` y `src/features/grupos/screens/JoinGroup.tsx` a `.field-label` + `input.field` con bloqueo sincrónico por ref contra doble toque
- [X] T028 [P] [US5] Eliminar `<main>` anidado en `src/features/grupos/screens/Grupo.tsx`, conservar mensajes de error traducidos en `src/features/grupos/api/grupos.ts` / `src/features/grupos/hooks/useGrupos.ts` y `src/features/salidas/api/salidas.ts` / `src/features/salidas/hooks/useSalidas.ts` / `src/features/salidas/screens/Salidas.tsx` / `src/features/grupos/components/GroupsSection.tsx`, y añadir `role="alert"` en `src/features/salidas/components/NewBillSheet.tsx`
- [X] T029 [P] [US5] Corregir errores con «Reintentar» en `src/features/boletas/screens/Review.tsx` (carga inicial fallida + `role="alert"`), `src/features/minijuegos/screens/Ranking.tsx`, `src/features/minijuegos/screens/Reflejos.tsx`, `src/features/minijuegos/screens/Ronda.tsx` y refresco offline no destructivo en `src/features/salida/screens/Salida.tsx`
- [X] T030 [P] [US5] Corregir fallo de Bedrock y reintento con el mismo archivo en `src/features/boletas/screens/Upload.tsx` (limpiar `input.value`, `role="alert"` en cámara, bloqueo sincrónico en `demo`) y `src/features/boletas/hooks/usePhotoRead.ts` (bloqueo sincrónico en `read`)
- [X] T031 [P] [US5] Mejorar `src/features/salida/components/ShareSummarySheet.tsx` para informar el resultado al copiar (incluyendo error de portapapeles) y limpiar el temporizador al desmontar
- [X] T032 [P] [US5] Agregar bloqueos sincrónicos por `useRef` contra doble toque en `src/features/salidas/hooks/useNewBill.ts`, `src/features/salida/screens/Join.tsx`, `src/features/salida/hooks/useSalida.ts`, `src/features/salida/components/PrivacyActions.tsx`, `src/features/salidas/components/DeleteSalida.tsx`, `src/features/boletas/screens/Dividir.tsx`, `src/features/pagos/components/PayoutSheet.tsx`, `src/features/pagos/hooks/usePagos.ts`, `src/features/minijuegos/components/MonedaGame.tsx` y `src/features/minijuegos/screens/Ronda.tsx`
- [X] T033 [US5] Crear suite E2E `e2e/polish-fixes.spec.ts` cubriendo: (a) landing desktop 1 línea en 900/1024/1280 px, (b) resumen sin duplicados ni fichas repetidas, (c) formularios de grupos sin doble borde y fuente >= 16 px + resumen WhatsApp, (d) errores sin conexión con «Reintentar» en todas las pantallas y enlace «Ir a mis salidas», (e) Bedrock que falla y reintento con la misma foto, (f) sesión vencida 401 con mensaje claro, (g) doble toque sin envíos duplicados, y (h) recorrido completo anfitrión/invitado en móvil y computador (foto, manual, demo, QR/código, ítems/unidades, propina/descuento, juegos Normal y Difícil con práctica, recargo % y monto fijo, Ruleta, Cara o sello, grupos, cierre, datos de transferencia y «Ya pagué»)

**Checkpoint**: Todos los flujos y estados de error cubiertos y verificados en móvil y computador.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Verificación completa de calidad, convergencia Spec Kit, build, lint, E2E y preparación de PR único en `dev`.

- [X] T034 Ejecutar `npm run check` y `npm run build` verificando 0 errores de `oxlint` (incluyendo límite de 300 líneas), `tsc -b`, `depcruise` y `vitest`
- [X] T035 Levantar el stack local de Amplify Gen 3 (`DIVIDER_LOCAL_RECEIPTS=1`) y ejecutar la suite completa `npm run test:e2e`, corrigiendo cualquier falla adicional detectada durante el recorrido real y añadiendo su E2E
- [X] T036 Ejecutar revisión de convergencia (`/speckit-converge`) verificando que no existan brechas respecto a `spec.md`, `plan.md`, `tasks.md` y `AGENTS.md`
- [X] T037 Confirmar que no se tocó `.agents/skills/aws-amplify/` ni la cuenta AWS ni fórmulas de montos/retención/RLS, publicar una rama dedicada y abrir un único PR hacia `main` sin fusionar

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)** → bloquea Phase 2 y US1/US4/US5 donde usan `ScreenSkeleton` y CSS base.
- **Phase 2 (Foundational)** → bloquea US1 (`routes.ts`) y US5 (`errors.ts`, `LoadError.tsx`).
- **US1 (Phase 3), US2 (Phase 4), US3 (Phase 5), US4 (Phase 6), US5 (Phase 7)** → tras Phase 2 pueden ejecutarse en paralelo por archivos independientes, respetando archivos compartidos (`src/app/index.css`, `src/features/salida/screens/Salida.tsx`, `src/features/minijuegos/screens/Ronda.tsx`).
- **Phase 8 (Polish)** → depende de completar US1–US5.

### Parallel Opportunities

- Phase 1: `T002` y `T003` en paralelo.
- Phase 2: `T004`, `T005`, `T006`, `T007`, `T008` en paralelo.
- US1: `T009`, `T010`, `T011`, `T012`, `T013` en paralelo; luego `T014`; luego `T015`, `T016` en paralelo; luego `T017`.
- US2, US3, US4: independientes entre sí en código de dominio y componentes (`demoGames.ts`, `transferDetail.ts`, `Home.tsx`).
- US5: `T027`, `T028`, `T029`, `T030`, `T031`, `T032` atacan archivos distintos en paralelo antes de `T033`.

### Implementation Strategy

1. Completar Phase 1 y Phase 2 (base de esqueletos, rutas y errores).
2. Implementar US1 (primera carga paralela + esqueletos), US2 (lobby demo), US3 (resumen limpio) y US4 (landing desktop).
3. Implementar todas las correcciones de US5 (formularios, errores, Bedrock, 401, doble toque).
4. Correr `npm run check`, `npm run build` y toda la suite `npm run test:e2e` en el stack local, corrigiendo cualquier falla adicional encontrada al recorrer en vivo móvil y computador.
5. Ejecutar `/speckit-converge`, integrar en `dev`, subir solo `dev` y abrir un único PR sin fusionar.
