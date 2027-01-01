# Quickstart Validation Guide: Pulir Divider

**Feature**: `006-pulir-divider` | **Date**: 2026-12-31

## Prerequisites

- Node.js 24.x y `npm`
- Docker Desktop activo y AWS CLI v2 con `aws amplifygen3` para pruebas E2E locales (sin credenciales AWS)

## Validation Commands

1. **Verificación estática y pruebas unitarias**:
   ```powershell
   npm run check
   npm run build
   ```
   Debe terminar con 0 errores de `oxlint`, `tsc -b`, `depcruise` y todas las pruebas de Vitest en verde.

2. **Arrancar el stack local de Amplify Gen 3** (si no está corriendo):
   ```powershell
   $env:DIVIDER_LOCAL_RECEIPTS = "1"
   aws amplifygen3 local run
   ```

3. **Ejecutar las pruebas E2E nuevas y la suite completa**:
   ```powershell
   npx playwright test e2e/cold-load.spec.ts e2e/polish-fixes.spec.ts e2e/demo-and-units.spec.ts
   npm run test:e2e
   ```

## Expected Outcomes

- `e2e/cold-load.spec.ts`: valida carga en frío `< 1500 ms`, peticiones en paralelo de sesión + chunk + datos, acceso inmediato a `#/m/:code` sin bloquear por sesión y 0 apariciones de `.logo-loader`.
- `e2e/demo-and-units.spec.ts`: Cata, Benja y Sofi marcan «Listo» en `< 2500 ms` al abrir el lobby de Juegos en la demo.
- `e2e/polish-fixes.spec.ts`: valida:
  - Landing en computador (900 px, 1024 px, 1280 px): «Nueva salida», «Probar sin boleta», «Ver mis salidas» y «Mis salidas» en una sola línea sin desborde.
  - Resumen con 3+ personas: una sola lista de integrantes (sin fichas duplicadas) y explicación de saldo propio mostrada exactamente 1 vez.
  - Formularios de grupos sin doble borde y tamaño de fuente `>= 16 px` en inputs; casilla y copia de resumen para WhatsApp.
  - Estados de error: sin conexión con «Reintentar» (incluyendo Revisión, Ranking, Reflejos, Grupo, Salida y enlace «Ir a mis salidas» → `#/salidas`), Bedrock que falla con reintento de la misma foto, sesión vencida (401) con aviso claro, y doble toque sin duplicar envíos.
  - Recorrido completo anfitrión + invitado en teléfono y computador (foto, manual, demo, QR y código, ítems y unidades, propina y descuento, juegos Normal y Difícil con práctica, recargo % y monto fijo, Ruleta, Cara o sello, grupos, cierre, resumen WhatsApp, datos de transferencia y «Ya pagué»).
