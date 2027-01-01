---

description: "Lista de tareas para el selector de idioma ES / EN y traducción completa de Divider"
---

# Tasks: Selector de idioma español e inglés y traducción completa

**Input**: Design documents from `/specs/005-cambio-idioma-en-es/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/i18n.md`, `quickstart.md`

**Organization**: Tareas agrupadas por historia de usuario (US1–US4) para permitir entregas incrementales y validación independiente.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Ejecutable en paralelo (archivos independientes, sin dependencias pendientes)
- **[Story]**: Historia de usuario asociada (`US1`, `US2`, `US3`, `US4`)

---

## Phase 1: Setup (Infraestructura base de idioma)

**Purpose**: Crear el almacén puro de idioma, la suscripción React y los estilos compartidos del selector sin añadir dependencias npm.

- [X] T001 Crear el almacén puro de idioma `src/shared/locale.ts` implementando `LanguagePreference.locale`, `LanguagePreference.storageKey`, `LanguagePreference.queryParam`, `DocumentLocaleMeta.lang`, `DocumentLocaleMeta.title` y `DocumentLocaleMeta.description` según `data-model.md`
- [X] T002 [P] Crear el hook React `src/shared/useLocale.ts` basado en `useSyncExternalStore` conectado a `src/shared/locale.ts`
- [X] T003 [P] Crear pruebas unitarias de resolución, `?lang=`, persistencia y sincronización de documento en `src/shared/locale.test.ts`
- [X] T004 Inicializar `initLocale()` antes del render inicial en `src/main.tsx`

---

## Phase 2: Foundational (Selector reutilizable, estilos responsivos y textos compartidos)

**Purpose**: Construir el componente `LanguageToggle`, sus estilos desde 320 px y los textos compartidos que consumen todas las historias.

- [X] T005 Crear el componente puramente por props `src/components/LanguageToggle.tsx` según `contracts/i18n.md` (botones `ES` y `EN`, `role="group"`, `aria-pressed`, tonos `light` y `dark`)
- [X] T006 [P] Agregar estilos responsivos de `.lang-toggle` (claro/oscuro) y ajuste compacto de `.table-top`, `.step-top`, `.cam-top` y `.topbar` desde 320 px en `src/app/index.css`
- [X] T007 [P] Crear catálogo compartido tipado `src/shared/i18n.ts` implementando `DomainCopyCatalog.es` y `DomainCopyCatalog.en` según `data-model.md` para `App`, `LoadError`, `PhotoThumb`, `Qr`, `SheetClose`, `TipPicker` y `LanguageToggle`

**Checkpoint**: Núcleo de idioma, `LanguageToggle` y estilos base listos para integrar en todas las barras de navegación y traducir cada dominio.

---

## Phase 3: User Story 1 - Selector de idioma en la parte superior de todas las barras de navegación (Priority: P1)

**Goal**: Colocar `LanguageToggle` en la parte superior de todas las barras de navegación de la aplicación y conectar el cambio de idioma inmediato en el contenedor raíz y componentes de cabecera compartidos.

**Independent Test**: Abrir portada, Mis salidas, salida (320/390/1280 px), pasos de boleta, QR, unirse, grupos, privacidad y pantallas de error comprobando visibilidad del selector `ES / EN`, alternancia en vivo y persistencia tras recarga.

- [X] T008 [US1] Integrar `LanguageToggle` en los `<header className="topbar">` de respaldo y traducir navegación raíz, cargadores y pie `PrivacyFooter` en `src/app/App.tsx`
- [X] T009 [P] [US1] Integrar `LanguageToggle` en el topbar y traducir mensajes y botones en `src/components/LoadError.tsx`
- [X] T010 [P] [US1] Integrar `LanguageToggle` en `.table-top` (junto al meta/código) y traducir barra superior y burbujas inferiores en `src/features/cuenta/components/TableShell.tsx`
- [X] T011 [P] [US1] Traducir componentes reutilizables `src/components/PhotoThumb.tsx`, `src/components/Qr.tsx`, `src/components/SheetClose.tsx` y `src/components/TipPicker.tsx` usando `src/shared/i18n.ts`

**Checkpoint**: El selector y la navegación raíz/compartida operan en vivo en español e inglés.

---

## Phase 4: User Story 2 - Traducción completa de la presentación, salidas, boletas y salida (Priority: P1)

**Goal**: Traducir íntegramente portada, privacidad, Mis salidas, flujo de boletas, salida, pagos y transferencia bancaria, incorporando `LanguageToggle` en todos los encabezados de pantalla restantes de estos flujos.

**Independent Test**: Activar inglés desde la barra superior y recorrer portada → privacidad → Mis salidas → nueva salida / demo → subir/dividir/revisar boleta → invitar QR → salida (ítems, unidades, propina, pagador, resumen, cierre, transferencias, datos bancarios y compartir resumen) sin textos de interfaz en español.

- [X] T012 [P] [US2] Crear catálogo `src/features/inicio/domain/copy.ts` (`DomainCopyCatalog.es` y `DomainCopyCatalog.en` según `data-model.md`) e integrar `LanguageToggle` y traducción completa en `src/features/inicio/screens/Home.tsx`
- [X] T013 [P] [US2] Crear catálogo `src/features/privacidad/domain/copy.ts` (`DomainCopyCatalog.es` y `DomainCopyCatalog.en` según `data-model.md`) e integrar `LanguageToggle` y traducción completa en `src/features/privacidad/screens/Privacidad.tsx`
- [X] T014 [P] [US2] Crear catálogo `src/features/salidas/domain/copy.ts` (`DomainCopyCatalog.es` y `DomainCopyCatalog.en` según `data-model.md`) y traducir `src/features/salidas/screens/Salidas.tsx` (con `LanguageToggle` en topbar), `src/features/salidas/components/NewBillSheet.tsx`, `src/features/salidas/components/DeleteSalida.tsx`, `src/features/salidas/hooks/useSalidas.ts`, `src/features/salidas/hooks/useNewBill.ts` y `src/features/salidas/api/salidas.ts`
- [X] T015 [P] [US2] Crear catálogo `src/features/boletas/domain/copy.ts` (`DomainCopyCatalog.es` y `DomainCopyCatalog.en` según `data-model.md`) y traducir `src/features/boletas/domain/review.ts`, `src/features/boletas/api/demo.ts`, `src/features/boletas/api/receipts.ts`, `src/features/boletas/hooks/usePhotoRead.ts`, `src/features/boletas/components/ReviewTable.tsx`, `src/features/boletas/screens/Upload.tsx` (con `LanguageToggle` en `cam-top` oscuro y `step-top`), `src/features/boletas/screens/Dividir.tsx` (con `LanguageToggle` en `step-top`) y `src/features/boletas/screens/Review.tsx` (con `LanguageToggle` en `step-top`)
- [X] T016 [P] [US2] Crear catálogo `src/features/pagos/domain/copy.ts` (`DomainCopyCatalog.es` y `DomainCopyCatalog.en` según `data-model.md`) y traducir `src/features/pagos/domain/payout.ts`, `src/features/pagos/domain/parsePayout.ts`, `src/features/pagos/hooks/usePagos.ts`, `src/features/pagos/components/PayoutCard.tsx`, `src/features/pagos/components/PayoutSheet.tsx` y `src/features/pagos/components/TransferActions.tsx`
- [X] T017 [US2] Crear catálogos `src/features/salida/domain/copy.ts` y `src/features/salida/domain/copyDetail.ts` (`DomainCopyCatalog.es` y `DomainCopyCatalog.en` según `data-model.md`) y traducir `src/features/salida/domain/errors.ts`, `src/features/salida/domain/transferDetail.ts`, `src/features/salida/hooks/useSalida.ts`, `src/features/salida/screens/Salida.tsx`, `src/features/salida/screens/Invitar.tsx` (con `LanguageToggle` en `step-top`), `src/features/salida/screens/Join.tsx` (con `LanguageToggle` en `topbar`) y todos los componentes en `src/features/salida/components/`

**Checkpoint**: Todo el recorrido principal de presentación, salidas, boletas, salida y pagos está traducido al inglés y cuenta con `LanguageToggle` en cada barra superior.

---

## Phase 5: User Story 3 - Traducción completa de grupos recurrentes y los 10 minijuegos (Priority: P2)

**Goal**: Traducir grupos recurrentes y toda la experiencia de los 10 minijuegos (lobby, carruseles, práctica, tableros, juegos de azar y ranking) añadiendo `LanguageToggle` en sus barras superiores.

**Independent Test**: En inglés, crear/abrir/unirse a un grupo y recorrer la pestaña Juegos (carrusel de juegos y dificultad, recargo, práctica, Colores/Reflejos/tableros, Ruleta, Cara o sello y ranking) verificando textos y jugabilidad intacta.

- [X] T018 [P] [US3] Crear catálogo `src/features/grupos/domain/copy.ts` (`DomainCopyCatalog.es` y `DomainCopyCatalog.en` según `data-model.md`) y traducir `src/features/grupos/components/GroupsSection.tsx`, `src/features/grupos/components/NewGroupSheet.tsx`, `src/features/grupos/hooks/useGrupo.ts`, `src/features/grupos/hooks/useGrupos.ts`, `src/features/grupos/screens/Grupo.tsx` (con `LanguageToggle` en topbar) y `src/features/grupos/screens/JoinGroup.tsx` (con `LanguageToggle` en topbar)
- [X] T019 [P] [US3] Extender `src/features/minijuegos/domain/gameCopy.ts` y crear `src/features/minijuegos/domain/uiCopy.ts` (`DomainCopyCatalog.es` y `DomainCopyCatalog.en` según `data-model.md`) cubriendo los 10 juegos, niveles Normal/Difícil, lobby, práctica, tableros, colores bilingües, resultados y ranking
- [X] T020 [US3] Integrar traducción y `LanguageToggle` en `src/features/minijuegos/components/NoGame.tsx`, `src/features/minijuegos/components/SkillGame.tsx`, `src/features/minijuegos/components/RuletaGame.tsx`, `src/features/minijuegos/components/MonedaGame.tsx`, `src/features/minijuegos/components/Countdown.tsx`, `src/features/minijuegos/components/GameConfig.tsx`, `src/features/minijuegos/components/GameCover.tsx`, `src/features/minijuegos/components/LobbyPlayers.tsx`, `src/features/minijuegos/components/RecargoPicker.tsx`, `src/features/minijuegos/components/RoundOutcome.tsx`, `src/features/minijuegos/components/Standings.tsx`, `src/features/minijuegos/components/TargetPicker.tsx`, `src/features/minijuegos/components/boards/` (`BoardFrame.tsx`, `Colores.tsx`, `Distinto.tsx`, `Memoria.tsx`, `Orden.tsx`, `Punteria.tsx`), `src/features/minijuegos/hooks/useRound.ts` y `src/features/minijuegos/screens/` (`Ronda.tsx`, `Reflejos.tsx`, `Ranking.tsx`)

**Checkpoint**: Grupos recurrentes y los 10 minijuegos operan completos en español e inglés.

---

## Phase 6: User Story 4 - Errores, confirmaciones, textos compartidos y resumen bilingüe (Priority: P2)

**Goal**: Garantizar que todos los mensajes de error, sesión, copia/compartir y el resumen para WhatsApp (cliente y servidor) respondan en el idioma activo con verificación numérica estricta.

**Independent Test**: En inglés, probar errores conocidos, copia/compartir de enlaces y datos bancarios, y generación de resumen compartible vía plantilla y Bedrock simulado verificando montos exactos.

- [X] T021 [P] [US4] Traducir errores conocidos y límite de monto en `src/shared/errors.ts`, sesión en `src/features/cuenta/api/session.ts` y avisos de portapapeles/compartir en `src/shared/shareLink.ts` y `src/shared/shareText.ts`
- [X] T022 [P] [US4] Extender `buildFixedSummary`, `appendBankDetails` y `verifySummaryNumbers` (aceptando separador de miles con coma o punto) en `src/shared/summary.ts` y actualizar pruebas en `src/shared/summary.test.ts`
- [X] T023 [US4] Aceptar `SummaryRequest.locale` según `data-model.md` en `server/summary.ts` (prompt de Bedrock y plantilla en inglés), enviarlo desde `src/features/salida/api/summary.ts` y cubrirlo en `server/summary.test.ts`

**Checkpoint**: Errores, avisos compartibles y resúmenes en servidor/cliente operan en español e inglés.

---

## Phase 7: Polish & Verificación Integral

**Purpose**: Validar paridad de catálogos, calidad editorial, ausencia de regresiones, anchos móviles desde 320 px y recorrido E2E completo.

- [X] T024 [P] Agregar prueba unitaria de paridad y reglas editoriales (sin cadenas vacías, sin emojis ni `!`) de todos los catálogos en `test/i18n.test.ts`
- [X] T025 [P] Crear prueba E2E `e2e/language-toggle.spec.ts` cubriendo selector en todas las barras superiores, cambio ES ↔ EN, persistencia tras recarga, `?lang=en`, anchos 320/390/1280 px sin desborde y recorrido en inglés (landing, demo, boletas, resumen, grupos, minijuegos y privacidad)
- [X] T026 Ejecutar `npm run check` (`oxlint`, `tsc -b`, `depcruise`, `vitest`) y `npm run test:e2e`, corrigiendo cualquier hallazgo hasta obtener 100% en verde

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: Sin dependencias, iniciar de inmediato.
- **Phase 2 (Foundational)**: Depende de Phase 1 (T001–T004). Bloquea US1–US4.
- **Phase 3 (US1)**: Depende de Phase 2.
- **Phase 4 (US2)**, **Phase 5 (US3)** y **Phase 6 (US4)**: Dependen de Phase 2 y pueden ejecutarse en paralelo por dominio (sin pisar archivos).
- **Phase 7 (Polish)**: Depende de la finalización de Phases 3–6.

### Parallel Opportunities

- Dentro de Phase 1: `T002` y `T003` en paralelo tras `T001`.
- Dentro de Phase 2: `T006` y `T007` en paralelo junto con `T005`.
- Dentro de US2: `T012` (inicio), `T013` (privacidad), `T014` (salidas), `T015` (boletas) y `T016` (pagos) en paralelo.
- Dentro de US3 y US4: `T018` (grupos), `T019` (minijuegos copy), `T021` (errores/share) y `T022` (summary shared) en paralelo.

### Implementation Strategy

1. Completar Phase 1 + Phase 2 para dejar operativo el almacén de idioma y `LanguageToggle`.
2. Completar US1 (selector en headers compartidos y raíz) como incremento base verificable.
3. Completar US2 (flujo principal de presentación, salidas, boletas, pagos y salida).
4. Completar US3 (grupos y 10 minijuegos) y US4 (errores, compartir y resumen bilingüe).
5. Ejecutar pruebas de paridad, E2E y `npm run check` + `npm run test:e2e`.
