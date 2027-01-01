---

description: "Lista de tareas para Mejoras de primera impresión y demo de Divider"
---

# Tasks: Mejoras de primera impresión y demo de Divider

**Input**: [Design documents](./)

**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/rpc-and-api.md`, `quickstart.md`

**Organization**: Tareas agrupadas por historia de usuario (US1–US6) en orden de prioridad, precedidas por una fase fundacional de base de datos, servidor y tipos compartidos.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Ejecutable en paralelo (archivos distintos, sin dependencia de tareas incompletas)
- **[Story]**: Historia de usuario a la que pertenece (`[US1]`–`[US6]`)

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Constantes compartidas y verificación de esquema antes de los cambios por historia

- [X] T001 Agregar `DEMO_BILL_HOURS = 24` por `Retention.demo_bill` en `data-model.md` en `src/shared/retention.ts` y mencionar el plazo de salidas demo en `src/features/privacidad/screens/Privacidad.tsx`
- [X] T002 [P] Actualizar pruebas de alineación de plazos (`Retention.demo_bill` en `data-model.md`) en `src/shared/retention.test.ts` y `src/features/privacidad/privacidad.test.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Migración SQL (RLS, triggers, RPCs demo/unidades, cierre, retención 24 h y rate limits), API del servidor y tipos base

**⚠️ CRITICAL**: Completar esta fase antes de implementar las historias de usuario

- [X] T003 Crear la migración `migrations/20261230120400_demo_and_item_units.sql` implementando `Bill.is_demo`, `Member.is_simulated`, `Member.user_id`, `Claim.shares`, `Claim.(bill_id, user_id)`, `Retention.demo_bill` y `GuestRateLimit.action` según `data-model.md` y `contracts/rpc-and-api.md` (incluyendo triggers `guard_bill_status` y `bill_members_guard_simulated`, RPCs `create_bill`, `demo_join_member`, `demo_claim_item`, `demo_mark_paid`, `set_item_claim`, `split_item`, `close_bill`, `private.retention`, `private.purge_expired` y `take_guest_rate_limit`)
- [X] T004 [P] Ampliar `consumeRateLimit` para las acciones `GuestRateLimit.action` de `data-model.md` en `server/auth/backend.ts` y registrar la lista blanca y rate limit de `demo_join_member`, `demo_claim_item`, `demo_mark_paid` y `set_item_claim` en `server/data.ts`
- [X] T005 [P] Agregar pruebas de lista blanca y rate limit para los nuevos RPCs demo y de unidades en `server/handler.test.ts`
- [X] T006 [P] Extender los tipos `Bill` (`Bill.is_demo` en `data-model.md`) y `Member` (`Member.is_simulated` en `data-model.md`) en `src/features/cuenta/domain/types.ts` y actualizar `createBill(hostName, isDemo?)` en `src/features/cuenta/api/bills.ts`

**Checkpoint**: Base de datos, seguridad (RLS + rate limit), API y tipos compartidos listos.

---

## Phase 3: User Story 1 - Primera visita instantánea y acceso en un toque a «Mis salidas» (Priority: P1) 🎯 MVP

**Goal**: `/` muestra la presentación al instante sin spinner ni sesión pasiva; quien tiene salidas llega a «Mis salidas» en 1 toque; `#/como-funciona` y `#/salidas` funcionan.

**Independent Test**: Abrir `/` en contexto limpio sin cookies (sin `.logo-loader` y sin `POST /api/session/guest`), crear una salida y volver a `/` llegando a «Mis salidas» en 1 toque, y navegar por `#/como-funciona` y `#/salidas`.

- [X] T007 [US1] Importar `Home` de forma síncrona en `src/app/App.tsx`, mapear `/` y `#/` a `landing` sin esperar `checkSession()`, mantener `#/como-funciona` y dedicar `#/salidas` a `Salidas`
- [X] T008 [P] [US1] Agregar acceso visible «Mis salidas» (`#/salidas`) en la barra superior móvil y escritorio de `src/features/inicio/screens/Home.tsx` (actualizando el enlace existente de `#/` a `#/salidas`) y actualizar el enlace «Mis salidas» a `#/salidas` en `src/features/cuenta/components/TableShell.tsx`
- [X] T009 [P] [US1] Ajustar estilos de la barra superior de inicio para que «Mis salidas» quepa en móvil y escritorio en `src/app/index.css`
- [X] T010 [P] [US1] Actualizar pruebas unitarias de `src/features/inicio/screens/Home.test.ts` y las rutas de `/` vs `#/salidas` en `e2e/divider.spec.ts`, `e2e/privacy.spec.ts` y `e2e/session.spec.ts`

**Checkpoint**: US1 funciona de forma independiente y pasa sus pruebas.

---

## Phase 4: User Story 2 - Demo viva con amigos simulados, etiqueta «Demo» y borrado en 24 horas (Priority: P1)

**Goal**: «Probar sin boleta» marca la salida como «Demo», suma a Cata, Benja y Sofi en vivo, toman ítems en vivo dejando margen al usuario, uno marca «Ya pagué» al cerrar, y los simulados nunca aparecen en salidas reales.

**Independent Test**: Iniciar «Probar sin boleta», ver entrar y reclamar a Cata, Benja y Sofi en vivo, completar los ítems restantes, cerrar y ver a un simulado pasar a «Pagado», comprobar el badge «Demo» en «Mis salidas» y la salida, y comprobar rechazo `not demo bill` en una salida real.

- [X] T011 [P] [US2] Crear la planificación determinista y pura de acciones demo (`DEMO_FRIENDS`, `nextDemoAction`) en `src/features/salida/domain/demoPlan.ts` respetando `Bill.is_demo` y `Member.is_simulated` de `data-model.md`
- [X] T012 [P] [US2] Escribir pruebas unitarias de `nextDemoAction` (join -> claim respetando unidades libres -> pay idempotente, y no actuar cuando `is_demo` es falso) en `src/features/salida/domain/demoPlan.test.ts`
- [X] T013 [P] [US2] Agregar funciones `demoJoinMember`, `demoClaimItem` y `demoMarkPaid` en `src/features/salida/api/salida.ts` y traducir errores demo en `src/features/salida/domain/errors.ts`
- [X] T014 [US2] Implementar el hook `useDemoPlay` en `src/features/salida/hooks/useDemoPlay.ts` (depende de T011, T013) para ejecutar en vivo la entrada de Cata, Benja y Sofi, sus reclamos y el marcado de «Ya pagué» tras el cierre
- [X] T015 [US2] Integrar `useDemoPlay` en `src/features/salida/screens/Invitar.tsx` y `src/features/salida/screens/Salida.tsx` (recargando tabla y pagos al avanzar cada paso)
- [X] T016 [P] [US2] Pasar `isDemo = demo` al crear la salida desde «Probar sin boleta» en `src/features/salidas/hooks/useNewBill.ts`, leer `is_demo` en `src/features/salidas/api/salidas.ts` y `src/features/salidas/hooks/useSalidas.ts`
- [X] T017 [P] [US2] Mostrar la etiqueta «Demo» en las tarjetas abiertas y filas anteriores de `src/features/salidas/screens/Salidas.tsx` y en la barra superior de `src/features/cuenta/components/TableShell.tsx` (con estilos en `src/app/index.css`)

**Checkpoint**: US2 funciona de punta a punta y las salidas reales siguen completamente aisladas.

---

## Phase 5: User Story 3 - Pasos coherentes al iniciar la demo (Priority: P2)

**Goal**: En salidas demo, la creación arranca en «Demo · Paso 1 de 2» y continúa en «Demo · Paso 2 de 2» (nunca «Paso 2 de 3»), manteniendo «Paso 1–3 de 3» en salidas reales.

**Independent Test**: Iniciar «Probar sin boleta» y comprobar «Demo · Paso 1 de 2» en división y revisión, y «Demo · Paso 2 de 2» en QR; iniciar «Nueva salida» y comprobar «Paso 1 de 3», «Paso 2 de 3» y «Paso 3 de 3».

- [X] T018 [P] [US3] Actualizar el encabezado de paso y enlace de retroceso cuando `bill.is_demo` es verdadero en `src/features/boletas/screens/Dividir.tsx`
- [X] T019 [P] [US3] Actualizar el encabezado de paso cuando `bill?.is_demo` es verdadero (manteniendo ≤ 300 líneas efectivas) en `src/features/boletas/screens/Review.tsx`
- [X] T020 [P] [US3] Actualizar el encabezado de paso cuando `bill.is_demo` es verdadero en `src/features/salida/screens/Invitar.tsx`

**Checkpoint**: US3 entrega pasos claros en demo sin alterar el flujo de salidas reales.

---

## Phase 6: User Story 4 - Elegir unidades individuales en ítems con cantidad mayor a 1 (Priority: P2)

**Goal**: En ítems con `Item.qty > 1` (p. ej. «Cappuccino ×2»), cada integrante puede tomar 1 de N unidades o ajustar su cantidad, manteniendo el resto como pendiente hasta completar todas las unidades.

**Independent Test**: En «Cappuccino ×2» ($5.000), tomar 1 unidad muestra $2.500 y 1 unidad faltante (bloqueando cierre); otra persona toma la 2.ª unidad ($2.500 cada una, 0 faltantes, cierre habilitado); dividir por el anfitrión cubre todas las unidades.

- [X] T021 [US4] Actualizar `itemShares` y `computeSplit` para prorratear sobre `Math.max(item.qty, totalShares)`, exponer `remainingByItem` y `units` por `Item.qty` y `Claim.shares` en `data-model.md` dentro de `src/features/cuenta/domain/split.ts`
- [X] T022 [P] [US4] Agregar pruebas unitarias de reclamos parciales por unidad, completos, compartidos por encima de `qty`, redondeo justo y `remainingByItem` en `src/features/cuenta/domain/split.test.ts` y pruebas de `describeLines` con unidades en `src/features/salida/domain/tableView.ts` y `src/features/salida/domain/tableView.test.ts`
- [X] T023 [P] [US4] Agregar `setItemClaim(itemId, shares)` en `src/features/salida/api/salida.ts` y traducir errores de unidades en `src/features/salida/domain/errors.ts`
- [X] T024 [US4] Agregar acción optimista `setUnits(itemId, shares)` respetando `Claim.shares` de `data-model.md` en `src/features/salida/hooks/useSalida.ts` (usando `POST/DELETE claims` para 0↔1 y `setItemClaim` para cambios de unidades)
- [X] T025 [US4] Renderizar controles por unidad («Tomar 1» y selector `− N +`, estado de unidades faltantes y chips `×N`) en `src/features/salida/components/ItemList.tsx`, contar ítems incompletos con `split.remainingByItem` en `src/features/salida/components/ReceiptCards.tsx` y agregar estilos del selector en `src/app/index.css`

**Checkpoint**: US4 permite elegir unidades individuales con cuadratura exacta al peso en cliente y servidor.

---

## Phase 7: User Story 5 - Cambio instantáneo entre pestañas Boletas, Resumen y Juegos (Priority: P2)

**Goal**: Precargar los chunks y datos de Boletas, Resumen y Juegos para que cambiar entre pestañas dentro de una salida nunca muestre «Cargando pantalla…».

**Independent Test**: Abrir una salida y recorrer Boletas -> Resumen -> Juegos -> Boletas -> Resumen con red simulada lenta verificando 0 apariciones de «Cargando pantalla…» ni `.logo-loader`, manteniendo `Ranking` en carga diferida desde `#/como-funciona`.

- [X] T026 [P] [US5] Agregar caché de módulo por `billId` y `prefetchPagos(billId)` en `src/features/pagos/hooks/usePagos.ts` y exportarlo desde `src/features/pagos/index.ts`
- [X] T027 [US5] Precargar prioritariamente `Salida`, `Ronda` e `Invitar` en `src/app/App.tsx` sin esperar `checkSession()` (manteniendo `Ranking` diferido en landing para `e2e/lazy-screens.spec.ts`)
- [X] T028 [P] [US5] Invocar `prefetchPagos(billId)` junto a `prefetchTable` y `prefetchRounds` en `src/features/salidas/hooks/useSalidas.ts`, `src/features/boletas/screens/Upload.tsx`, `src/features/boletas/screens/Dividir.tsx`, `src/features/boletas/screens/Review.tsx`, `src/features/salida/screens/Invitar.tsx`, `src/features/salida/screens/Salida.tsx` y `src/features/minijuegos/screens/Ronda.tsx`

**Checkpoint**: US5 elimina «Cargando pantalla…» al navegar entre pestañas de una salida.

---

## Phase 8: User Story 6 - Capturas visibles en la sección «Así se ve» de la presentación (Priority: P3)

**Goal**: Corregir las pantallas 03 y 04 en blanco en la landing y agregar una prueba E2E que falle si alguna imagen de la presentación no carga.

**Independent Test**: Ejecutar `e2e/landing-images.spec.ts` en móvil y escritorio y confirmar que todas las imágenes (`01`–`04`) cargan con HTTP 200, `complete === true`, `naturalWidth > 0` y contenido visible.

- [X] T029 [P] [US6] Eliminar `loading="lazy"` de las capturas 01–04 en `src/features/inicio/screens/Home.tsx` y agregar `object-fit: cover` en `.screen img` en `src/app/index.css`
- [X] T030 [P] [US6] Crear prueba E2E `e2e/landing-images.spec.ts` verificando landing instantánea sin spinner en `/` y carga completa + píxeles no en blanco de todas las imágenes (01, 02, 03 y 04) en móvil y escritorio

**Checkpoint**: US6 garantiza que ninguna captura de la landing vuelva a quedar en blanco.

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Cobertura E2E completa de demo/unidades/pestañas y validaciones integrales

- [X] T031 Crear prueba E2E integral `e2e/demo-and-units.spec.ts` cubriendo: flujo completo de «Probar sin boleta» (pasos 1–2 de 2, Cata/Benja/Sofi en vivo, toma de 1 de 2 unidades en «Cappuccino ×2», bloqueo de cierre con unidad pendiente, cuadratura exacta, cierre y «Ya pagué» en vivo, etiqueta «Demo»), rechazo de simulados en salidas reales y cambio instantáneo entre Boletas, Resumen y Juegos sin «Cargando pantalla…»
- [X] T032 Ejecutar `npm run check`, `npm run build`, `aws amplifygen3 local db lint --level error --fail-on error` y `npm run test:e2e` contra el stack local de Amplify Gen 3 y confirmar que todas las verificaciones pasan sin tocar `.agents/skills/aws-amplify/` ni AWS

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)** y **Phase 2 (Foundational)**: Deben completarse primero; Phase 2 bloquea a US2, US3 y US4.
- **US1 (Phase 3)**, **US5 (Phase 7)** y **US6 (Phase 8)**: Independientes entre sí tras Phase 1/2.
- **US2 (Phase 4)** y **US3 (Phase 5)**: Dependen de `Bill.is_demo` y los RPCs demo de Phase 2.
- **US4 (Phase 6)**: Depende de `set_item_claim`, `split_item` y `close_bill` de Phase 2.
- **Phase 9 (Polish)**: Depende de todas las historias anteriores.

### Parallel Opportunities

- Phase 2: T004, T005 y T006 corren en paralelo mientras se escribe T003.
- US1: T008, T009 y T010 corren en paralelo tras T007.
- US2: T011, T012, T013, T016 y T017 corren en paralelo antes de T014 y T015.
- US3: T018, T019 y T020 corren en paralelo.
- US4: T022 y T023 corren en paralelo tras T021.
- US6: T029 y T030 corren en paralelo.

## Parallel Example: User Story 2

```text
T011 [P] [US2] Crear planificación pura demoPlan.ts
T012 [P] [US2] Pruebas unitarias demoPlan.test.ts
T013 [P] [US2] RPCs demo en salida/api/salida.ts y errores
T016 [P] [US2] Propagar isDemo en salidas/
T017 [P] [US2] Etiqueta «Demo» en Salidas.tsx y TableShell.tsx
```

## Implementation Strategy

1. Completar Phase 1 + Phase 2 (migración SQL, rate limits, servidor y tipos).
2. Entregar MVP con US1 (landing instantánea + acceso 1 toque a «Mis salidas») y US6 (capturas 03/04).
3. Entregar US4 (ítems con cantidad) y US2 + US3 (demo viva con Cata/Benja/Sofi, pasos 1–2 de 2 y purga 24 h) para que la demo use de inmediato la toma por unidades en «Cappuccino ×2».
4. Entregar US5 (pestañas instantáneas) y cerrar con Phase 9 (E2E + `npm run check` + `db lint` + `npm run test:e2e`).
