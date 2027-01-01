# Implementation Plan: Monto fijo de recargo, ruleta y cara o sello en minijuegos

**Branch**: `feat/minijuegos-monto-ruleta-moneda` | **Date**: 2026-12-30 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `specs/002-minijuegos-monto-ruleta-moneda/spec.md`

## Summary

Extender el dominio `minijuegos` y su integración con `salida` en tres frentes cohesivos sin romper rondas históricas ni los invariantes de cierre:

1. **Recargo por monto fijo (`castigo_kind = 'monto'`)**: agregar `castigo_amount` a `public.game_rounds`, ampliar `create_game_round` y `RecargoPicker` para elegir entre sin recargo, porcentaje o monto fijo (con sugerencias y campo libre), y calcular el reparto en `domain/payout.ts` dividiendo el monto fijo en partes iguales entre los empatados en último lugar y descontándolo parejo entre los demás con tope a sus montos totales.
2. **Minijuego «Ruleta» (`ruleta`)**: agregar `ruleta` al catálogo (con portada y colores propios), exigir al menos 2 jugadores presentes en sala al iniciar, sortear de forma uniforme e inmutable al ganador (`target_user_id`) en Postgres dentro de `create_game_round`, animar una ruleta SVG sincronizada en `RuletaGame.tsx`, y dejar al ganador en `$0` (consumo + propina) repartiendo su parte en partes iguales entre los demás participantes.
3. **Minijuego «Cara o sello» (`moneda`)**: agregar `moneda` al catálogo, permitir al anfitrión elegir en el lobby qué jugador presente se la juega (`TargetPicker`) sincronizado en vivo para que toda la sala confirme «Estoy listo» en señal de acuerdo, permitir solo al retador elegir Cara o Sello mediante la RPC idempotente `flip_round_coin` mientras el resto observa en vivo (`MonedaGame.tsx`), y aplicar `$0` (si gana) o `2×` topado al saldo absorbible del resto (si pierde) sobre consumo más propina.

## Technical Context

**Language/Version**: TypeScript 7.0.2 (ESM), Node 24.x, React 19.3.1, PostgreSQL (migraciones SQL)  
**Primary Dependencies**: React `19.3.1`, Vite `8.4.2`, Vitest `5.1.2`, Playwright `1.66.1`, oxlint `1.97.0`, dependency-cruiser `18.7.2` (sin dependencias nuevas)  
**Storage**: PostgreSQL vía Amplify Gen 3 (`public.game_rounds`, `public.game_scores`, `public.lobby_presence`, RPCs `create_game_round`, `flip_round_coin`, `submit_game_score`)  
**Testing**: `npm run check` (`oxlint` + `tsc -b` + `depcruise` + `vitest run src server test`) y `npm run test:e2e` (`playwright test`)  
**Target Platform**: SPA web móvil/escritorio (Vite + React) + API Node.js del mismo origen  
**Project Type**: Aplicación web full-stack (SPA + migraciones SQL con RLS/RPC)  
**Performance Goals**: Cálculos de reparto `< 1 ms`, polling rápido de observación (`1,5 s`) solo mientras se espera el lanzamiento de moneda, animaciones CSS/SVG a 60 fps con soporte `prefers-reduced-motion`  
**Constraints**: Máximo 300 líneas efectivas por archivo (`oxlint`), sin `export default`, `type` en vez de `interface`, sin `any` ni `!`, ADR 01–04 verificados por `depcruise` y `test/`, textos en español de Chile con tuteo y mayúscula solo inicial sin emojis ni exclamaciones, sin nuevas dependencias npm  
**Scale/Scope**: 1 migración SQL, módulo `src/features/minijuegos/` (domain, api, hooks, components, screens), ajuste acotado en `src/features/salida/` (`tableView.ts`, `EveryoneOwes.tsx`, `useSalida.ts`), estilos en `src/app/index.css` y pruebas unitarias + E2E

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Las reglas vigentes del proyecto están en `AGENTS.md` y `docs/architecture/decisions/` (ADR 01–04):

- [x] **ADR 01 — Estructura por dominio**: Todo lo nuevo de minijuegos vive en `src/features/minijuegos/`. `salida` sigue importando exclusivamente desde `@/features/minijuegos`.
- [x] **ADR 02 — Solo `api/` habla con el servidor**: Las llamadas RPC (`create_game_round`, `flip_round_coin`, `submit_game_score`, `heartbeat_lobby`) permanecen exclusivamente en `src/features/minijuegos/api/rounds.ts`.
- [x] **ADR 03 — Cálculos puros en `domain/` con pruebas**: `games.ts` y `payout.ts` son funciones puras sin React ni red, con pruebas unitarias exhaustivas (`games.test.ts` y `payout.test.ts`).
- [x] **ADR 04 — Reglas automáticas y sin atajos**: Sin comentarios `TODO`/`FIXME`/atajos (`test/comentarios.test.ts`). Todo verificado por `npm run check` y `npm run test:e2e`.
- [x] **Reglas de `AGENTS.md` / `.oxlintrc.json`**: Exportaciones con nombre, `type` (no `interface`), sin `any` ni `!`, máximo 300 líneas efectivas por archivo (se extraen `payout.ts`, `TargetPicker.tsx`, `RuletaGame.tsx`, `MonedaGame.tsx` y `RoundOutcome.tsx`), español de Chile con tuteo y mayúscula inicial sin emojis ni exclamaciones, sin dependencias nuevas.

*Re-check post-diseño (Phase 1)*: Todas las puertas siguen en verde tras definir `data-model.md` y `contracts/minigames.md`. No existen violaciones ni excepciones que justificar.

## Project Structure

### Documentation (this feature)

```text
specs/002-minijuegos-monto-ruleta-moneda/
├── spec.md                       # Especificación funcional aclarada y validada
├── checklists/
│   └── requirements.md           # Checklist de calidad (16/16 aprobados)
├── plan.md                       # Este plan de implementación
├── research.md                   # Decisiones técnicas y alternativas evaluadas
├── data-model.md                 # Entidades, restricciones e invariantes
├── contracts/
│   └── minigames.md              # Contratos RPC SQL, API cliente y componentes UI
├── quickstart.md                 # Guía de validación y pruebas
└── tasks.md                      # Lista ordenada de tareas (/speckit-tasks)
```

### Source Code (repository root)

```text
migrations/
└── 20261230130000_minigames_fixed_roulette_coin.sql  # Columnas, constraints, create_game_round, flip_round_coin, submit_game_score

src/
├── app/
│   └── index.css                                     # Estilos para monto fijo, ruleta SVG y moneda 3D (con prefers-reduced-motion)
└── features/
    ├── minijuegos/
    │   ├── index.ts                                  # Re-exporta utilidades públicas de dominio/api/hooks
    │   ├── api/
    │   │   ├── rounds.ts                             # createRound ampliado + flipRoundCoin
    │   │   └── rounds.test.ts                        # Pruebas de contratos RPC en rounds.ts
    │   ├── domain/
    │   │   ├── games.ts                              # Catálogo de 10 juegos, tipos, computeLeaderboard, latestCompletedRound, computeTableLeaderboard
    │   │   ├── games.test.ts                         # Pruebas de leaderboard, elegibilidad y tabla general con juegos de azar
    │   │   ├── payout.ts                             # computeRoundSurcharge y applyRoundSurcharge (recargo %, monto fijo, ruleta, moneda)
    │   │   ├── payout.test.ts                        # Pruebas exhaustivas de invariantes (suma cero, no negativos, empates, propina)
    │   │   └── gameCopy.ts                           # Textos de fases para los 10 juegos
    │   ├── hooks/
    │   │   └── useRound.ts                           # DraftConfig con amount y target, start(), flipCoin(), polling rápido en espera de moneda
    │   ├── components/
    │   │   ├── GameCover.tsx                         # Portadas y paletas de ruleta y moneda
    │   │   ├── RecargoPicker.tsx                     # Sin recargo, porcentaje y monto fijo (atajos + campo libre)
    │   │   ├── TargetPicker.tsx                      # Selector de retador para Cara o sello en lobby
    │   │   ├── RuletaGame.tsx                        # Animación SVG de ruleta sincronizada + resultado
    │   │   ├── MonedaGame.tsx                        # Elección Cara/Sello (retador) + observación en vivo + animación moneda 3D
    │   │   ├── RoundOutcome.tsx                      # Tarjetas de resultado/desglose de recargo fijo, ruleta y moneda para Ranking
    │   │   └── Standings.tsx                         # Historial de rondas formateando juegos de azar sin «ms»
    │   └── screens/
    │       ├── Ronda.tsx                             # Lobby con monto fijo, selector de retador, mínimo 2 jugadores y badges en vivo
    │       ├── Reflejos.tsx                          # Despacha a RuletaGame / MonedaGame además de juegos de habilidad/ritmo
    │       └── Ranking.tsx                           # Integra RoundOutcome y totals (consumo + propina)
    └── salida/
        ├── domain/
        │   ├── tableView.ts                          # Pasa closingAmounts como totals a computeRoundSurcharge; soporta breakdown con $0
        │   └── tableView.test.ts                     # Pruebas de Resumen/cierre con monto fijo, ruleta y moneda
        └── components/
            └── EveryoneOwes.tsx                      # Muestra monto cuando finalOf > 0 o tiene ajuste de juego aunque owed sea 0

e2e/
├── minigames.spec.ts                                 # Carrusel de 10 juegos, recargo fijo, ruleta 2 jugadores y cara o sello 2 jugadores
└── closing-amounts.spec.ts                           # Mantiene cobertura existente y valida cierre con los nuevos modos
```

**Structure Decision**: Se mantiene íntegramente la arquitectura por dominio de Divider (ADR 01–04), creando módulos pequeños dentro de `src/features/minijuegos/` para mantener cada archivo claramente por debajo de las 300 líneas efectivas.

## Complexity Tracking

No aplica: todas las puertas de arquitectura, lint y pruebas se cumplen sin excepciones.
