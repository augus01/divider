# Quickstart: Validación de mejoras de primera impresión y demo

**Feature**: `002-primera-impresion-demo`

## Prerrequisitos

- Node.js 24, npm y Docker Desktop en ejecución.
- Dependencias instaladas (`npm ci`) y Chromium de Playwright disponible.

## 1. Verificaciones estáticas y pruebas unitarias

```bash
npm run check
npm run build
```

Resultados esperados:
- `oxlint`, `tsc -b`, `depcruise` y `vitest run src server test` pasan con 0 errores y 0 advertencias.
- `src/shared/retention.test.ts` verifica que `DEMO_BILL_HOURS = 24` coincide con `private.retention('demo_bill')`.
- `src/features/cuenta/domain/split.test.ts` verifica el reparto por unidad en ítems con `qty > 1` (p. ej. 1 de 2 unidades de «Cappuccino ×2») y la cuadratura exacta al peso.
- `src/features/salida/domain/demoPlan.test.ts` verifica la secuencia determinista de Cata, Benja y Sofi sin quitarle el último ítem al usuario y sin actuar en salidas reales.
- `server/handler.test.ts` verifica la lista blanca y el rate limit (`demo` y `claim`) en los nuevos RPCs.

## 2. Validación de base de datos y pruebas E2E locales

Iniciar el stack local de Amplify Gen 3 (sin tocar AWS):

```bash
DIVIDER_LOCAL_RECEIPTS=1 aws amplifygen3 local run
```

En otra terminal:

```bash
aws amplifygen3 local db lint --level error --fail-on error
npm run test:e2e
```

Escenarios cubiertos en E2E:
1. **Landing primero**: `/` carga la presentación al instante sin `.logo-loader` y sin crear cookie de invitado; quien tiene salidas llega a «Mis salidas» en 1 toque; `#/como-funciona` y `#/salidas` funcionan.
2. **Capturas de la landing**: las pantallas 01, 02, 03 y 04 cargan con HTTP 200, `complete === true`, `naturalWidth > 0` y contenido visible tanto en móvil (390×844) como en escritorio (1280×800).
3. **Demo viva + pasos + aislamiento**: «Probar sin boleta» arranca en «Demo · Paso 1 de 2» (nunca «Paso 2 de 3»), sigue a «Demo · Paso 2 de 2», suma a Cata, Benja y Sofi en vivo, reclaman ítems en vivo, el usuario toma la unidad restante de «Cappuccino ×2», cierra la salida, un simulado marca «Ya pagué» en vivo, la salida queda marcada «Demo» en «Mis salidas», y una salida real rechaza RPCs demo con `not demo bill`.
4. **Ítems con cantidad**: en «Cappuccino ×2» ($5.000), tomar 1 de 2 unidades deja $2.500 y 1 unidad pendiente (impidiendo cerrar); tomar la segunda unidad habilita el cierre y cuadra al peso; intentar tomar 2 cuando queda 1 es rechazado.
5. **Pestañas instantáneas**: navegar entre Boletas, Resumen y Juegos dentro de una salida nunca muestra «Cargando pantalla…» ni `.logo-loader`.

Al finalizar, detener el stack local:

```bash
aws amplifygen3 local stop
```
