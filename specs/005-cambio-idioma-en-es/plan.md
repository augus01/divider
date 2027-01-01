# Implementation Plan: Selector de idioma español e inglés y traducción completa

**Branch**: `005-cambio-idioma-en-es` | **Date**: 2026-12-31 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `specs/005-cambio-idioma-en-es/spec.md`

## Summary

Implementar un selector de idioma (`ES` / `EN`) en la parte superior de todas las barras de navegación de Divider y traducir al inglés el 100% de la interfaz, mensajes de error, avisos compartibles, grupos recurrentes, los 10 minijuegos y el resumen compartible para WhatsApp, sin agregar dependencias npm y preservando todas las reglas de arquitectura (ADR 01–04), la carga diferida de pantallas y el comportamiento por defecto en español de Chile:

1. **Núcleo de idioma sin dependencias (`src/shared/locale.ts`, `src/shared/useLocale.ts`, `src/shared/i18n.ts`)**: almacén reactivo puro (`Locale = "es" | "en"`) con precedencia `?lang=en|es` → `localStorage("divider-locale")` → `"es"` por defecto, sincronización automática con `document.documentElement.lang` y metadatos del documento, y suscripción vía `useSyncExternalStore`.
2. **Selector reutilizable por props (`src/components/LanguageToggle.tsx`)**: control segmentado accesible (`role="group"`, botones `ES` y `EN` con `aria-pressed`, tonos `light` y `dark`), integrado en cada barra superior de la aplicación (`Home`, `Salidas`, `TableShell`, `Upload` cámara y escritorio, `Dividir`, `Review`, `Invitar`, `Join`, `Grupo`, `JoinGroup`, `Privacidad`, `NoGame`, `LoadError`, estados de error/sin sesión en `App` y encabezados de juego activo), garantizando cero desborde desde 320 px.
3. **Catálogos de traducción por dominio con paridad verificada en compilación**: cada feature mantiene sus textos en archivos puros de dominio (`copy.ts` / `gameCopy.ts`) tipados con `Record<Locale, ...>` para que TypeScript garantice paridad 100% entre español e inglés, se respete el límite de 300 líneas efectivas por archivo y los chunks diferidos sigan cargándose bajo demanda.
4. **Errores, avisos y resumen compartible bilingües (`src/shared/errors.ts`, `src/shared/shareLink.ts`, `src/shared/shareText.ts`, `src/shared/summary.ts`, `server/summary.ts`)**: errores conocidos, validaciones, notificaciones de copia/compartir y el endpoint `POST /api/bills/:id/summary` aceptan y responden en el idioma activo (`es` o `en`) conservando intacta la verificación numérica estricta.
5. **Verificación integral**: pruebas unitarias de `locale.ts`, paridad y estilo de catálogos, `summary.ts`/`server/summary.ts` en inglés, y prueba E2E de Playwright que verifica el selector en todas las barras de navegación, el cambio de idioma en vivo, persistencia tras recarga, parámetro `?lang=en`, anchos móviles (320 px / 390 px / 1280 px) y recorrido completo en inglés.

## Technical Context

**Language/Version**: TypeScript 7.0.2 (ESM), Node 24.x, React 19.3.1  
**Primary Dependencies**: React `19.3.1`, Vite `8.4.2`, Vitest `5.1.2`, Playwright `1.66.1`, oxlint `1.97.0`, dependency-cruiser `18.7.2` (sin nuevas dependencias)  
**Storage**: Preferencia local en `localStorage` (`divider-locale`) con respaldo seguro en memoria; sin cambios en PostgreSQL ni migraciones SQL  
**Testing**: `npm run check` (`oxlint` + `tsc -b` + `depcruise` + `vitest run src server test`) y `npm run test:e2e` (`playwright test`)  
**Target Platform**: SPA web móvil/escritorio (Vite + React) + API Node.js del mismo origen  
**Project Type**: Aplicación web full-stack (SPA + endpoint Node de resumen)  
**Performance Goals**: Cambio de idioma instantáneo (`< 50 ms`, sin recarga ni pérdida de estado), carga diferida intacta (`e2e/lazy-screens.spec.ts`), cero desborde horizontal desde 320 px  
**Constraints**: Máximo 300 líneas efectivas por archivo (`oxlint`), sin `export default`, `type` en vez de `interface`, sin `any` ni `!`, `src/components/` recibe todo por props, ADR 01–04 validados por `depcruise` y `test/`, español de Chile con tuteo y mayúscula inicial sin emojis ni exclamaciones en `es`, inglés claro sin emojis ni exclamaciones en `en`, sin nuevas dependencias npm  
**Scale/Scope**: `src/shared/`, `src/components/`, `src/app/`, los 8 features de `src/features/`, `server/summary.ts` y pruebas unitarias + E2E

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Las reglas vigentes del proyecto están en `AGENTS.md` y `docs/architecture/decisions/` (ADR 01–04):

- [x] **ADR 01 — Estructura por dominio**: El núcleo de idioma (`locale.ts`, `useLocale.ts`, `i18n.ts`) vive en `src/shared/` sin importar capas superiores. Cada feature aloja sus traducciones en su propia carpeta `domain/` sin importar internos de otros features. `src/components/LanguageToggle.tsx` recibe `locale`, `onChange` y `tone` por props.
- [x] **ADR 02 — Solo `api/` habla con el servidor**: El paso opcional `{ locale }` hacia `POST /api/bills/:id/summary` ocurre únicamente en `src/features/salida/api/summary.ts`.
- [x] **ADR 03 — Cálculos y catálogos puros en `domain/` con pruebas**: `src/shared/locale.ts` y todos los catálogos `domain/*Copy.ts` son TypeScript puro sin React ni red, cubiertos por pruebas unitarias.
- [x] **ADR 04 — Reglas automáticas y sin atajos**: Sin comentarios de atajo (`test/comentarios.test.ts`), todas las fronteras verificadas por `depcruise` y `npm run check`.
- [x] **Reglas de `AGENTS.md` / `.oxlintrc.json`**: Exportaciones con nombre, `type` en vez de `interface`, sin `any` ni `!`, cada archivo bajo 300 líneas efectivas (los catálogos grandes como `salida` y `minijuegos` se dividen en módulos cohesivos menores a 220 líneas), sin nuevas dependencias, y compatibilidad total con las pruebas E2E existentes en español.

*Re-check post-diseño (Phase 1)*: Todas las compuertas pasan tras definir `data-model.md` y `contracts/i18n.md`. No se introduce ninguna violación ni excepción de complejidad.

## Project Structure

### Documentation (this feature)

```text
specs/005-cambio-idioma-en-es/
├── spec.md                       # Especificación funcional validada
├── checklists/
│   └── requirements.md           # Checklist de calidad (16/16 aprobados)
├── plan.md                       # Este plan de implementación
├── research.md                   # Decisiones técnicas y alternativas evaluadas
├── data-model.md                 # Entidades, precedencia e invariantes
├── contracts/
│   └── i18n.md                   # Contratos de módulo, componente UI y API de resumen
├── quickstart.md                 # Guía de validación y pruebas
└── tasks.md                      # Lista ordenada de tareas (/speckit-tasks)
```

### Source Code (repository root)

```text
server/
├── summary.ts                                  # Acepta locale opcional ("es" | "en") en POST /api/bills/:id/summary
└── summary.test.ts                             # Pruebas de redacción y fallback en inglés

src/
├── main.tsx                                    # Inicializa idioma antes del primer render (URL/localStorage -> <html lang>)
├── app/
│   ├── App.tsx                                 # Traduce navegación raíz, loaders, errores, pie y agrega LanguageToggle en headers de respaldo
│   └── index.css                               # Estilos de .lang-toggle (light/dark) y ajustes responsivos desde 320 px
├── components/
│   ├── LanguageToggle.tsx                      # Control segmentado ES / EN puramente por props
│   ├── LoadError.tsx                           # Agrega LanguageToggle en topbar y traduce error/CTA
│   ├── PhotoThumb.tsx                          # Traduce visor de foto de boleta
│   ├── Qr.tsx                                  # Traduce botón ShareLink
│   ├── SheetClose.tsx                          # Traduce aria-label de cierre
│   └── TipPicker.tsx                           # Traduce Propina / Otra / Guardar y etiquetas accesibles
├── shared/
│   ├── locale.ts                               # Estado puro de idioma, persistencia segura, ?lang= y metadatos del documento
│   ├── locale.test.ts                          # Pruebas de resolución, persistencia, ?lang=, fallback y documento
│   ├── useLocale.ts                            # Hook React con useSyncExternalStore
│   ├── i18n.ts                                 # Textos compartidos (App, componentes comunes, etiquetas accesibles)
│   ├── errors.ts                               # Errores conocidos y límite de monto en es/en
│   ├── shareLink.ts                            # Avisos de copia/compartir enlace en es/en
│   ├── shareText.ts                            # Avisos de copia/compartir texto en es/en
│   ├── summary.ts                              # buildFixedSummary, appendBankDetails y verifySummaryNumbers bilingües
│   └── summary.test.ts                         # Pruebas de plantilla fija y verificación numérica en inglés
└── features/
    ├── inicio/
    │   ├── domain/copy.ts                      # Catálogo es/en de la portada
    │   └── screens/Home.tsx                    # LanguageToggle en topbar móvil y escritorio + traducción completa
    ├── privacidad/
    │   ├── domain/copy.ts                      # Catálogo es/en de política de privacidad
    │   └── screens/Privacidad.tsx              # LanguageToggle en topbar + traducción completa
    ├── salidas/
    │   ├── domain/copy.ts                      # Catálogo es/en de Mis salidas, nueva salida y borrado
    │   ├── api/salidas.ts                      # Errores localizados
    │   ├── components/{NewBillSheet,DeleteSalida}.tsx
    │   ├── hooks/{useSalidas,useNewBill}.ts
    │   └── screens/Salidas.tsx                 # LanguageToggle en topbar + traducción completa
    ├── cuenta/
    │   ├── api/session.ts                      # Errores de sesión localizados
    │   └── components/TableShell.tsx           # LanguageToggle en .table-top + pestañas y encabezados traducidos
    ├── boletas/
    │   ├── domain/{copy.ts,review.ts}          # Catálogo es/en y validaciones bilingües de boletas
    │   ├── api/{demo.ts,receipts.ts}           # Errores localizados
    │   ├── components/ReviewTable.tsx
    │   ├── hooks/usePhotoRead.ts
    │   └── screens/{Upload,Dividir,Review}.tsx # LanguageToggle en cam-top y step-top + traducción completa
    ├── salida/
    │   ├── domain/{copy.ts,errors.ts,transferDetail.ts}
    │   ├── api/summary.ts                      # Envía locale activo al endpoint de resumen
    │   ├── components/{Boletas,ConfirmSheet,EveryoneOwes,ItemList,PendingAmount,PrivacyActions,ReceiptCards,ReceiptPhoto,Resumen,Settlement,ShareSummarySheet}.tsx
    │   ├── hooks/useSalida.ts
    │   └── screens/{Salida,Invitar,Join}.tsx     # LanguageToggle en Invitar (step-top) y Join (topbar) + traducción completa
    ├── pagos/
    │   ├── domain/{copy.ts,payout.ts,parsePayout.ts}
    │   ├── components/{PayoutCard,PayoutSheet,TransferActions}.tsx
    │   └── hooks/usePagos.ts
    ├── grupos/
    │   ├── domain/copy.ts
    │   ├── components/{GroupsSection,NewGroupSheet}.tsx
    │   ├── hooks/{useGrupo,useGrupos}.ts
    │   └── screens/{Grupo,JoinGroup}.tsx       # LanguageToggle en topbar + traducción completa
    └── minijuegos/
        ├── domain/{gameCopy.ts,uiCopy.ts,boards.ts}
        ├── components/{Countdown,GameConfig,GameCover,LobbyPlayers,MonedaGame,NoGame,RecargoPicker,RoundOutcome,RuletaGame,SkillGame,Standings,TargetPicker}.tsx
        ├── components/boards/{BoardFrame,Colores,Distinto,Memoria,Orden,Punteria}.tsx
        ├── hooks/useRound.ts
        └── screens/{Ronda,Reflejos,Ranking}.tsx

e2e/
└── language-toggle.spec.ts                     # Recorrido completo ES <-> EN, todos los navbars, persistencia, ?lang=en y 320 px
```

**Structure Decision**: Catálogos por dominio en cada feature más un núcleo minimalista y sin dependencias en `src/shared/locale.ts` + `src/shared/useLocale.ts`. Así se preserva la carga diferida de chunks, se mantiene cada archivo muy por debajo de 300 líneas, se respeta estrictamente ADR 01–04 y TypeScript garantiza paridad total entre español e inglés en tiempo de compilación.

## Complexity Tracking

No aplica: el diseño no introduce dependencias externas ni excepciones a las reglas de arquitectura o lint.
