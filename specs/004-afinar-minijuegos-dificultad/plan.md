# Implementation Plan: Afinar minijuegos y nivel Difícil

**Branch**: `004-afinar-minijuegos-dificultad` | **Date**: 2026-12-30 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `specs/004-afinar-minijuegos-dificultad/spec.md`

## Summary

Afinar los 8 minijuegos clásicos de Divider, introducir el nivel **Difícil** seleccionable en el lobby, garantizar tableros idénticos por semilla de ronda y sumar práctica única previa, manteniendo la arquitectura por dominio (ADR 01–04) y la landing al día:

1. **Semillas deterministas (`domain/seed.ts`, `domain/timing.ts`, `domain/boards.ts`)**: PRNG determinista puro (FNV-1a + Mulberry32) sembrado con `round.id` + `game` + `difficulty` para que todos los jugadores de una ronda reciban exactamente el mismo tablero, objetivo o espera.
2. **Nivel Normal / Difícil en BD, lobby y carrusel en la misma tarjeta**: columna `difficulty` (`normal` | `dificil`) en `public.game_rounds`, sincronización en `lobby_presence.draft`, transición en la misma hoja modal (`GameConfig.tsx`) desde el carrusel de juegos al carrusel de dificultad con `CoverFlow`, botón de nivel junto al recargo en `Ronda.tsx`, e insignia visible para toda la sala, juego, cuenta regresiva y ranking.
3. **Práctica única previa**: reutilización del motor jugable (`SkillGame.tsx`) desde el lobby en modo práctica efímero (`PracticeSession`) limitado a 1 intento por `(billId, readyKey, game, difficulty)` en `sessionStorage`, sin escritura al servidor y con cierre automático si el anfitrión inicia la ronda.
4. **Reglas afinadas y Difícil para los 8 juegos + rangos de puntaje por nivel**: penalizaciones reales en Reflejos (+300 ms también en Normal, espera 1,5–6 s y señal falsa colorblind-safe en Difícil) y Memoria (+500 ms también en Normal, 8 pares y vistazo 400 ms en Difícil), Pulso (objetivo 4–9 s por semilla y reloj oculto a 0,5 s), Latido grupal (aceleración a mitad, sin pulso visual en los últimos 3 toques, sin recargo), Puntería (blancos más chicos, expiración a 1,2 s con error, últimos 3 móviles respetando `prefers-reduced-motion`), Orden (16→1 en 4×4), Colores (12 palabras con cambio de regla a mitad y aviso en pantalla, tintas aptas para daltonismo) y El distinto (8 tableros hasta 6×6 y delta hasta 4), con límites `min`/`max` por nivel alineados entre `games.ts` y SQL.
5. **Seguridad y landing**: límite de peticiones (`game`) en `server/data.ts` + `take_guest_rate_limit` para RPCs de escritura de minijuegos (incluyendo `flip_round_coin`), RLS intacta, y actualización de `Home.tsx` con los 10 juegos, niveles, práctica y recargo en monto fijo.

## Technical Context

**Language/Version**: TypeScript 7.0.2 (ESM), Node 24.x, React 19.3.1, PostgreSQL (migraciones SQL)  
**Primary Dependencies**: React `19.3.1`, Vite `8.4.2`, Vitest `5.1.2`, Playwright `1.66.1`, oxlint `1.97.0`, dependency-cruiser `18.7.2` (sin dependencias nuevas)  
**Storage**: PostgreSQL vía Amplify Gen 3 (`public.game_rounds`, `public.game_scores`, `public.lobby_presence`, `private.guest_rate_limits`; RPCs `create_game_round`, `submit_game_score`, `flip_round_coin`, `take_guest_rate_limit`)  
**Testing**: `npm run check` (`oxlint` + `tsc -b` + `depcruise` + `vitest run src server test`) y `npm run test:e2e` (`playwright test`)  
**Target Platform**: SPA web móvil/escritorio (Vite + React) + API Node.js del mismo origen  
**Project Type**: Aplicación web full-stack (SPA + migraciones SQL con RLS/RPC)  
**Performance Goals**: Generación determinista de tableros `< 1 ms`, animaciones CSS/rAF a 60 fps con respeto estricto a `prefers-reduced-motion: reduce`, sin desborde en pantallas desde 320 px  
**Constraints**: Máximo 300 líneas efectivas por archivo (`oxlint`), sin `export default`, `type` en vez de `interface`, sin `any` ni `!`, ADR 01–04 verificados por `depcruise` y `test/`, textos en español de Chile con tuteo y mayúscula solo inicial sin emojis ni exclamaciones, sin nuevas dependencias npm, sin tocar `.agents/skills/aws-amplify/` ni la cuenta de AWS  
**Scale/Scope**: 1 migración SQL (`20261230150000_minigames_difficulty_and_seeds.sql`), `server/data.ts` + `server/auth/backend.ts`, `src/features/minijuegos/`, `src/features/inicio/screens/Home.tsx`, `src/app/index.css` y pruebas unitarias + E2E

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Las reglas vigentes del proyecto están en `AGENTS.md` y `docs/architecture/decisions/` (ADR 01–04):

- [x] **ADR 01 — Estructura por dominio**: Todo lo nuevo de minijuegos vive en `src/features/minijuegos/`. `Home.tsx` en `src/features/inicio/` no importa internos de `minijuegos`. `src/components/` sigue recibiendo todo por props.
- [x] **ADR 02 — Solo `api/` habla con el servidor**: Las llamadas RPC (`create_game_round`, `flip_round_coin`, `submit_game_score`, `heartbeat_lobby`) viven solo en `src/features/minijuegos/api/rounds.ts`.
- [x] **ADR 03 — Cálculos puros en `domain/` con pruebas**: `seed.ts`, `timing.ts`, `boards.ts` y `games.ts` son módulos puros sin React ni red, cubiertos por pruebas unitarias de semillas, reglas y rangos de puntaje (incluyendo paridad TS/SQL).
- [x] **ADR 04 — Reglas automáticas y sin atajos**: Sin comentarios `TODO`/`FIXME`/atajos (`test/comentarios.test.ts`). Todo validado por `npm run check` y `npm run test:e2e`.
- [x] **Reglas de `AGENTS.md` / `.oxlintrc.json`**: Exportaciones con nombre, `type` (no `interface`), sin `any` ni `!`, máximo 300 líneas efectivas por archivo (se extrae `SkillGame.tsx`, `seed.ts`, `timing.ts` y `practice.ts` para mantener `Reflejos.tsx`, `Ronda.tsx`, `games.ts` y `boards.ts` holgadamente bajo 300 líneas), español de Chile con tuteo y mayúscula inicial sin emojis ni exclamaciones, dependencias con versión exacta (sin añadir nuevas).
- [x] **Seguridad**: RLS en todas las tablas nuevas/existentes y límite de peticiones (`game`) para `create_game_round`, `submit_game_score` y `flip_round_coin`.

*Re-check post-diseño (Phase 1)*: Todas las puertas siguen en verde tras definir `data-model.md` y `contracts/minigames.md`. Ningún archivo supera 300 líneas efectivas ni rompe fronteras de capas.

## Project Structure

### Documentation (this feature)

```text
specs/004-afinar-minijuegos-dificultad/
├── spec.md                       # Especificación funcional validada
├── checklists/
│   └── requirements.md           # Checklist de calidad (16/16 aprobados)
├── plan.md                       # Este plan de implementación
├── research.md                   # Decisiones técnicas y alternativas evaluadas
├── data-model.md                 # Entidades, restricciones e invariantes
├── contracts/
│   └── minigames.md              # Contratos SQL, API cliente, dominio y UI
├── quickstart.md                 # Guía de validación y pruebas
└── tasks.md                      # Lista ordenada de tareas (/speckit-tasks)
```

### Source Code (repository root)

```text
migrations/
└── 20261230150000_minigames_difficulty_and_seeds.sql  # difficulty en game_rounds, bounds por nivel en game_scores/submit_game_score, create_game_round y rate limit 'game'

server/
├── auth/
│   └── backend.ts                                     # RateLimitAction incluye 'game'
├── data.ts                                            # Incluye flip_round_coin en procedures y consumeRateLimit('game') en escrituras de minijuegos
└── handler.test.ts                                    # Pruebas de rate limit 'game' para create_game_round, submit_game_score y flip_round_coin

src/
├── app/
│   └── index.css                                      # Estilos transición carrusel dificultad, badge nivel, blancos chicos/móviles, alerta cambio regla, señal falsa, 4x4/6x6 y prefers-reduced-motion
└── features/
    ├── inicio/
    │   └── screens/
    │       ├── Home.tsx                               # Landing con 10 juegos, niveles, práctica y recargo en monto fijo
    │       └── Home.test.ts                           # Pruebas de cobertura de contenido actualizado en landing
    └── minijuegos/
        ├── api/
        │   ├── rounds.ts                              # createRound envía p_difficulty
        │   └── rounds.test.ts                         # Verifica envío de p_difficulty
        ├── domain/
        │   ├── seed.ts                                # Hash FNV-1a + PRNG Mulberry32 determinista
        │   ├── seed.test.ts                           # Pruebas de determinismo, dispersión y semillas por ronda
        │   ├── games.ts                               # GameDifficulty, rangos min/max por nivel, plausible y computeLeaderboard con nivel
        │   ├── games.test.ts                          # Pruebas de rangos por nivel + paridad con migración SQL
        │   ├── timing.ts                              # Reflejos (espera, señal falsa, penalización 300 ms), Pulso (objetivo 4–9 s, ocultamiento 0,5/1,5 s), Latido (aceleración y desfase)
        │   ├── timing.test.ts                         # Pruebas deterministas de Reflejos, Pulso y Latido en Normal y Difícil
        │   ├── boards.ts                              # Configs Normal/Difícil, semillas y puntaje para Puntería, Orden, Colores, Memoria (8 pares, +500 ms), El distinto (8 tableros 6x6 delta 4)
        │   ├── boards.test.ts                         # Pruebas de semillas, invariantes, daltonismo y puntajes de los 5 tableros en Normal y Difícil
        │   ├── gameCopy.ts                            # Textos e instrucciones adaptados a Normal y Difícil
        │   └── practice.ts                            # Clave y almacenamiento de práctica única en sessionStorage
        ├── hooks/
        │   ├── useRound.ts                            # DraftConfig con difficulty, sincronización en vivo y start() con difficulty
        │   ├── useBoard.ts                            # Soporta difficulty, seed, refs seguros contra cierres obsoletos y avance con error
        │   └── useReducedMotion.ts                    # Hook reactivo a prefers-reduced-motion: reduce
        ├── components/
        │   ├── GameConfig.tsx                         # Transición en la misma card: paso 1 carrusel juegos → paso 2 carrusel dificultad (CoverFlow)
        │   ├── GameCover.tsx                          # Portadas de juegos + portadas Normal/Difícil y arte de señal falsa
        │   ├── SkillGame.tsx                          # Motor jugable compartido para ronda real y modo práctica (Reflejos, Pulso, Latido y tableros)
        │   ├── Standings.tsx                          # Etiqueta de nivel Difícil en historial de rondas
        │   └── boards/
        │       ├── Board.tsx                          # Pasa seed y difficulty al tablero activo
        │       ├── Punteria.tsx                       # Blancos chicos, timeout 1,2 s con error, últimos 3 móviles sin movimiento si reduced-motion
        │       ├── Orden.tsx                          # 12 (1→12) en Normal; 16 (16→1) en 4×4 en Difícil
        │       ├── Colores.tsx                        # 8 palabras en Normal; 12 en Difícil con cambio de regla a mitad y aviso en pantalla
        │       ├── Memoria.tsx                        # +500 ms por error en ambos niveles; 8 pares (8 formas) y vistazo 400 ms en Difícil
        │       └── Distinto.tsx                       # 6 tableros en Normal; 8 tableros hasta 6×6 y delta 4 en Difícil
        └── screens/
            ├── Ronda.tsx                              # Botón de nivel junto al recargo, insignia visible a todos, botón Practicar y cierre automático al partir ronda
            ├── Reflejos.tsx                           # Envoltorio de ronda real usando SkillGame (o RuletaGame/MonedaGame)
            └── Ranking.tsx                            # Muestra el nivel en el encabezado de la ronda

e2e/
└── minigames.spec.ts                                  # Transición carrusel juego→dificultad, nivel en lobby/invitado, práctica única, juegos en Normal y Difícil
```

**Structure Decision**: Se preserva la estructura por dominio existente de Divider, extrayendo `seed.ts`, `timing.ts`, `practice.ts` y `SkillGame.tsx` dentro de `src/features/minijuegos/` para que el código compartido entre ronda real y práctica sea único, testeable en aislamiento y con todos los archivos muy por debajo del límite de 300 líneas efectivas.

## Complexity Tracking

No aplica: todas las reglas de arquitectura, lint, seguridad y pruebas se cumplen sin excepciones.
