# Implementation Plan: Grupos recurrentes, resumen para compartir, observabilidad, juegos en demo y soltar unidades

**Branch**: `003-grupos-resumen-cloudwatch-demo` | **Date**: 2026-12-30 | **Spec**: [spec.md](./spec.md)

## Summary

Implementar cinco mejoras cohesivas sobre Divider en un solo feature respetando `AGENTS.md`, RLS y límites de frecuencia:
1. **Grupos recurrentes** (`src/features/grupos/` + migración SQL): creación/unión con sesión de invitado, nueva salida en un toque visible en «Mis salidas» para todo el grupo sin escanear otro QR, saldo acumulado neto entre salidas cerradas y retención de 90 días sin actividad alineada en `retention.ts`, purga SQL y `/privacidad`.
2. **Resumen para enviar** (`src/shared/summary.ts` + `server/summary.ts` + `ShareSummarySheet.tsx`): botón «Compartir resumen» en salidas cerradas con redacción en tono chileno vía Nova Pro en Bedrock, verificación numérica estricta con fallback automático a plantilla fija y datos bancarios excluidos por defecto (opcionales en cliente sin enviarlos a Bedrock).
3. **Observabilidad CloudWatch** (`server/metrics.ts` + `docs/OBSERVABILIDAD.md`): emisión de 6 métricas de negocio en formato CloudWatch EMF por stdout (`<= 10` métricas propias en capa gratuita) y documentación con JSON válidos de dashboard y alarma de errores 5xx.
4. **Juegos en la demo** (`demo_lobby_ready`, `demo_submit_score`, `demo_flip_coin` + `demoGames.ts` + `useDemoGames.ts`): Cata, Benja y Sofi entran solos al lobby, dan «Listo» y juegan con resultados creíbles en todos los minijuegos (incluidos Ruleta y Cara o sello), aplicando el recargo al resumen y prohibidos en salidas reales.
5. **Soltar unidades sin ruido** (`ItemList.tsx`): al completarse las unidades de un ítem con `qty > 1`, reemplazar el stepper con `+` deshabilitado por un botón directo «Soltar» / «Soltar 1» y mover «Editar división» al detalle expandido de participantes.

## Technical Context

**Language/Version**: TypeScript 7.0.2 (strict), Node.js 24, React 19.3.1, PostgreSQL (Amplify Gen 3).
**Primary Dependencies**: `@aws-sdk/client-bedrock-runtime` (3.1198.0), `@aws-sdk/client-s3` (3.1198.0), `@aws-amplifygen3/auth-js` (1.0.0), `@aws-amplifygen3/backend-client-js` (1.0.0), `qrcode-generator` (1.4.4). Sin nuevas dependencias externas.
**Storage**: PostgreSQL con RLS y procedimientos `security definer` vía Amplify Gen 3 Data API.
**Testing**: Vitest 5.1.2 (unitarias de dominio, servidor y contrato), Playwright 1.66.1 (E2E contra stack local Amplify Gen 3), `oxlint` + `tsc -b` + `dependency-cruiser`.
**Target Platform**: SPA móvil/escritorio (Vite 8) + API Node.js en Amplify Gen 3 Hosting.
**Project Type**: Aplicación web full-stack (SPA + Node API + migraciones SQL).
**Performance Goals**: Cambio instantáneo entre pestañas, resúmenes bajo 12 s con fallback inmediato, EMF sin bloqueo de I/O.
**Constraints**: Máximo 300 líneas efectivas por archivo; sin `export default`, `interface`, `any` ni `!`; español de Chile con tuteo sin emojis ni exclamaciones; RLS y rate limit en todo lo nuevo; máx. 10 métricas propias en CloudWatch; no tocar `.agents/skills/aws-amplify/` ni recursos AWS.

## Constitution Check

*GATE: Evaluado antes y después del diseño contra `AGENTS.md` y los 4 ADRs del repositorio.*

- **ADR 01 (Estructura por dominio)**: Grupos vive en `src/features/grupos/` con `index.ts` público; `depcruise` verifica ausencia de cruces internos y ciclos. **PASS**.
- **ADR 02 (Datos solo en `api/`)**: Todas las llamadas HTTP y RPC de grupos, resumen y juegos demo van en `src/features/*/api/`. **PASS**.
- **ADR 03 (Cálculos puros en `domain/`)**: Saldo acumulado (`grupos/domain/balance.ts`), puntajes demo (`minijuegos/domain/demoGames.ts`) y verificación/plantilla de resumen (`shared/summary.ts`) son funciones puras con pruebas Vitest. **PASS**.
- **ADR 04 (Reglas automáticas)**: Pruebas automáticas cubren alineación de retención (90 días), tope `<= 10` métricas EMF, validación de JSON en `docs/OBSERVABILIDAD.md` y cero comentarios atajo. **PASS**.
- **Seguridad y límites**: RLS en `groups` y `group_members`, guards SQL impidiendo simulados en salidas reales, y rate limit `group`, `summary` y `demo`. **PASS**.

## Project Structure

### Documentation (this feature)

```text
specs/003-grupos-resumen-cloudwatch-demo/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── api-and-rpc.md
├── checklists/
│   └── requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
migrations/
└── 20261230160000_groups_and_demo_games.sql

docs/
└── OBSERVABILIDAD.md

server/
├── metrics.ts
├── metrics.test.ts
├── summary.ts
├── summary.test.ts
├── data.ts                      # whitelist tables/RPCs, rate limits, EMF BillsClosed
├── handler.ts                   # ruta POST /api/bills/:billId/summary
├── auth/backend.ts              # acciones de rate limit group y summary
└── receipts/
    ├── routes.ts                # emisión EMF de OCR (conteo, segundos, cuadratura, tokens)
    └── services.ts              # retorno de usage de Bedrock Converse

src/
├── shared/
│   ├── retention.ts             # GROUP_INACTIVE_DAYS = 90
│   ├── retention.test.ts
│   ├── summary.ts               # plantilla fija, verificación numérica y formato bancario
│   └── summary.test.ts
├── app/
│   ├── App.tsx                  # rutas #/grupos/:id y #/g/:code
│   └── index.css                # estilos para grupos, sheet de resumen y soltar unidad
└── features/
    ├── cuenta/
    │   └── domain/types.ts      # Bill.group_id
    ├── grupos/
    │   ├── index.ts
    │   ├── api/grupos.ts
    │   ├── domain/balance.ts
    │   ├── domain/balance.test.ts
    │   ├── hooks/useGrupos.ts
    │   ├── hooks/useGrupo.ts
    │   ├── components/NewGroupSheet.tsx
    │   ├── components/GroupsSection.tsx
    │   └── screens/
    │       ├── Grupo.tsx
    │       └── JoinGroup.tsx
    ├── salidas/
    │   ├── api/salidas.ts       # incluir salidas creadas desde grupo
    │   ├── hooks/useSalidas.ts
    │   └── screens/Salidas.tsx  # sección Grupos en Mis salidas
    ├── salida/
    │   ├── api/summary.ts
    │   ├── components/ItemList.tsx        # UX limpia para soltar unidades
    │   ├── components/Resumen.tsx         # botón «Compartir resumen» en cerradas
    │   └── components/ShareSummarySheet.tsx
    ├── minijuegos/
    │   ├── api/rounds.ts                  # demo_lobby_ready, demo_submit_score, demo_flip_coin
    │   ├── domain/demoGames.ts
    │   ├── domain/demoGames.test.ts
    │   ├── hooks/useDemoGames.ts
    │   ├── screens/Ronda.tsx
    │   ├── screens/Reflejos.tsx
    │   └── screens/Ranking.tsx
    └── privacidad/
        ├── screens/Privacidad.tsx         # mencionar 90 días sin actividad para grupos
        └── privacidad.test.ts

e2e/
├── demo-and-units.spec.ts                 # actualizado para nueva UX de soltar + juegos demo
└── groups-and-summary.spec.ts             # nuevo e2e de grupos y compartir resumen
```

**Structure Decision**: Se mantiene la arquitectura modular existente por dominio (`src/features/<dominio>/`) junto al servidor Node (`server/`) y migraciones SQL (`migrations/`), evitando dependencias nuevas y manteniendo cada archivo bajo 300 líneas efectivas.

## Complexity Tracking

Sin violaciones a `AGENTS.md` ni a los ADRs.
