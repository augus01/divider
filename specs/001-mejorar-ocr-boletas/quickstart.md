# Quickstart: Validación de mejoras OCR en boletas chilenas

**Feature**: `001-mejorar-ocr-boletas`  
**Date**: 2026-12-30  
**References**: [spec.md](./spec.md) · [data-model.md](./data-model.md) · [contracts/ocr-tool-schema.md](./contracts/ocr-tool-schema.md)

## Prerrequisitos

- Node 24 (`package.json` `engines`) y dependencias instaladas (`npm ci`).
- Para pruebas E2E o pruebas locales con servidor: stack local o modo `DIVIDER_LOCAL_RECEIPTS=1`.
- Para evaluación opcional contra Bedrock con las 15 fotos reales: credenciales AWS válidas (`BEDROCK_REGION` y `BEDROCK_MODEL_ID` o `RESOURCE_ARN`) y la carpeta descomprimida de las 15 fotos de referencia (fuera del repositorio para no subir boletas personales a git).

## Escenarios de validación

### 1. Verificación estática, reglas de arquitectura y pruebas unitarias

```powershell
npm run check
```

Valida:
- `oxlint` (incluyendo límite de 300 líneas por archivo, `type` en vez de `interface`, exportaciones con nombre, sin `any` ni `!`).
- `tsc -b` (chequeo estricto de tipos en cliente y servidor).
- `dependency-cruiser` (aislamiento de capas y features).
- `vitest` (`src/shared/receipt.test.ts`, `src/features/cuenta/domain/split.test.ts`, `src/features/boletas/domain/review.test.ts`, `server/receipts/services.test.ts`, `server/handler.test.ts`, `test/capas.test.ts`, `test/comentarios.test.ts`).

### 2. Batería automatizada basada en las 15 boletas chilenas reales

En `src/shared/receipt.test.ts` se cubren los 15 casos estructurados derivados de las boletas del conjunto de referencia:
- Supermercados con IVA desglosado, pesos por kilo y prefijos `NxPrecio` (Líder, Cencosud/Santa Isabel).
- Restaurantes con propina exacta, propina redondeada a la decena con diferencia de $3 en total (`IMG_3817`), propina sobre subtotal previo a descuento del 40% (`IMG_0783`), propina solo porcentaje al pie bajo timbre SII (`IMG_7698`), propina con `10` sin `%` (Fudo) y total cortado/en blanco con fallback a subtotal (`IMG_0645`/`0646`).
- Comida rápida y restaurantes con columna `Uds.` / `CANT`, líneas `pc @ precio`, descuentos inline + resumen y pagos negativos (`IKEA`, `El Rey de las Micheladas`, `Under Pizza`).
- Escenarios adversos: LLM que copia Neto en `total`, LLM que duplica descuento resumen en `discounts`, LLM que olvida `qty` cuando `unit_price` y `line_total` son múltiplos, LLM que incluye líneas de pago/IVA/puntos.

### 3. Pruebas de extremo a extremo (flujos afectados)

```powershell
npm run test:e2e
```

Verifica que revisar boleta, ajustar propina (porcentaje y monto exacto), guardar boleta, dividir en salida y cerrar salida funcionen de punta a punta sin regresiones.

### 4. Validación visual y real con las 15 fotografías (opcional con credenciales Bedrock)

Con credenciales AWS configuradas, ejecutar una comprobación puntual del módulo `server/receipts/prompt.ts` + `normalize()` sobre las 15 imágenes reales descomprimidas en un directorio temporal para medir directamente `SC-001` a `SC-005` contra el modelo configurado en el entorno (`Nova Pro` / `Claude`).
