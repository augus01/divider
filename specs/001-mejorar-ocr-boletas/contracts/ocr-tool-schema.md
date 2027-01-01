# Contracts: OCR de boletas chilenas y propina exacta

**Feature**: `001-mejorar-ocr-boletas`  
**Date**: 2026-12-30

## 1. Contrato de herramienta Bedrock Converse (`record_receipt`)

Archivo: `server/receipts/prompt.ts`

- **Principio rector (solo extracción)**: El prompt instruye al modelo únicamente a **copiar texto impreso de forma literal** en cada campo del esquema. El modelo nunca suma, resta, multiplica, infiere montos faltantes, decide duplicidad de descuentos ni convierte pesos/cantidades; todas esas reglas y sumas las ejecuta exclusivamente el código en `src/shared/receipt.ts`.
- **Restricción de compatibilidad Nova Pro**: Las llaves de nivel superior de `toolSpec.inputSchema.json` DEBEN ser exactamente `["type", "properties", "required"]` (sin `additionalProperties`, `$schema`, etc.).
- **Restricción de `inferenceConfig`**: Mantener `{ maxTokens: 4096 }` sin `temperature` (contrato verificado en `server/receipts/services.test.ts`).

### Esquema `inputSchema.json`

```json
{
  "type": "object",
  "properties": {
    "is_receipt": { "type": "boolean" },
    "merchant": { "type": "string" },
    "currency": { "type": "string" },
    "items": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "name": { "type": "string" },
          "qty": { "type": "string" },
          "unit_price": { "type": "string" },
          "line_total": { "type": "string" }
        },
        "required": ["name", "line_total"]
      }
    },
    "discounts": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "name": { "type": "string" },
          "amount": { "type": "string" }
        },
        "required": ["name", "amount"]
      }
    },
    "discounts_summary": { "type": "string" },
    "subtotal": { "type": "string" },
    "tax_net": { "type": "string" },
    "tax_iva": { "type": "string" },
    "tip_suggested_amount": { "type": "string" },
    "tip_suggested_pct": { "type": "string" },
    "total": { "type": "string" },
    "total_with_tip": { "type": "string" }
  },
  "required": ["is_receipt", "items", "total"]
}
```

## 2. Contrato HTTP `POST /api/receipts/:billId/:slot/:photoId/parse`

Archivo: `server/receipts/routes.ts`

- **Request body**: `{ "preview"?: boolean }` (sin cambios).
- **Respuesta `200` con `preview: true`**:
  ```json
  {
    "reading": {
      "merchant": "El Rey de las Micheladas",
      "total": 26930,
      "tip_pct": 0,
      "tip_amount": 2693,
      "items": [
        { "kind": "item", "position": 0, "name": "CRISTAL 500CC c. CHELADA", "qty": 2, "unit_price": 2990, "line_total": 5980 }
      ]
    }
  }
  ```
- **Respuesta `200` con `preview: false`**: guarda en `rpc/replace_receipt` incluyendo `tip_pct: n.tip_pct` y `tip_amount: n.tip_amount`, asocia la foto y devuelve `{ "ok": true }`.
- **Respuesta `422` si no es boleta**: `{ "error": "Esto no parece una boleta.", "code": "not_receipt" }` (sin cambios).

## 3. Contratos RPC de PostgreSQL (migración nueva)

Archivo: `migrations/20261230120300_receipt_tip_amount.sql` (timestamp posterior a `20261230120200_closed_bill_viewers.sql`)

1. **Columna en `public.receipts`**:
   - `tip_amount integer check (tip_amount is null or (tip_amount >= 0 and tip_amount <= 100000000))`
2. **`public.replace_receipt(...)`**:
   - En `p_receipt` JSONB, acepta `tip_amount`:
     - Si `p_receipt ? 'tip_amount'`: asigna `(p_receipt ->> 'tip_amount')::integer` (permite establecer un entero o `null` explícitamente para volver a modo porcentaje).
     - Si no viene la llave: conserva `r.tip_amount`.
   - Mantiene la firma actual `(p_bill_id uuid, p_items jsonb, p_receipt jsonb, p_confirmed_item_ids uuid[] default '{}', p_receipt_id uuid default null)`.
3. **`public.set_receipt_tip(p_receipt_id uuid, p_tip_pct integer, p_tip_amount integer default null)`**:
   - Retrocompatible con llamadas de 2 parámetros (cuando no se pasa `p_tip_amount`, queda `null` y rige `p_tip_pct`).
   - Cuando `p_tip_amount is not null`: guarda `tip_amount = p_tip_amount` y `tip_pct = 0`.
   - Cuando `p_tip_amount is null`: guarda `tip_amount = null` y `tip_pct = p_tip_pct`.
   - Mantiene `revoke ... from public, anon` y `grant execute ... to authenticated` y la verificación de anfitrión + salida abierta.
4. **`private.expected_transfers(b uuid)`**:
   - Actualiza el cálculo de `weight` de cada boleta a:
     `coalesce(r.total, 0) + coalesce(r.tip_amount, floor(coalesce(r.total, 0)::numeric * r.tip_pct / 100 + 0.5))`
5. **Lectura en `src/features/cuenta/api/bills.ts`**:
   - Incluir `tip_amount` en el `select` de `receipts`.

## 4. Contrato UI del selector de propina (`TipPicker`)

Archivo: `src/components/TipPicker.tsx`

- Props puras (regla `AGENTS.md`: `src/components/` recibe todo por props):
  - `value`: `number` (`tip_pct`, `0..100`)
  - `amount`: `number | null` (`tip_amount`, opcional/nullable; cuando no es `null`, muestra modo monto exacto en pesos)
  - `currency`: `string` (para formatear el monto si se muestra)
  - `onChange`: `(next: { tip_pct: number; tip_amount: number | null }) => void` (o callback equivalente limpio)
  - `label`, `disabled`, `confirm` (existentes)
- Opciones visibles para el usuario en español de Chile (tuteo, mayúscula solo inicial, sin emojis ni exclamaciones):
  - `0%` → `{ tip_pct: 0, tip_amount: null }`
  - `10%` → `{ tip_pct: 10, tip_amount: null }`
  - `Otra` (porcentaje libre) → `{ tip_pct: N, tip_amount: null }`
  - `Monto` (monto fijo en `$`, preseleccionado automáticamente cuando la boleta trae `tip_amount != null`, permitiendo editar el monto en pesos o cambiar a porcentaje).
