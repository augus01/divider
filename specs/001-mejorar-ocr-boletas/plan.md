# Implementation Plan: Mejora de lectura OCR de boletas chilenas

**Branch**: `001-mejorar-ocr-boletas` | **Date**: 2026-12-30 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `specs/001-mejorar-ocr-boletas/spec.md`

## Summary

Mejorar la precisión de la lectura OCR de boletas chilenas (restaurantes, comida rápida y supermercados) bajo una separación estricta de responsabilidades —**el OCR hace únicamente extracción literal y el código asegura todas las reglas, filtros y sumas**— atacando las cuatro causas raíz identificadas en las 15 boletas reales de referencia:

1. **Extracción literal pura en `server/receipts/prompt.ts`**: mantener el prompt estrictamente enfocado en copiar lo impreso sin calcular, sumar ni aplicar reglas de negocio, pero dándole ranuras explícitas de descarga (`tax_net`, `tax_iva`, `discounts_summary`, `total_with_tip`, `tip_suggested_amount`, `tip_suggested_pct`) y guía mínima de ubicación de columnas/formatos chilenos (`Uds.`, `CANT`, `2X750`, `3 pc @ 8.490`, `x 2`, `1x3490c/u`, pie bajo timbre SII y foco en la boleta principal más prominente).
2. **Reglas, filtros y sumas 100% en código determinista (`src/shared/receipt.ts`)**: garantizar en código —incluso ante salidas ruidosas del extractor— el parseo de cantidades enteras vs pesos (`KG`/`GR`) y expresiones compuestas, la verificación aritmética `qty × unit_price = line_total`, la deduplicación de descuentos inline vs resumen, el descarte de líneas `$0`/medios de pago/IVA/Neto/puntos/`Total/Comensal`, la protección contra Neto en `total`, el respaldo en `subtotal` cuando falta el total final y la separación de propina con tolerancia de redondeo.
3. **Propina sugerida exacta (`tip_amount`) sin aproximación porcentual**: incorporar `tip_amount` nullable en `public.receipts`, RPCs (`replace_receipt`, `set_receipt_tip`), `private.expected_transfers`, `receiptTip()` y UI (`TipPicker`, `Dividir`, `Review`, `ReceiptCards`, `ConfirmSheet`) para conservar tal cual el monto de propina sugerida impreso (ej. `$5.340` en boleta con descuento del 40% o `$2.670` redondeado a la decena), manteniendo el modo porcentual cuando la boleta solo indica porcentaje o el usuario elige un porcentaje.
4. **Mejor resolución de captura móvil (`src/features/boletas/lib/compressImage.ts`)**: subir `maxSide` de `1600` a `2048` px y respetar orientación EXIF explícitamente para mejorar legibilidad en boletas largas o fotografiadas de lado sin superar el límite de 3,5 MB.

## Technical Context

**Language/Version**: TypeScript 7.0.2 (ESM), Node 24.x, React 19.3.1, PostgreSQL (migraciones SQL)  
**Primary Dependencies**: `@aws-sdk/client-bedrock-runtime` (`3.1198.0`), `@aws-sdk/client-s3` (`3.1198.0`), Vite `8.4.2`, Vitest `5.1.2`, Playwright `1.66.1`, oxlint `1.97.0`, dependency-cruiser `18.7.2`  
**Storage**: PostgreSQL vía Amplify Gen 3 (tabla `public.receipts` + RPCs `replace_receipt`, `set_receipt_tip`, `private.expected_transfers`) y S3 para fotos  
**Testing**: `npm run check` (`oxlint` + `tsc -b` + `depcruise` + `vitest run src server test`) y `npm run test:e2e` (`playwright test`)  
**Target Platform**: SPA web móvil/escritorio (Vite + React) + API Node.js sobre Amplify Gen 3  
**Project Type**: Aplicación web full-stack (SPA + backend HTTP del mismo origen + migraciones Postgres)  
**Performance Goals**: Compresión de imagen `< 500 ms` en móvil, foto resultante `< 3.5 MB`, lectura Bedrock dentro del timeout actual de `25 s`, normalización `< 5 ms`  
**Constraints**: Compatibilidad estricta con esquema de herramientas de Nova Pro (`["type", "properties", "required"]`, sin `temperature`), límite de 300 líneas efectivas por archivo (`oxlint`), arquitectura de capas verificada por `dependency-cruiser`, textos en español de Chile con tuteo y mayúscula solo inicial sin emojis ni exclamaciones, sin nuevas dependencias npm  
**Scale/Scope**: Afecta lectura OCR (`server/receipts/`), normalización compartida (`src/shared/receipt.ts`), migración SQL (`migrations/`), cálculo de propina (`src/features/cuenta/`), revisión/división (`src/features/boletas/`), salida (`src/features/salida/`) y selector puro (`src/components/TipPicker.tsx`)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

`.specify/memory/constitution.md` mantiene la plantilla inicial sin principios propios; las reglas vigentes del proyecto están en `AGENTS.md` y `docs/architecture/decisions/` (ADR 01–04):

- [x] **ADR 01 — Estructura por dominio**: Todo código nuevo de boletas vive en `src/features/boletas/`, la lógica de cuenta en `src/features/cuenta/` y la normalización compartida entre cliente y servidor en `src/shared/receipt.ts`. Entre features solo se importa desde `@/features/<dominio>`.
- [x] **ADR 02 — Solo `api/` habla con el servidor**: Las llamadas RPC (`replace_receipt`, `set_receipt_tip`) y `/api/receipts/*` permanecen exclusivamente en `features/*/api/`.
- [x] **ADR 03 — Cálculos puros en `domain/` (y `src/shared/`) con pruebas**: Toda la reconciliación OCR (`src/shared/receipt.ts`) y el cálculo de propina (`src/features/cuenta/domain/split.ts`) son funciones puras sin React ni red, con cobertura de pruebas unitarias.
- [x] **ADR 04 — Reglas automáticas y sin atajos**: Sin comentarios `TODO`/`FIXME`/atajos (`test/comentarios.test.ts`). Cada falla real de las 15 boletas queda cubierta por pruebas automatizadas.
- [x] **Reglas de `AGENTS.md` / `.oxlintrc.json`**: Exportaciones con nombre, `type` en vez de `interface`, sin `any` ni `!`, `src/components/TipPicker.tsx` recibe todo por props, máximo 300 líneas efectivas por archivo (se extrae componente de filas desde `Review.tsx` antes de agregar la edición de `tip_amount`), español de Chile con tuteo y mayúscula solo inicial, sin dependencias nuevas.

*Re-check post-diseño (Phase 1)*: Todas las puertas siguen en verde tras diseñar `data-model.md` y `contracts/ocr-tool-schema.md`. No existen violaciones que justificar.

## Project Structure

### Documentation (this feature)

```text
specs/001-mejorar-ocr-boletas/
├── spec.md                       # Especificación funcional validada
├── checklists/
│   └── requirements.md           # Checklist de calidad de la especificación
├── plan.md                       # Este plan de implementación
├── research.md                   # Análisis de las 15 boletas y decisiones técnicas
├── data-model.md                 # Entidades, restricciones y modelo tip_amount
├── contracts/
│   └── ocr-tool-schema.md        # Contratos Bedrock tool, API HTTP, RPC SQL y TipPicker
├── quickstart.md                 # Guía de validación y comandos de prueba
└── tasks.md                      # Lista ordenada de tareas (/speckit-tasks)
```

### Source Code (repository root)

```text
migrations/
└── 20261230120300_receipt_tip_amount.sql   # Columna tip_amount + replace_receipt + set_receipt_tip + expected_transfers

server/
├── handler.test.ts                         # Actualizar contratos de lectura preview/guardado con tip_amount
└── receipts/
    ├── prompt.ts                           # Prompt chileno detallado + esquema record_receipt con sink fields
    ├── routes.ts                           # Propagar tip_amount en preview y replace_receipt
    └── services.test.ts                    # Validar compatibilidad Nova Pro del esquema ampliado

src/
├── components/
│   └── TipPicker.tsx                       # Soporte de monto fijo exacto ($) además de 0%, 10% y Otra %
├── shared/
│   ├── receipt.ts                          # Normalización y reconciliación determinista (IVA, qty, descuentos, propina exacta, fallback subtotal)
│   └── receipt.test.ts                     # Pruebas unitarias exhaustivas incluyendo los 15 casos de boletas chilenas
└── features/
    ├── boletas/
    │   ├── api/
    │   │   ├── demo.ts                     # Incluir tip_amount: null en boleta demo
    │   │   └── receipts.ts                 # Aceptar tip_amount en ReceiptDraft
    │   ├── components/
    │   │   └── ReviewItemsList.tsx         # Extraído de Review.tsx para respetar el límite de 300 líneas
    │   ├── domain/
    │   │   ├── review.ts                   # Agregar tip_amount a Reading
    │   │   └── review.test.ts              # Pruebas de lectura con tip_amount
    │   ├── lib/
    │   │   ├── compressImage.ts            # Subir maxSide a 2048px y respetar orientación EXIF
    │   │   └── compressImage.test.ts       # Pruebas unitarias de compresión y orientación
    │   └── screens/
    │       ├── Dividir.tsx                 # Mostrar propina exacta o porcentual con receiptTip()
    │       └── Review.tsx                  # Manejar tip_pct + tip_amount con TipPicker (<300 líneas)
    ├── cuenta/
    │   ├── api/
    │   │   └── bills.ts                    # Seleccionar tip_amount en receipts
    │   └── domain/
    │       ├── types.ts                    # Agregar tip_amount: number | null a Receipt
    │       ├── split.ts                    # Actualizar receiptTip() para priorizar tip_amount sobre tip_pct
    │       └── split.test.ts               # Pruebas de computeSplit y settleUp con tip_amount
    ├── salida/
    │   ├── api/
    │   │   └── salida.ts                     # setReceiptTip soporta tip_pct y tip_amount
    │   ├── components/
    │   │   ├── ConfirmSheet.tsx            # Etiqueta de propina cuando es monto fijo vs porcentaje
    │   │   └── ReceiptCards.tsx            # Resumen y TipPicker con tip_amount
    │   ├── domain/
    │   │   └── tableView.test.ts           # Actualizar fixtures Receipt con tip_amount
    │   └── hooks/
    │       └── useSalida.ts                  # Propagar { tip_pct, tip_amount } en setTip
    └── salidas/
        └── api/
            └── salidas.ts                  # Completar tip_amount: null en resumen de salidas
```

**Structure Decision**: Se preserva exactamente la estructura existente del repositorio (`migrations/`, `server/receipts/`, `src/shared/`, `src/components/`, `src/features/<dominio>/`) respetando ADR 01–04. El único archivo nuevo de UI es `src/features/boletas/components/ReviewItemsList.tsx`, necesario para mantener `Review.tsx` bajo el límite de 300 líneas efectivas.

## Complexity Tracking

No aplica: el diseño cumple todas las reglas de `AGENTS.md`, `oxlint` y `dependency-cruiser` sin excepciones.
