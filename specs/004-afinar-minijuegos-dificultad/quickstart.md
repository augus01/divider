# Quickstart & Validation Guide: Afinar minijuegos y nivel Difícil

## Prerrequisitos

- Node.js 24, npm, Docker y AWS CLI v2 con `aws amplifygen3` (backend local; no requiere cuenta AWS).
- Dependencias instaladas con `npm ci`.

## 1. Verificación estática, capas y pruebas unitarias

```bash
npm run check
```

Valida en un solo paso:
- `oxlint` (máximo 300 líneas efectivas, sin `export default`, `type`, sin `any`/`!`).
- `tsc -b` (tipos estrictos cliente y servidor).
- `depcruise` (ADR 01–03: fronteras de features, `domain/` puro, `api/` único contacto HTTP).
- `vitest run src server test`:
  - Determinismo de semillas por ronda (`seed.test.ts`, `timing.test.ts`, `boards.test.ts`).
  - Puntajes y reglas Normal/Difícil de los 8 juegos + paridad `min`/`max` con SQL (`games.test.ts`, `timing.test.ts`, `boards.test.ts`).
  - Límite de peticiones `game` en API (`server/handler.test.ts`).
  - Contrato RPC `createRound` con `p_difficulty` (`rounds.test.ts`).
  - Contenido actualizado de la landing (`Home.test.ts`).

## 2. Compilación de producción

```bash
npm run build
```

## 3. Verificación SQL y pruebas E2E con stack local

```bash
DIVIDER_LOCAL_RECEIPTS=1 aws amplifygen3 local run
aws amplifygen3 local db lint --level error --fail-on error
npm run test:e2e
aws amplifygen3 local stop
```

Escenarios clave cubiertos en `e2e/minigames.spec.ts`:
1. Selección de juego clásico y transición en la misma tarjeta al carrusel de dificultad (`Normal` / `Difícil`), más acceso directo desde el botón `Nivel` junto al recargo.
2. Sincronización en vivo del nivel `Difícil` entre anfitrión e invitado en el lobby.
3. Modo `Práctica` antes de la ronda: juega sin guardar puntaje y queda bloqueado como `Práctica usada`.
4. Partidas completas de los juegos en Normal y en Difícil (incluyendo Orden 16→1, Colores con cambio de regla, Memoria con 8 pares y castigo por error, El distinto con 8 tableros hasta 6×6, Puntería con blancos chicos/móviles y expiración, Reflejos con penalización por adelantarse, Pulso con objetivo variable y Latido acelerado sin recargo) y guardado correcto en el ranking.
5. Sin desborde horizontal/vertical en 320 px y 390 px, y sin movimiento en Puntería Difícil bajo `reducedMotion: "reduce"`.
6. Landing (`/como-funciona`) mostrando los 10 juegos y el recargo en monto fijo.
