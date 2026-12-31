# Quickstart Validation Guide

**Feature**: `003-grupos-resumen-cloudwatch-demo` | **Spec**: [spec.md](./spec.md)

## Prerrequisitos

- Node.js 24, npm y Docker activos.
- Stack local de Amplify Gen 3 levantado (`DIVIDER_LOCAL_RECEIPTS=1 aws amplifygen3 local run`) con migraciones aplicadas.
- Navegador Playwright instalado (`npx playwright install chromium`).

## 1. Verificación estática, capas y pruebas unitarias

```bash
npm run check
npm run build
```

Valida:
- `oxlint` (máx. 300 líneas sin comentarios/blancos, named exports, `type`, sin `any`, sin `!`, sin `console.log`).
- `tsc -b` (tipos en SPA, server y tests).
- `depcruise` (aislamiento de `src/features/grupos/`, `domain/` puro, HTTP solo en `api/`).
- Pruebas unitarias en `src/`, `server/` y `test/`:
  - Alineación de `GROUP_INACTIVE_DAYS = 90` entre `src/shared/retention.ts`, SQL y `/privacidad`.
  - Cálculo de saldo acumulado entre salidas (`src/features/grupos/domain/balance.test.ts`).
  - Validación numérica estricta y fallback de «Compartir resumen» (`src/shared/summary.test.ts`, `server/summary.test.ts`).
  - Emisión EMF y tope `<= 10` métricas propias (`server/metrics.test.ts`), además de validación de los JSON en `docs/OBSERVABILIDAD.md`.
  - Puntajes creíbles y rangos de juegos simulados (`src/features/minijuegos/domain/demoGames.test.ts`).

## 2. Validación de base de datos local

```bash
aws amplifygen3 local db lint --level error --fail-on error
```

## 3. Pruebas extremo a extremo (Playwright)

```bash
npm run test:e2e
```

Escenarios cubiertos end-to-end:
1. **Grupos**: Crear «Los del lab», sumar a una segunda persona con enlace `#/g/:code`, crear salida en un toque desde el grupo, verificar aparición automática en «Mis salidas» de la segunda persona sin escanear otro QR, cerrar dos salidas con deudas cruzadas y un «Ya pagué», y validar el saldo acumulado neto y la prohibición de acceso a no-miembros.
2. **Compartir resumen**: Cerrar salida con datos bancarios guardados, abrir «Compartir resumen», comprobar texto exacto sin datos bancarios por defecto, activar «Incluir datos para transferir» para verlos agregados y comprobar rechazo en salidas abiertas.
3. **Soltar unidades**: En «Limonada ×2» / «Cappuccino ×2» con todas las unidades tomadas, comprobar que aparece «Soltar» (sin `+` deshabilitado ni «Editar división» en la fila principal), que al soltar vuelve «Tomar 1» y que «Editar división» sigue accesible en el detalle expandido para el anfitrión.
4. **Juegos en demo**: En salida demo, entrar a Juegos, esperar a que Cata, Benja y Sofi queden «Listo» solos, jugar Reflejos con recargo, jugar Ruleta y Cara o sello con simulado como retador, comprobar aplicación del recargo en el resumen y comprobar rechazo de RPCs demo de juego en salidas reales.
