# Implementation Plan: Mejoras de primera impresión y demo de Divider

**Branch**: `002-primera-impresion-demo` | **Date**: 2026-12-30 | **Spec**: [spec.md](./spec.md)

## Summary

Implementar en un solo feature coherente las seis mejoras de primera impresión y experiencia de prueba de Divider:

1. **Landing primero sin spinner (`App.tsx`, `Home.tsx`, `TableShell.tsx`)**: `/` renderiza `Home` de forma síncrona sin esperar sesión ni mostrar `LogoLoader`, con acceso visible en un toque a «Mis salidas» (`#/salidas`) en móvil y escritorio y manteniendo `#/como-funciona`.
2. **Demo viva con amigos simulados y purga de 24 h (`migrations/`, `server/`, `retention.ts`, `useDemoPlay.ts`, `demoPlan.ts`, `Salidas.tsx`, `TableShell.tsx`)**: «Probar sin boleta» crea una salida `is_demo = true`, etiquetada «Demo» y purgada a las 24 h (`DEMO_BILL_HOURS = 24` y `private.retention('demo_bill')`). Tres amigos simulados (Cata, Benja y Sofi) entran y eligen ítems en vivo mediante RPCs `security definer` con verificación de anfitrión, RLS y rate limit, y al cerrar uno marca «Ya pagué» en vivo de forma idempotente; la base impide mediante restricciones y trigger que existan simulados en salidas reales.
3. **Capturas de la landing 03 y 04 (`Home.tsx`, `index.css`, `e2e/landing-images.spec.ts`)**: quitar `loading="lazy"` para que las 4 capturas carguen de inmediato sin quedar en blanco en la segunda fila móvil o en capturas completas, respaldado por un test E2E que falla si cualquier imagen no carga.
4. **Ítems con cantidad (`split.ts`, `ItemList.tsx`, `useSalida.ts`, `ReceiptCards.tsx`, `migrations/`)**: permitir tomar unidades individuales (`1..qty`) en ítems con `qty > 1` (como «Cappuccino ×2») mediante `set_item_claim` (con RLS y rate limit), prorratear sobre `max(qty, totalShares)`, bloquear el cierre con unidades pendientes y ajustar `split_item` para cubrir todas las unidades al dividir.
5. **Pestañas instantáneas (`App.tsx`, `usePagos.ts`, `Salida.tsx`, `Ronda.tsx`, `Invitar.tsx`, `Salidas.tsx`)**: precargar prioritariamente las pantallas (`Salida`, `Ronda`, `Invitar`) sin esperar `checkSession()` y precargar/cachear sus datos (`prefetchTable`, `prefetchRounds`, `prefetchPagos`) manteniendo `Ranking` en carga diferida desde la landing.
6. **Pasos de la demo (`Dividir.tsx`, `Review.tsx`, `Invitar.tsx`)**: mostrar «Demo · Paso 1 de 2» y «Demo · Paso 2 de 2» en salidas demo para nunca arrancar en «Paso 2 de 3», conservando «Paso 1–3 de 3» en salidas reales.

## Technical Context

**Language/Version**: TypeScript 7.0.2 (ESM), Node.js 24.x, React 19.3.1, PostgreSQL (migraciones SQL)  
**Primary Dependencies**: React `19.3.1`, `@aws-amplifygen3/adapter-nodejs` `1.0.1`, `@aws-amplifygen3/auth-js` `1.0.0`, `@aws-amplifygen3/backend-client-js` `1.0.0`, Vite `8.4.2`, Vitest `5.1.2`, Playwright `1.66.1`, oxlint `1.97.0`, dependency-cruiser `18.7.2`  
**Storage**: PostgreSQL con RLS vía Amplify Gen 3 (`public.bills`, `public.bill_members`, `public.claims`, `public.transfer_payments`, `private.guest_rate_limits`)  
**Testing**: `npm run check` (`oxlint`, `tsc -b`, `depcruise`, `vitest run src server test`), `aws amplifygen3 local db lint --level error --fail-on error` y `npm run test:e2e`  
**Target Platform**: SPA móvil/escritorio (Vite + React) + API Node.js del mismo origen en Amplify Gen 3  
**Project Type**: Aplicación web full-stack (SPA por dominios + API HTTP Node + migraciones SQL)  
**Performance Goals**: Renderizado instantáneo de `/` (0 spinners), cambio de pestaña Boletas/Resumen/Juegos con 0 apariciones de «Cargando pantalla…», 100% de imágenes de la landing cargadas sin parpadeo  
**Constraints**: Cumplir `AGENTS.md` (archivos ≤ 300 líneas efectivas, exportaciones con nombre, `type` en lugar de `interface`, sin `any` ni `!`, español de Chile con tuteo y mayúscula solo inicial, sin emojis ni exclamaciones, error con «Reintentar» al fallar datos, sin nuevas dependencias), ADR 01–04, RLS y rate limit en todo lo nuevo, sin tocar `.agents/skills/aws-amplify/` ni AWS  
**Scale/Scope**: 1 migración SQL, 2 archivos de servidor, 1 constante compartida, 6 features del frontend y pruebas unitarias + E2E

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

`.specify/memory/constitution.md` conserva la plantilla sin principios personalizados; las reglas vigentes del proyecto están en `AGENTS.md` y `docs/architecture/decisions/` (ADR 01–04):

- [x] **ADR 01 — Estructura por dominio**: Todo el código nuevo vive en `src/features/<dominio>/` y solo importa de otros features por `@/features/<dominio>`. `Home` se importa en `src/app/App.tsx` desde `screens/` (permitido por `app-solo-pantallas`). `src/components/` sigue recibiendo todo por props.
- [x] **ADR 02 — Solo `api/` habla con el servidor**: Todos los nuevos RPCs (`demo_join_member`, `demo_claim_item`, `demo_mark_paid`, `set_item_claim`, `create_bill`) viven exclusivamente en `features/*/api/`.
- [x] **ADR 03 — Cálculos puros en `domain/` con pruebas**: El reparto con `qty > 1` (`src/features/cuenta/domain/split.ts`) y la planificación determinista de acciones demo (`src/features/salida/domain/demoPlan.ts`) son funciones puras sin React ni red, cubiertas por pruebas unitarias.
- [x] **ADR 04 — Reglas automáticas y sin atajos**: Sin comentarios `TODO`/`FIXME`/`Workaround`; cada requisito queda cubierto por pruebas unitarias, de servidor o E2E.
- [x] **Reglas de `AGENTS.md` y seguridad**: RLS, verificación de membresía/anfitrión, inmutabilidad de `is_demo`, trigger de aislamiento de simulados, rate limit en todo lo nuevo (`demo` y `claim`), archivos ≤ 300 líneas efectivas, español de Chile con tuteo y mayúscula solo inicial, sin emojis ni exclamaciones, sin nuevas dependencias, sin tocar `.agents/skills/aws-amplify/` ni AWS.

*Re-check post-diseño (Phase 1)*: Validado contra `research.md`, `data-model.md` y `contracts/rpc-and-api.md`. Todas las puertas pasan sin excepciones.

## Project Structure

### Documentation (this feature)

```text
specs/002-primera-impresion-demo/
├── spec.md
├── checklists/
│   └── requirements.md
├── plan.md
├── research.md
├── data-model.md
├── contracts/
│   └── rpc-and-api.md
├── quickstart.md
└── tasks.md
```

### Source Code (repository root)

```text
migrations/
└── 20261230120400_demo_and_item_units.sql    # is_demo, is_simulated, triggers, RPCs demo/unidades, close_bill, split_item, retention 24h, rate limits

server/
├── auth/
│   └── backend.ts                            # Ampliar acciones de consumeRateLimit ('create' | 'join' | 'demo' | 'claim')
├── data.ts                                   # Whitelist y rate limit para demo_* y set_item_claim
└── handler.test.ts                           # Pruebas de rate limit y whitelist para RPCs nuevos

src/
├── app/
│   ├── App.tsx                               # Home síncrono en /, #/salidas, precarga prioritaria de pestañas de salida
│   └── index.css                             # Estilos de badge Demo, stepper de unidades, object-fit de capturas y botón Mis salidas en Home
├── shared/
│   ├── retention.ts                          # DEMO_BILL_HOURS = 24
│   └── retention.test.ts                     # Verificar alineación de los 4 plazos (incluido demo_bill = 24h) con la última migración SQL
└── features/
    ├── inicio/
    │   └── screens/
    │       ├── Home.tsx                      # Acceso en 1 toque a #/salidas, quitar loading="lazy" en capturas 01–04
    │       └── Home.test.ts                  # Verificar enlace #/salidas y capturas sin loading="lazy"
    ├── salidas/
    │   ├── api/
    │   │   └── salidas.ts                    # Incluir is_demo en la consulta de salidas
    │   ├── hooks/
    │   │   ├── useNewBill.ts                 # Pasar isDemo al crear salida con "Probar sin boleta"
    │   │   └── useSalidas.ts                 # Exponer isDemo y precargar tabla + rondas + pagos
    │   └── screens/
    │       └── Salidas.tsx                   # Mostrar badge "Demo" en salidas abiertas y pasadas
    ├── cuenta/
    │   ├── api/
    │   │   └── bills.ts                      # createBill(hostName, isDemo?)
    │   ├── components/
    │   │   └── TableShell.tsx                # Enlace a #/salidas y badge "Demo" en la barra superior
    │   └── domain/
    │       ├── types.ts                      # Bill.is_demo y Member.is_simulated
    │       ├── split.ts                      # Prorrateo por unidades (max(qty, totalShares)) y remainingByItem
    │       └── split.test.ts                 # Pruebas de unidades parciales, completas, compartidas y redondeo justo
    ├── boletas/
    │   └── screens/
    │       ├── Dividir.tsx                   # "Demo · Paso 1 de 2" y precarga de pagos/rondas
    │       ├── Review.tsx                    # "Demo · Paso 1 de 2" (<300 líneas)
    │       └── Upload.tsx                    # Precarga de pagos junto a tabla y rondas
    ├── salida/
    │   ├── api/
    │   │   └── salida.ts                       # setItemClaim, demoJoinMember, demoClaimItem, demoMarkPaid
    │   ├── components/
    │   │   ├── ItemList.tsx                  # Selector por unidades (- N + / Tomar 1) cuando qty > 1
    │   │   └── ReceiptCards.tsx              # Contar ítems incompletos usando split.remainingByItem
    │   ├── domain/
    │   │   ├── demoPlan.ts                   # Planificación pura y determinista de Cata, Benja, Sofi y pago al cierre
    │   │   ├── demoPlan.test.ts              # Pruebas unitarias del plan demo y protección de salidas reales
    │   │   ├── errors.ts                     # Traducir "not enough units", "invalid shares", "not demo bill"
    │   │   ├── tableView.ts                  # Descripción natural por unidades en describeLines
    │   │   └── tableView.test.ts             # Pruebas de describeLines con unidades
    │   ├── hooks/
    │   │   ├── useDemoPlay.ts                # Orquestación en vivo (join -> claim -> markPaid) con limpieza de timers
    │   │   └── useSalida.ts                    # setUnits() con actualización optimista y validación
    │   └── screens/
    │       ├── Invitar.tsx                   # "Demo · Paso 2 de 2", entrada en vivo de amigos demo y precarga de pagos
    │       └── Salida.tsx                      # Integración de useDemoPlay y prefetchPagos
    ├── pagos/
    │   ├── index.ts                          # Exportar prefetchPagos
    │   └── hooks/
    │       └── usePagos.ts                   # Caché por billId + prefetchPagos
    └── privacidad/
        ├── screens/
        │   └── Privacidad.tsx                # Mencionar borrado de salidas demo en DEMO_BILL_HOURS horas
        └── privacidad.test.ts                # Verificar plazo de salidas demo en la política

e2e/
├── landing-images.spec.ts                    # E2E de capturas 01–04 (falla si alguna imagen no carga) y landing en /
├── demo-and-units.spec.ts                    # E2E de demo viva, pasos 1–2 de 2, badge Demo, unidades Cappuccino ×2, pestañas instantáneas y rechazo en salidas reales
├── divider.spec.ts                           # Ajustar expectativas de / vs #/salidas donde corresponda
├── privacy.spec.ts                           # Ajustar navegación a #/salidas
└── session.spec.ts                           # Ajustar expectativa de / (landing sin crear sesión pasiva)
```

**Structure Decision**: Se mantiene la arquitectura por dominios del repositorio (`migrations/`, `server/`, `src/shared/`, `src/features/<dominio>/`, `e2e/`). Los únicos archivos nuevos de aplicación son `src/features/salida/domain/demoPlan.ts` y `src/features/salida/hooks/useDemoPlay.ts` (más sus pruebas y 2 archivos E2E enfocados), manteniendo cada archivo bajo el límite de 300 líneas efectivas.

## Complexity Tracking

No aplica: no existen violaciones a la arquitectura ni a las reglas de `AGENTS.md`.
