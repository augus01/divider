---

description: "Lista de tareas para mejorar la lectura OCR de boletas chilenas y la propina exacta"
---

# Tasks: Mejora de lectura OCR de boletas chilenas

**Input**: Documentos de diseño en `specs/001-mejorar-ocr-boletas/` (`plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/ocr-tool-schema.md`, `quickstart.md`)

**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/ocr-tool-schema.md`

**Tests**: Se incluyen pruebas unitarias para cada historia de usuario porque la lógica de normalización y cálculo vive en módulos puros (`src/shared/` y `domain/`) y debe cubrir los 15 casos de boletas chilenas reales.

**Organization**: Las tareas se agrupan por historia de usuario (US1–US4) para permitir implementación y validación incremental.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Puede ejecutarse en paralelo (archivos distintos, sin dependencia de tareas incompletas)
- **[Story]**: Historia de usuario a la que pertenece la tarea (`[US1]`, `[US2]`, `[US3]`, `[US4]`)
- Cada tarea indica la ruta exacta del archivo a crear o modificar

## Phase 1: Setup (Preparación estructural)

**Purpose**: Preparar la base modular del proyecto respetando el límite de 300 líneas efectivas por archivo y la verificación base antes de los cambios.

- [X] T001 Verificar estado base ejecutando `npm run check` en la raíz del repositorio para confirmar que lint, tipos, capas y pruebas parten en verde
- [X] T002 Extraer el listado editable de filas de revisión desde `src/features/boletas/screens/Review.tsx` hacia `src/features/boletas/components/ReviewItemsList.tsx` manteniendo intacto el comportamiento actual y dejando `Review.tsx` cómodamente por debajo de 300 líneas

---

## Phase 2: Foundational (Prerrequisitos bloqueantes)

**Purpose**: Ampliar el contrato de tipos compartidos (`RawReceipt`, `NormalizedReceipt`), el esquema de la herramienta Bedrock y la base de datos para `tip_amount` antes de implementar cada historia.

**CRÍTICO**: Ninguna historia de usuario debe implementarse antes de completar esta fase.

- [X] T003 Crear migración SQL `migrations/20261230120300_receipt_tip_amount.sql` que agrega `Receipt.tip_amount` y actualiza `Receipt.tip_pct` en `public.receipts`, `replace_receipt`, `set_receipt_tip` y `private.expected_transfers` según `data-model.md` (`Receipt.tip_amount`, `Receipt.tip_pct`) y `contracts/ocr-tool-schema.md`
- [X] T004 [P] Ampliar `RawReceipt` y la firma de salida `NormalizedReceipt` en `src/shared/receipt.ts` incorporando los campos opcionales de descarga y propina exacta según `data-model.md` (`RawReceipt.is_receipt`, `RawReceipt.merchant`, `RawReceipt.currency`, `RawReceipt.items`, `RawReceipt.discounts`, `RawReceipt.discounts_summary`, `RawReceipt.subtotal`, `RawReceipt.tax_net`, `RawReceipt.tax_iva`, `RawReceipt.tip_suggested_amount`, `RawReceipt.tip_suggested_pct`, `RawReceipt.tip_suggested`, `RawReceipt.total`, `RawReceipt.total_with_tip`, `NormalizedReceipt.merchant`, `NormalizedReceipt.currency`, `NormalizedReceipt.items`, `NormalizedReceipt.discounts`, `NormalizedReceipt.subtotal`, `NormalizedReceipt.discount_total`, `NormalizedReceipt.computed`, `NormalizedReceipt.total`, `NormalizedReceipt.tip_amount`, `NormalizedReceipt.tip_pct`, `NormalizedReceipt.ok`)
- [X] T005 [P] Ampliar el esquema `TOOL` (`record_receipt`) en `server/receipts/prompt.ts` agregando `discounts_summary`, `tax_net`, `tax_iva`, `tip_suggested_amount`, `tip_suggested_pct` y `total_with_tip` respetando las llaves de nivel superior `["type", "properties", "required"]` de Nova Pro (`contracts/ocr-tool-schema.md`)
- [X] T006 [P] Agregar `tip_amount: number | null` al tipo `Receipt` en `src/features/cuenta/domain/types.ts` según `data-model.md` (`Receipt.tip_amount`, `Receipt.tip_pct`) y seleccionarlo en `src/features/cuenta/api/bills.ts` y `src/features/salidas/api/salidas.ts`
- [X] T007 [P] Actualizar `Reading` en `src/features/boletas/domain/review.ts` según `data-model.md` (`Reading.merchant`, `Reading.total`, `Reading.tip_pct`, `Reading.tip_amount`, `Reading.items`), `ReceiptDraft` en `src/features/boletas/api/receipts.ts` y la boleta demo en `src/features/boletas/api/demo.ts`
- [X] T008 Propagar `tip_amount` en `parse()` dentro de `server/receipts/routes.ts` (tanto en respuesta `preview` como en `rpc/replace_receipt`) según `contracts/ocr-tool-schema.md`

**Checkpoint**: Esquemas, tipos compartidos, migración y tubería cliente-servidor preparados; se puede implementar cada historia de usuario en orden de prioridad.

---

## Phase 3: User Story 1 - Lectura exacta de subtotales, totales e IVA en boletas chilenas (Priority: P1)

**Goal**: Garantizar que subtotales, descuentos y totales con IVA incluido se lean sin confundir `Monto Neto` / `Total Afecto` / `IVA 19%`, sin duplicar descuentos resumidos y descartando medios de pago, vueltos, puntos de fidelización y `Total/Comensal`.

**Independent Test**: Ejecutar las pruebas de normalización con casos de supermercados y restaurantes chilenos con bloque tributario (Líder, Cencosud/Santa Isabel, IKEA, Papa John's, Under Pizza) y verificar que todos cuadran con el total final con IVA incluido, cero descuentos duplicados y cero líneas de pago o IVA como ítems.

### Tests for User Story 1

- [X] T009 [P] [US1] Agregar pruebas unitarias en `src/shared/receipt.test.ts` cubriendo desglose tributario chileno (`TOTAL AFECTO`, `MONTO NETO`, `IVA 19%`), deduplicación de descuentos inline + resumen (`DESCUENTOS $`, `Descuento de Client`), descarte de pagos negativos (`T. Credito`, `T. Débito`, `Efectivo`, `Vuelto`), puntos (`Mi Club`) y `Total/Comensal`, además de formatos numéricos chilenos (`10.980 D`, `$29,337.=`, `$5,580`)
- [X] T010 [P] [US1] Agregar verificación del esquema ampliado `record_receipt` y compatibilidad con Nova Pro en `server/receipts/services.test.ts`

### Implementation for User Story 1

- [X] T011 [US1] Ajustar `SYSTEM` en `server/receipts/prompt.ts` manteniendo extracción literal pura (sin cálculos ni reglas de negocio) indicando qué líneas impresas copiar en cada ranura (`tax_net`, `tax_iva`, `subtotal`, `total`, `discounts`, `discounts_summary`)
- [X] T012 [US1] Implementar íntegramente en código en `src/shared/receipt.ts` las reglas y sumas de totales/IVA/descuentos: parseo robusto de montos con marcas fiscales/sufijos (`10.980 D`, `$29,337.=`), filtrado determinista de líneas no consumibles (medios de pago, IVA/Neto/Afecto/Exento, puntos, `Total/Comensal`), deduplicación de `discounts` frente a `discounts_summary` o resúmenes repetidos, y protección contra `tax_net` copiado en `total` según `data-model.md` (`NormalizedReceipt.discounts`, `NormalizedReceipt.discount_total`, `NormalizedReceipt.total`, `NormalizedReceipt.ok`)

**Checkpoint**: User Story 1 es funcional y verificable de forma independiente mediante `npm test`.

---

## Phase 4: User Story 2 - Detección y separación confiable de la propina en restaurantes (Priority: P1)

**Goal**: Detectar propina sugerida o voluntaria en cualquier formato chileno, separarla del total impreso incluso con redondeo a la decena, usar `subtotal` si el total final está cortado, y conservar exactamente el monto impreso de propina sugerida (`tip_amount`) sin aproximación porcentual en todo el flujo de Divider.

**Independent Test**: Ejecutar pruebas de normalización y reparto para cuentas de restaurante (El Rey de las Micheladas con `10,00 %`, POS antiguo con redondeo a decena y diferencia de $3 en `IMG_3817`, descuento 40% con propina sobre subtotal previo en `IMG_0783`, total tapado en `IMG_0645`/`0646`, Fudo `PROPINA SUGERIDA 10 $1.699` y Papa John's `Propina Sugerida: 10%`), además de verificar `Review`, `Dividir`, `TipPicker` y `Salida`.

### Tests for User Story 2

- [X] T013 [P] [US2] Agregar pruebas unitarias en `src/shared/receipt.test.ts` para todos los formatos de propina chilena (`tip_suggested_amount`, `tip_suggested_pct`, `10,00 %`, `PROPINA SUGERIDA 10 $1.699`, propina al pie bajo timbre SII), tolerancia de redondeo a decena (`IMG_3817`), propina exacta sobre subtotal previo a descuento (`IMG_0783`) y fallback a `subtotal` cuando `total` viene vacío (`IMG_0645`/`0646`)
- [X] T014 [P] [US2] Agregar pruebas unitarias en `src/features/cuenta/domain/split.test.ts` verificando `receiptTip()`, `computeSplit()`, `closingAmounts()` y `settleUp()` con `Receipt.tip_amount` exacto y con `Receipt.tip_pct` porcentual
- [X] T015 [P] [US2] Actualizar y ampliar pruebas de lectura `preview` y guardado con `tip_amount` en `server/handler.test.ts`, `src/features/boletas/domain/review.test.ts` y `src/features/salida/domain/tableView.test.ts`

### Implementation for User Story 2

- [X] T016 [US2] Indicar en `server/receipts/prompt.ts` únicamente la extracción literal de los campos de propina y totales (`tip_suggested_amount`, `tip_suggested_pct`, `total`, `total_with_tip`, `subtotal`, incluido el pie bajo timbre SII y dejando vacío cualquier total cortado o no impreso, sin calcular ni restar)
- [X] T017 [US2] Implementar íntegramente en código en `src/shared/receipt.ts` todas las reglas y aritmética de propina y totales: extracción segura de `tip_suggested_amount` / `tip_suggested_pct` / campo legado (sin concatenar números separados) y rescate de líneas de propina, fallback a `subtotal` cuando falta `total`, separación de propina incluida con tolerancia `max(10, round(tip * 0.02))` y salida `tip_amount` / `tip_pct` excluyente según `data-model.md` (`NormalizedReceipt.total`, `NormalizedReceipt.tip_amount`, `NormalizedReceipt.tip_pct`)
- [X] T018 [US2] Actualizar `receiptTip()` en `src/features/cuenta/domain/split.ts` para devolver `receipt.tip_amount` cuando existe y el porcentaje cuando es `null` según `data-model.md` (`Receipt.tip_amount`, `Receipt.tip_pct`)
- [X] T019 [US2] Ampliar `src/components/TipPicker.tsx` (solo props) para mostrar y editar tanto porcentaje (`0%`, `10%`, `Otra`) como monto fijo exacto en `$` (`Monto`) siguiendo `contracts/ocr-tool-schema.md` y el estilo de textos en español de Chile
- [X] T020 [US2] Integrar `tip_amount` en `src/features/boletas/screens/Review.tsx` y `src/features/boletas/screens/Dividir.tsx` mostrando el monto exacto leído de la boleta y enviando `tip_pct` y `tip_amount` al guardar
- [X] T021 [US2] Integrar `tip_amount` en la salida: actualizar `setReceiptTip` en `src/features/salida/api/salida.ts`, `setTip` en `src/features/salida/hooks/useSalida.ts`, y la visualización/edición en `src/features/salida/components/ReceiptCards.tsx` y `src/features/salida/components/ConfirmSheet.tsx`

**Checkpoint**: User Story 2 conserva la propina sugerida exacta de punta a punta (OCR, normalización, DB, reparto y UI) sin romper boletas porcentuales.

---

## Phase 5: User Story 3 - Lectura precisa de la cantidad de unidades por ítem (Priority: P1)

**Goal**: Leer con precisión las cantidades enteras por ítem en todos los formatos chilenos (`Uds.`, `CANT`, `2X750`, `2 X $1.000`, `3 pc @ 8.490`, `x 2 $5,580`, `1x3490c/u`), manteniendo `qty = 1` para productos vendidos por peso o con medidas en el nombre, y verificando coherencia entre cantidad, precio unitario y total de línea.

**Independent Test**: Ejecutar pruebas unitarias de `parseQty` y `normalize` con todos los formatos de cantidad, productos por peso (`0.825 KG`, `0,256 KG X $9.160`), envases numéricos (`6 CERV 5G 330CC`, `TOLDO 3X3 BL`), ítems repetidos y verificación de coherencia `qty × unit_price = line_total`.

### Tests for User Story 3

- [X] T022 [P] [US3] Agregar pruebas unitarias en `src/shared/receipt.test.ts` para `parseQty` y reconciliación de ítems: prefijos (`2X750`, `2 X $1.000`), líneas IKEA (`3 pc @ 8.490`), notación POS (`x 2`, `1x3490c/u`), productos por peso (`x 0.825 KG`, `0,256 KG`, `0,318 KG`) normalizados a `1`, envases en el nombre (`6 CERV 5G 330CC`, `Q FRESCO 450`), líneas repetidas con cantidad `1`, ítem simbólico de `$1`, e inferencia/corrección de coherencia entre `qty`, `unit_price` y `line_total`

### Implementation for User Story 3

- [X] T023 [US3] Indicar en `server/receipts/prompt.ts` únicamente dónde ubicar y copiar literalmente la cantidad (`Uds.`, `CANT`, `NxPrecio`, `N pc @ Precio`, `x N`, `NxPrecioc/u`, productos multilínea y líneas repetidas sin agrupar), sin pedir cálculos ni conversiones al modelo
- [X] T024 [US3] Implementar íntegramente en código en `src/shared/receipt.ts` `parseQty` y la reconciliación aritmética de ítems (`NormItem.name`, `NormItem.qty`, `NormItem.unit_price`, `NormItem.line_total` según `data-model.md`): normalizar pesos/fracciones (`KG`/`GR`/decimales) a `1`, extraer cantidad entera y precio unitario embebido desde expresiones literales compuestas, y verificar/corregir coherencia entre `qty`, `unit_price`, `line_total` y la suma total de la boleta

**Checkpoint**: User Story 3 lee y normaliza con precisión todas las cantidades de las 15 boletas chilenas sin convertir gramos ni medidas en unidades.

---

## Phase 6: User Story 4 - Robustez frente a fotos reales de boletas (Priority: P2)

**Goal**: Mejorar la legibilidad de fotos reales tomadas desde móvil (rotadas o boletas largas), omitir líneas `$0` sin desplazar filas adyacentes y enfocar la lectura exclusivamente en la boleta principal más prominente cuando aparezcan vouchers de tarjeta o una segunda boleta en el mismo encuadre.

**Independent Test**: Verificar mediante pruebas unitarias de compresión de imagen (`maxSide = 2048` y orientación EXIF), pruebas del prompt/normalización con líneas `$0` intercaladas, etiqueta `** COPIA **` y rechazo de imágenes que no son boletas.

### Tests for User Story 4

- [X] T025 [P] [US4] Crear pruebas unitarias en `src/features/boletas/lib/compressImage.test.ts` verificando escalado hasta `2048px`, respeto de orientación EXIF (`imageOrientation: "from-image"`) y fallback seguro cuando el navegador no acepta opciones en `createImageBitmap`
- [X] T026 [P] [US4] Agregar pruebas en `src/shared/receipt.test.ts` cubriendo líneas `$0` intercaladas (aderezos, agregados, cortesías de cumpleaños), boletas marcadas `** COPIA **`, y rechazo de no-boletas (`is_receipt: false`) sin falsos positivos

### Implementation for User Story 4

- [X] T027 [US4] Actualizar `src/features/boletas/lib/compressImage.ts` elevando `maxSide` por defecto a `2048` y solicitando orientación EXIF `from-image` con fallback compatible
- [X] T028 [US4] Indicar en `server/receipts/prompt.ts` únicamente criterios de extracción visual: leer boletas rotadas (90°/180°/270°), aceptar boletas `** COPIA **` y transcribir solo la boleta de consumo principal más prominente cuando aparezcan vouchers de tarjeta o boletas secundarias (el descarte de filas `$0` queda asegurado en código en `src/shared/receipt.ts`)

**Checkpoint**: Las cuatro historias de usuario están completas y verificadas de manera independiente.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Validación integral del conjunto de 15 boletas, cumplimiento de reglas del repositorio (`AGENTS.md`, ADRs, `oxlint`, `dependency-cruiser`) y verificación de flujos E2E.

- [X] T029 [P] Consolidar en `src/shared/receipt.test.ts` una suite descriptiva de regresión con los 15 casos estructurados equivalentes a las 15 boletas reales del conjunto de referencia (verificando `SC-001` a `SC-005`)
- [X] T030 Revisar textos visibles nuevos en `src/components/TipPicker.tsx`, `src/features/boletas/screens/Review.tsx`, `src/features/boletas/screens/Dividir.tsx`, `src/features/salida/components/ReceiptCards.tsx` y `src/features/salida/components/ConfirmSheet.tsx` para confirmar español de Chile con tuteo, mayúscula solo inicial, sin emojis ni exclamaciones, y límite de 300 líneas en todos los archivos modificados
- [ ] T031 Ejecutar validación completa `npm run check` y `npm run test:e2e` siguiendo `specs/001-mejorar-ocr-boletas/quickstart.md` y corregir cualquier observación antes de cerrar (`npm run check` y `npm run build` aprobados; `npm run test:e2e` y `aws amplifygen3 local db lint` pendientes de iniciar Docker / stack local de Amplify)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: Sin dependencias; `T002` desbloquea los cambios en `Review.tsx` sin violar el límite de 300 líneas.
- **Phase 2 (Foundational)**: Depende de Phase 1 y **bloquea** el inicio de todas las historias de usuario (`T003`–`T008`).
- **Phase 3 (US1 — P1)**, **Phase 4 (US2 — P1)**, **Phase 5 (US3 — P1)** y **Phase 6 (US4 — P2)**: Dependen de Phase 2. Dado que US1, US2, US3 y US4 editan secciones distintas pero comparten `server/receipts/prompt.ts` y `src/shared/receipt.ts`, conviene ejecutarlas secuencialmente por prioridad (`US1 → US2 → US3 → US4`) en desarrollo con un solo agente, o paralelizar las tareas en archivos distintos (`TipPicker.tsx`, `split.ts`, `compressImage.ts`, pruebas).
- **Phase 7 (Polish)**: Depende de todas las historias completas.

### Within Each User Story

1. Escribir o ampliar pruebas unitarias primero (`[P]` cuando tocan archivos independientes).
2. Actualizar `server/receipts/prompt.ts` y `src/shared/receipt.ts` para la historia.
3. Integrar capa de dominio y UI cuando aplique (principalmente US2 y US4).
4. Verificar que las pruebas de la historia pasen antes de avanzar.

### Parallel Opportunities

- **En Phase 2**: `T004`, `T005`, `T006` y `T007` son paralelizables tras `T003`.
- **En US1**: `T009` y `T010` pueden redactarse en paralelo antes de `T011`–`T012`.
- **En US2**: `T013`, `T014` y `T015` pueden redactarse en paralelo; `T018` (`split.ts`) y `T019` (`TipPicker.tsx`) pueden ejecutarse en paralelo tras `T017`.
- **En US4**: `T025` y `T026` pueden ejecutarse en paralelo; `T027` (`compressImage.ts`) es independiente de `T028` (`prompt.ts`).

## Parallel Example: User Story 2

```text
# Pruebas de US2 en paralelo (archivos independientes):
T013 -> src/shared/receipt.test.ts
T014 -> src/features/cuenta/domain/split.test.ts
T015 -> server/handler.test.ts, src/features/boletas/domain/review.test.ts, src/features/salida/domain/tableView.test.ts

# Implementación desacoplada tras T017:
T018 -> src/features/cuenta/domain/split.ts
T019 -> src/components/TipPicker.tsx
```

## Implementation Strategy

### MVP First (US1 + US2 + US3 — P1)

1. Completar Phase 1 (Setup + extracción en `Review.tsx`) y Phase 2 (migración `tip_amount`, contratos y tipos).
2. Implementar Phase 3 (US1: totales, subtotales, IVA, descuentos sin duplicar).
3. Implementar Phase 4 (US2: propina chilena y `tip_amount` exacto de extremo a extremo).
4. Implementar Phase 5 (US3: cantidades por ítem y productos por peso).
5. **Validar**: Correr `npm run check` para verificar que el núcleo P1 cumple los casos críticos de las 15 boletas.

### Incremental Delivery

6. Implementar Phase 6 (US4: resolución 2048px, orientación EXIF, líneas `$0` y foco en boleta principal).
7. Completar Phase 7 (suite consolidada de los 15 casos reales, revisión de textos/líneas y `npm run check` + `npm run test:e2e`).

## Notes

- Todos los archivos de prueba evitan subir las fotografías personales de las boletas al repositorio; usan transcripciones estructuradas fieles a las 15 boletas y, opcionalmente, evaluación local contra Bedrock fuera de git.
- Respetar `test/comentarios.test.ts`: no dejar comentarios `TODO`, `FIXME`, `workaround` ni atajos temporales.
- Respetar `AGENTS.md`: sin nuevas dependencias, exportaciones con nombre, `type` en lugar de `interface`, sin `any` ni `!`.
