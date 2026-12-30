# Data Model: Mejora de lectura OCR de boletas chilenas

**Feature**: `001-mejorar-ocr-boletas`  
**Date**: 2026-12-30  
**Spec**: [spec.md](./spec.md)

## 1. Entidades y campos con restricciones

### 1.1 `RawReceipt` (transcripción cruda desde el lector OCR — `src/shared/receipt.ts`)

| Campo | Tipo | Obligatorio | Restricciones / significado |
|---|---|---|---|
| `RawReceipt.is_receipt` | `boolean \| undefined` | Opcional | `false` si la imagen no es una boleta o no tiene texto legible. |
| `RawReceipt.merchant` | `string \| undefined` | Opcional | Nombre del comercio de la boleta principal; vacío si no aparece. |
| `RawReceipt.currency` | `string \| undefined` | Opcional | Código ISO 4217 de 3 letras (por defecto `"CLP"` si falta o no es válido). |
| `RawReceipt.items` | `RawItem[]` | Requerido | Lista de ítems de la boleta principal (puede ser `[]` solo si `is_receipt === false`). |
| `RawReceipt.discounts` | `RawDiscount[] \| undefined` | Opcional | Descuentos individuales por producto o sobre la cuenta; sin incluir medios de pago negativos ni propina. |
| `RawReceipt.discounts_summary` | `string \| undefined` | Opcional | Monto de la línea resumen de descuentos (`DESCUENTOS $`, `Descuento de Client`) para evitar duplicación con `discounts`. |
| `RawReceipt.subtotal` | `string \| undefined` | Opcional | Subtotal de consumo impreso previo a propina (en sistemas con doble subtotal como Fudo, el primero). |
| `RawReceipt.tax_net` | `string \| undefined` | Opcional | Campo informativo de descarga para `Monto Neto` / `Neto` / `Total Afecto`; nunca se usa como total con IVA. |
| `RawReceipt.tax_iva` | `string \| undefined` | Opcional | Campo informativo de descarga para `IVA` / `IVA 19%` / `Total IVA`; nunca se suma al total chileno. |
| `RawReceipt.tip_suggested_amount` | `string \| undefined` | Opcional | Monto explícito de propina sugerida o voluntaria impreso en pesos (ej. `"5.340"`, `"$2.693"`). |
| `RawReceipt.tip_suggested_pct` | `string \| undefined` | Opcional | Porcentaje explícito de propina sugerida impreso (ej. `"10%"`, `"10,00 %"`). |
| `RawReceipt.tip_suggested` | `string \| undefined` | Opcional | Campo legado retrocompatible cuando el lector o registros antiguos entregan propina en un solo texto. |
| `RawReceipt.total` | `string` | Requerido | Total impreso con IVA incluido SIN propina (puede venir vacío `""` si está cortado/tapado y se infiere desde `subtotal`). |
| `RawReceipt.total_with_tip` | `string \| undefined` | Opcional | Total impreso CON propina incluida cuando la boleta imprime ese monto aparte o como único total. |

### 1.2 `RawItem` y `NormItem` (`src/shared/receipt.ts`)

| Campo | Tipo | Restricciones |
|---|---|---|
| `NormItem.name` | `string` | Texto recortado no vacío; respaldo `"Ítem"`. No incluye líneas `$0`, propina, medios de pago, IVA ni puntos. |
| `NormItem.qty` | `number` | Entero en rango `1..9999`. Productos por peso/fracción (`KG`, `GR`, decimales) normalizan siempre a `1`. |
| `NormItem.unit_price` | `number \| null` | Entero dentro de `[-MAX_AMOUNT, MAX_AMOUNT]` o `null` si no aparece o supera `MAX_AMOUNT` (`100_000_000`). |
| `NormItem.line_total` | `number` | Entero distinto de `0` dentro de `[-MAX_AMOUNT, MAX_AMOUNT]`. Siempre corresponde al total de la línea (no al precio unitario cuando `qty > 1`). |

### 1.3 `NormalizedReceipt` (salida de `normalize(raw)` — `src/shared/receipt.ts`)

| Campo | Tipo | Restricciones / reglas de derivación |
|---|---|---|
| `NormalizedReceipt.merchant` | `string \| null` | Texto recortado o `null`. |
| `NormalizedReceipt.currency` | `string` | Código ISO 4217 soportado; por defecto `"CLP"`. |
| `NormalizedReceipt.items` | `NormItem[]` | Ítems válidos con `line_total !== 0`, filtrados de propina, IVA, medios de pago y puntos. |
| `NormalizedReceipt.discounts` | `{ name: string; amount: number }[]` | Montos negativos (`< 0`), deduplicados respecto a resúmenes y filtrados de propina/pagos. |
| `NormalizedReceipt.subtotal` | `number \| null` | Subtotal leído (`<= MAX_AMOUNT`) o `null`. |
| `NormalizedReceipt.discount_total` | `number` | Suma de `discounts.amount` (`<= 0`). |
| `NormalizedReceipt.computed` | `number` | `itemsSum + discount_total` (base de consumo sin propina). |
| `NormalizedReceipt.total` | `number \| null` | Total final de consumo sin propina (`<= MAX_AMOUNT`). Aplica protección contra Neto/IVA, fallback a `subtotal` cuando falta `total`, y descuento de propina con tolerancia `max(10, round(tip * 0.02))` si el total impreso la incluía. |
| `NormalizedReceipt.tip_amount` | `number \| null` | Entero `> 0` y `<= MAX_AMOUNT` cuando la boleta imprime un monto explícito de propina sugerida; `null` si no hay propina o si solo se imprimió un porcentaje. |
| `NormalizedReceipt.tip_pct` | `number` | Entero `0..100`. Es `0` cuando `tip_amount !== null` o cuando no hay propina; conserva el porcentaje impreso (ej. `10`) cuando la boleta solo indica porcentaje sin monto. |
| `NormalizedReceipt.ok` | `boolean` | `total != null && computed === total && items.length > 0`. |

### 1.4 `Receipt` (tabla `public.receipts` en PostgreSQL y `src/features/cuenta/domain/types.ts`)

Extensión sobre el modelo actual:

| Campo | Tipo SQL / TS | Restricciones |
|---|---|---|
| `Receipt.tip_pct` | `integer not null default 0` / `number` | `check (tip_pct between 0 and 100)`. Activo solo cuando `tip_amount is null`. |
| `Receipt.tip_amount` | `integer null default null` / `number \| null` | `check (tip_amount is null or (tip_amount >= 0 and tip_amount <= 100000000))`. Cuando no es `null`, prevalece sobre `tip_pct` como monto exacto de propina en la moneda de la boleta. |

### 1.5 `Reading` (lectura en vista previa — `src/features/boletas/domain/review.ts`)

| Campo | Tipo | Restricciones |
|---|---|---|
| `Reading.merchant` | `string \| null` | Comercio leído. |
| `Reading.total` | `number \| null` | Total de consumo sin propina. |
| `Reading.tip_pct` | `number` | `0..100`; `0` si `tip_amount != null`. |
| `Reading.tip_amount` | `number \| null` | Monto exacto de propina sugerida o `null` si la propina es porcentual o cero. |
| `Reading.items` | `{ kind: "item" \| "discount"; name: string; qty: number; line_total: number }[]` | Ítems y descuentos normalizados listos para `mergeReading`. |

## 2. Reglas de cálculo de propina y consistencia servidor-cliente

1. **Función `receiptTip(receipt)` (`src/features/cuenta/domain/split.ts`)**:
   - Si `receipt.tip_amount != null`: devuelve `Math.max(0, receipt.tip_amount)`.
   - En caso contrario: devuelve `Math.round(((receipt.total ?? 0) * receipt.tip_pct) / 100)`.
2. **Peso de cada boleta en `private.expected_transfers(b uuid)` (migración SQL)**:
   - `coalesce(r.total, 0) + coalesce(r.tip_amount, floor(coalesce(r.total, 0)::numeric * r.tip_pct / 100 + 0.5))`
   - Garantiza equivalencia exacta peso a peso entre `settleUp` (cliente) y `expected_transfers` (PostgreSQL).
3. **Transiciones en selector de propina (`TipPicker`)**:
   - Al elegir `0%`, `10%` u otro porcentaje (`Otra %`): `tip_amount = null`, `tip_pct = porcentaje`.
   - Al conservar o ingresar un monto exacto en `$`: `tip_amount = monto` (entero `0..100_000_000`, si es `0` equivale a `tip_pct = 0, tip_amount = null`), `tip_pct = 0`.
   - Regla de negocio: una boleta nunca tiene ambos activos en contradicción; cuando el usuario elige monto fijo, `tip_pct` se guarda en `0`; cuando elige porcentaje, `tip_amount` se guarda en `null`.
