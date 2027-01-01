# Implementation Plan: Pulir Divider

**Branch**: `006-pulir-divider` | **Date**: 2026-12-31 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `specs/006-pulir-divider/spec.md`

## Summary

Pulir Divider de punta a punta antes del 5 de enero sin agregar funcionalidades nuevas, manteniendo intactos los cálculos de montos, los plazos de retención y las reglas de RLS, y respetando estrictamente `AGENTS.md` y ADR 01–04:

1. **Primera carga en paralelo y esqueleto por ruta (`src/app/routes.ts`, `src/app/App.tsx`, `src/components/ScreenSkeleton.tsx`, deduplicación en `useTable.ts` / `useRound.ts` / `usePagos.ts` / `useGrupo.ts`)**: Al arrancar la app, se interpreta la ruta del hash y se lanzan en paralelo la verificación de sesión (`checkSession`), la precarga del chunk exacto de la pantalla destino y la precarga de datos iniciales (con deduplicación de promesas en curso para no duplicar peticiones). Las pantallas de ingreso por QR/código (`Join`, `JoinGroup`) no bloquean su render en la verificación de sesión. Todas las pantallas de carga muestran un esqueleto fiel a la vista destino (`ScreenSkeleton`) con `role="status"` en vez del logo girando, y una prueba E2E dedicada valida el paralelismo, la ausencia de `.logo-loader` y el presupuesto de tiempo en carga en frío.
2. **Lobby de Juegos en demo inmediato (`src/features/minijuegos/domain/demoGames.ts`, `src/features/minijuegos/hooks/useDemoGames.ts`)**: Reemplazar la incorporación secuencial con demoras de 450 ms y múltiples ciclos de polling por un registro paralelo inmediato (`Promise.all`) de Cata, Benja y Sofi en cuanto abre el lobby (0 ms de demora inicial), refrescando salida y presencia en paralelo y sin perder cambios de `readyKey` mientras hay una llamada en curso.
3. **Resumen sin duplicaciones (`src/features/salida/components/Resumen.tsx`, `src/features/salida/components/Settlement.tsx`, `src/features/salida/domain/transferDetail.ts`, `src/features/salida/domain/tableView.ts`)**: Eliminar la tira duplicada de fichas de participantes en `Resumen.tsx` dejando una única lista de integrantes (`Integrantes (N)`), y separar la explicación de balance propio (mostrada una sola vez en el encabezado de Transferencias) de la explicación por contraparte en cada tarjeta de transferencia para no repetir «Pagaste… − tu parte… = te deben…».
4. **Landing en computador en una sola línea (`src/features/inicio/screens/Home.tsx`, `src/app/index.css`)**: Sacar el subtítulo `.eyebrow.show-d` fuera de `.hero-ctas`, alinear «Nueva salida», «Probar sin boleta» y «Ver mis salidas» en una sola fila en escritorio (`>= 900 px`) con `white-space: nowrap` y espaciado calibrado, y asegurar `white-space: nowrap` en «Mis salidas» y «Tengo un código» de `.nav-desktop`.
5. **Revisión de punta a punta y estados de error**: Corregir todas las fallas encontradas en formularios, errores sin reintento, sesión vencida (401), reintento tras fallo de lectura automática de boleta, colisión de estilos `.field`, estilos faltantes de `.summary-toggle`, enlace roto en `LoadError`, doble `<main>` en `Grupo`, fallo silencioso al copiar resumen y protecciones sincrónicas contra doble toque en todos los flujos críticos, cubriendo cada falla corregida con pruebas unitarias y E2E en móvil y escritorio.

## Technical Context

**Language/Version**: TypeScript 7.0.2 (ESM), Node 24.x, React 19.3.1  
**Primary Dependencies**: React `19.3.1`, Vite `8.4.2`, Vitest `5.1.2`, Playwright `1.66.1`, oxlint `1.97.0`, dependency-cruiser `18.7.2` (sin dependencias nuevas)  
**Storage**: PostgreSQL vía Amplify Gen 3 (sin cambios de esquema, migraciones ni políticas RLS)  
**Testing**: `npm run check` (`oxlint` + `tsc -b` + `depcruise` + `vitest run src server test`) y `npm run test:e2e` (`playwright test` contra stack local de Amplify Gen 3)  
**Target Platform**: SPA web móvil (320–430 px) y escritorio (900–1440 px) + API Node.js del mismo origen  
**Project Type**: Aplicación web full-stack (SPA Vite + API Node sobre Amplify Gen 3)  
**Performance Goals**: Carga en frío de una salida `< 1.500 ms` en local con sesión, chunk y datos en paralelo; lobby de demo con Cata, Benja y Sofi «Todos listos» en `< 2.500 ms`  
**Constraints**: Máximo 300 líneas efectivas por archivo (`oxlint`), sin `export default`, `type` (no `interface`), sin `any` ni `!`, ADR 01–04 verificados por `depcruise`, español de Chile con tuteo y mayúscula solo inicial sin emojis ni exclamaciones, sin cambios en montos/retención/RLS, sin tocar `.agents/skills/aws-amplify/` ni la cuenta AWS  
**Scale/Scope**: Mejoras focalizadas en `src/app/`, `src/components/`, `src/shared/`, `src/features/` (`inicio`, `cuenta`, `boletas`, `salida`, `minijuegos`, `grupos`, `pagos`, `salidas`) y suite `e2e/`

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Reglas vigentes en `AGENTS.md` y `docs/architecture/decisions/` (ADR 01–04):

- [x] **ADR 01 — Estructura por dominio**: `ScreenSkeleton` en `src/components/` recibe todo por props sin importar `features/`, `app/` ni `infrastructure/`. `App.tsx` y `routes.ts` solo importan `@/features/<dominio>` (su `index.ts`) o pantallas en `screens/`. Ningún feature importa internos de otro feature.
- [x] **ADR 02 — Solo `api/` habla con el servidor**: Toda comunicación HTTP sigue exclusivamente en `features/*/api/`. La deduplicación de precarga vive en los hooks/módulos de datos existentes (`useTable.ts`, `useRound.ts`, `usePagos.ts`, `useGrupo.ts`) invocando sus funciones de `api/`.
- [x] **ADR 03 — Cálculos puros en `domain/` con pruebas**: `transferDetail.ts` (`explainTransfers`), `demoGames.ts` (`pendingDemoLobbyMembers`), `errors.ts` (`failureMessage` con `status: 401`) y `routes.ts` (`parseHash`) son funciones puras sin React ni red con pruebas unitarias.
- [x] **ADR 04 — Reglas automáticas y sin atajos**: Sin comentarios `TODO`/`FIXME` (`test/comentarios.test.ts`). Cada falla corregida queda protegida por prueba unitaria o E2E.
- [x] **Reglas de `AGENTS.md` / `.oxlintrc.json`**: Exportaciones con nombre, `type` en vez de `interface`, sin `any` ni `!`, máximo 300 líneas efectivas por archivo, español de Chile con tuteo y mayúscula solo inicial sin emojis ni exclamaciones, sin dependencias nuevas.
- [x] **Reglas del alcance**: No se alteran fórmulas de montos, plazos de retención/borrado ni políticas RLS; no se toca `.agents/skills/aws-amplify/` ni la cuenta de AWS.

*Re-check post-diseño (Phase 1)*: Todas las puertas pasan tras redactar `research.md`, `data-model.md`, `contracts/ui-and-loading.md` y `quickstart.md`.

## Project Structure

### Documentation (this feature)

```text
specs/006-pulir-divider/
├── spec.md                       # Especificación funcional validada
├── checklists/
│   └── requirements.md           # Checklist de calidad (16/16 aprobados)
├── plan.md                       # Este plan de implementación
├── research.md                   # Decisiones técnicas y hallazgos de auditoría
├── data-model.md                 # Invariantes de estado cliente y caché en vuelo
├── contracts/
│   └── ui-and-loading.md         # Contratos de carga paralela, esqueletos, resumen, landing y errores
├── quickstart.md                 # Guía reproducible de validación
└── tasks.md                      # Lista ordenada de tareas (/speckit-tasks)
```

### Source Code (repository root)

```text
src/
├── app/
│   ├── App.tsx                                 # Arranque paralelo (sesión + chunk + datos), Join sin bloqueo por sesión, ScreenSkeleton
│   ├── routes.ts                               # Parser puro de hash y mapeo de ruta → variante de esqueleto y tipo de precarga
│   ├── routes.test.ts                          # Pruebas unitarias de parseHash y resolución de rutas
│   └── index.css                               # Esqueletos, fix landing desktop en 1 línea, fix colisión .field, .summary-toggle, .split-shares-wrap
├── components/
│   ├── LoadError.tsx                           # Corrige enlace "Ir a mis salidas" (#/salidas)
│   └── ScreenSkeleton.tsx                      # Esqueletos accesibles (role="status") por tipo de pantalla
├── shared/
│   ├── errors.ts                               # Traduce status 401 y "sesión venció" a mensaje claro de sesión vencida
│   └── errors.test.ts                          # Pruebas unitarias para 401, red y fallbacks
└── features/
    ├── cuenta/
    │   ├── api/session.ts                      # Deduplicación de checkSession en vuelo al arrancar
    │   └── hooks/useTable.ts                   # Deduplicación de prefetchTable en vuelo reutilizada por useTable
    ├── boletas/
    │   ├── hooks/usePhotoRead.ts               # Bloqueo sincrónico por ref contra doble envío
    │   └── screens/
    │       ├── Dividir.tsx                     # ScreenSkeleton + bloqueo sincrónico en splitEqually
    │       ├── Review.tsx                      # ScreenSkeleton + LoadError con Reintentar + role="alert" + bloqueo sincrónico
    │       └── Upload.tsx                      # Limpia input file tras lectura para reintentar misma foto + role="alert" en cámara + bloqueo sincrónico
    ├── inicio/
    │   └── screens/Home.tsx                    # Botones Nueva salida, Probar sin boleta y Ver mis salidas en una línea en desktop
    ├── salida/
    │   ├── components/
    │   │   ├── PrivacyActions.tsx              # Bloqueo sincrónico contra doble toque
    │   │   ├── Resumen.tsx                     # Una sola lista de integrantes (sin tira duplicada de fichas)
    │   │   ├── Settlement.tsx                  # Explicación de saldo propio una sola vez + detalle por contraparte
    │   │   └── ShareSummarySheet.tsx           # Estilo .summary-toggle + feedback visible al copiar texto
    │   ├── domain/
    │   │   ├── tableView.ts                    # Expone transferBreakdown usando explainTransfers
    │   │   ├── transferDetail.ts               # explainTransfers: ownLine única + líneas por contraparte
    │   │   └── transferDetail.test.ts          # Pruebas unitarias de explicación única por persona
    │   ├── hooks/useSalida.ts                    # Bloqueo sincrónico por ref contra doble toque en acciones
    │   └── screens/
    │       ├── Invitar.tsx                     # ScreenSkeleton
    │       ├── Join.tsx                        # Bloqueo sincrónico por ref contra doble toque
    │       └── Salida.tsx                        # ScreenSkeleton + manejo limpio de error en polling sin borrar salida cargada
    ├── minijuegos/
    │   ├── components/MonedaGame.tsx           # Bloqueo sincrónico contra doble toque al elegir Cara/Sello
    │   ├── domain/
    │   │   ├── demoGames.ts                    # pendingDemoLobbyMembers para marcar a los 3 en paralelo
    │   │   └── demoGames.test.ts               # Pruebas unitarias de pendingDemoLobbyMembers
    │   ├── hooks/
    │   │   ├── useDemoGames.ts                 # Registro paralelo inmediato (0 ms) de Cata, Benja y Sofi + refresco único sin carreras
    │   │   └── useRound.ts                     # Deduplicación de prefetchRounds en vuelo reutilizada por useRound
    │   └── screens/
    │       ├── Ranking.tsx                     # ScreenSkeleton + LoadError cuando falla carga inicial de rondas
    │       ├── Reflejos.tsx                    # ScreenSkeleton + LoadError cuando falla carga inicial de rondas
    │       └── Ronda.tsx                       # ScreenSkeleton + LoadError cuando falla carga inicial + bloqueo sincrónico en handleStart
    ├── grupos/
    │   ├── api/grupos.ts                       # Conserva error traducible en fetchMyGroups
    │   ├── components/NewGroupSheet.tsx        # Usa .field-label + input.field + bloqueo sincrónico
    │   ├── hooks/
    │   │   ├── useGrupo.ts                     # Caché + prefetchGroup deduplicado + bloqueo sincrónico en startOuting
    │   │   └── useGrupos.ts                    # Expone mensaje de error traducido (red / 401)
    │   ├── index.ts                            # Exporta prefetchGroup
    │   └── screens/
    │       ├── Grupo.tsx                       # ScreenSkeleton + sin <main> anidado en LoadError
    │       └── JoinGroup.tsx                   # Usa .field-label + input.field + bloqueo sincrónico
    ├── pagos/
    │   ├── components/PayoutSheet.tsx          # Bloqueo sincrónico en submit
    │   └── hooks/usePagos.ts                   # Deduplicación de prefetchPagos en vuelo + bloqueo sincrónico en markPaid/saveDetails
    └── salidas/
        ├── api/salidas.ts                      # Conserva error traducible en fetchOutings
        ├── components/
        │   ├── DeleteSalida.tsx                # Bloqueo sincrónico en confirm
        │   └── NewBillSheet.tsx                # role="alert" en error
        ├── hooks/
        │   ├── useNewBill.ts                   # Bloqueo sincrónico contra doble toque en create
        │   └── useSalidas.ts                   # Expone mensaje de error traducido (red / 401)
        └── screens/Salidas.tsx                 # ScreenSkeleton en vez de LogoLoader + mensaje de error traducido

e2e/
├── cold-load.spec.ts                           # Presupuesto de carga en frío, paralelismo y cero LogoLoader
├── polish-fixes.spec.ts                        # Pruebas E2E para landing desktop, resumen sin duplicados, lobby demo rápido, errores y doble toque
└── demo-and-units.spec.ts                      # Afinamiento del umbral rápido del lobby demo
```

**Structure Decision**: Se mantiene intacta la arquitectura por dominio de Divider, incorporando solo dos archivos pequeños nuevos (`src/app/routes.ts` y `src/components/ScreenSkeleton.tsx`) para mantener `App.tsx` holgadamente bajo 300 líneas y asegurar que el componente de esqueleto sea 100% presentacional conforme a ADR 01.

## Complexity Tracking

No aplica: todas las reglas de arquitectura, lint, tamaño de archivo y pruebas se cumplen sin excepciones.
