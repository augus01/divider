# Quickstart Validation Guide: Monto fijo, ruleta y cara o sello

**Feature**: `002-minijuegos-monto-ruleta-moneda`  
**Date**: 2026-12-30

## Prerequisites

- Node 24.x (`npm install` ya ejecutado).
- Entorno local configurado para E2E (Postgres + API + Vite según [README.md](../../README.md)).
- Migración [20261230130000_minigames_fixed_roulette_coin.sql](../../migrations/20261230130000_minigames_fixed_roulette_coin.sql) aplicada en la base de datos local antes de correr E2E.

## 1. Validación estática, capas y pruebas unitarias

```powershell
npm run check
```

Valida:
- `oxlint` (sin `any`, sin `!`, `type` en vez de `interface`, máximo 300 líneas efectivas por archivo, sin `export default`).
- `tsc -b` (tipos estrictos en frontend y servidor).
- `depcruise` (fronteras ADR 01–03: `domain/` puro, HTTP solo en `api/`, importaciones entre features solo vía `index.ts`).
- `vitest run src server test` incluyendo pruebas de:
  - Recargo por monto fijo (único último, empate dividido en partes iguales con pesos sobrantes, tope contra capacidad de los demás).
  - Ruleta (ganador en `$0` incluyendo propina, reparto equitativo entre los demás, ganador con `$0` de consumo).
  - Cara o sello (retador gana → `$0` + reparto equitativo; retador pierde → doble o tope absorbible + descuento equitativo; ronda pendiente no reemplaza anterior).
  - Integración en `tableView.test.ts` (Resumen, desglose y cierre con propina).
  - Reglas automáticas (`test/capas.test.ts` y `test/comentarios.test.ts`).

## 2. Validación de compilación de producción

```powershell
npm run build
```

Verifica compilación de cliente Vite y bundle de servidor.

## 3. Validación End-to-End (Playwright)

```powershell
npm run test:e2e -- e2e/minigames.spec.ts e2e/closing-amounts.spec.ts
```

Escenarios cubiertos de extremo a extremo:
1. **Carrusel y recargo fijo en lobby**: Selección de los 10 juegos en `CoverFlow`, configuración de recargo porcentual y recargo con monto fijo (atajo y monto libre), sincronización y bloqueo de recargo en juegos de azar.
2. **Ruleta con 2+ integrantes**: Validación de mínimo 2 personas en sala, confirmación de «Estoy listo» por toda la sala, inicio sincronizado, mismo ganador visible en todos los contextos tras la animación y tras recargar, y cierre con el ganador en `$0` y el resto absorbiendo su parte en partes iguales.
3. **Cara o sello con 2+ integrantes**: Elección del retador en lobby visible para todos antes de confirmar «Estoy listo», vista de observación en el resto mientras el retador elige Cara o Sello, lanzamiento inmutable sincronizado en ambos dispositivos, y verificación en Resumen y cierre (`$0` si ganó, doble o tope si perdió) conservando el total exacto de la salida.
4. **Cierre con recargo fijo y propina**: Verificación de que el resumen previo y los montos guardados al cerrar coinciden al peso exacto entre todos los integrantes.
