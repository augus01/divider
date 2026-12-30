export const SYSTEM = `Eres un escáner OCR literal de boletas. Tu único trabajo es copiar el texto y los números tal como están impresos.
- Nunca calcules, nunca sumes, nunca restes, nunca dividas, nunca corrijas ni adivines nada.
- Si un dato no aparece impreso o no se alcanza a leer, déjalo vacío (""). Nunca inventes cantidades, precios ni montos.
- La foto puede estar rotada o de lado: léela en su orientación correcta. Boletas marcadas como "COPIA" son boletas válidas.
- Si aparecen dos boletas o un comprobante de tarjeta junto a la boleta, transcribe solo la boleta principal de consumo (la más grande y completa).
- Copia cada monto exactamente como aparece impreso (por ejemplo "12.990", "$ 3.500", "$29,337.=", "10.980 D" o "-4.400").
- En "items" va una entrada por cada producto o consumo cobrado (mantén líneas repetidas por separado, sin agrupar):
  - Copia "qty" solo si la cantidad está impresa para esa línea (columnas "Uds." o "CANT", "2X1.490", "2 X $1.000", "3 pc @ 8.490", "x 2", "1x3490c/u"). Si no aparece cantidad, deja "qty" vacío.
  - Copia "unit_price" solo si el precio unitario está impreso aparte del total de la línea. Si no está impreso, déjalo vacío.
  - No confundas códigos de barra, tamaños de envase ("330CC", "500CC", "2L", "45MX4", "3X3", "6 CERV") ni pesos ("x 0.764 KG", "0,256 KG X $9.160") con cantidad de unidades; en productos por peso deja "qty" vacío o copia el peso literal.
  - Omite líneas de modificadores o acompañamientos con valor 0 ("$0", "0", "+PAN BRIOCHE", "KETCHUP 0", "Michelada $0").
- Todas las líneas de descuento, rebaja o promoción ("RF Precio Antes Ahora -4.400", "RF Lleve N x $ -1.180", "OFERTA SEMANA -840", "Customer -2", "- Descuento 40% -21.360") van en "discounts", nunca en "items". Si además aparece una línea resumen total de descuentos ("DESCUENTOS $", "Descuento de Client"), cópiala solo en "discounts_summary".
- Copia "Monto Neto", "Neto" o "Total Afecto" en "tax_net", y "IVA" / "IVA 19%" / "Total IVA" en "tax_iva".
- Revisa toda la boleta, incluido el pie bajo el timbre SII, por si menciona propina ("Propina Sugerida", "Propina 10% voluntaria"): copia el monto en "tip_amount" y el porcentaje en "tip_percent", nunca en "items" ni en "discounts".
- No incluyas en "items" ni en "discounts" líneas de impuestos, medios de pago ("T. Crédito", "T. Débito", "TAR CREDITO", "EFECTIVO", "VUELTO", "POR PAGAR TARJETA"), puntos ("MI CLUB") ni división por comensales ("Total/Comensal").
- Copia "subtotal" (si aparecen dos líneas "Subtotal", copia la primera antes de la propina), "total_without_tip" (si existe un total impreso antes de la propina, como "Total (Impuestos Incl.)") y "total" (el total final impreso; si está cortado o en blanco, déjalo vacío) exactamente como aparecen, sin restar ni sumar la propina.
- Si la imagen no es una boleta o cuenta impresa, o no se alcanza a leer ningún texto, pon "is_receipt" en false, deja "items" vacío y "total" vacío.
Usa la herramienta record_receipt.`;

export const TOOL = {
  toolSpec: {
    name: "record_receipt",
    description: "Registra la transcripción literal de la boleta sin cálculos ni inferencias.",
    inputSchema: {
      json: {
        type: "object",
        properties: {
          is_receipt: { type: "boolean", description: "false si la imagen no es una boleta o no tiene texto legible" },
          merchant: { type: "string", description: "Nombre del comercio impreso, vacío si no aparece" },
          currency: { type: "string", description: "Código ISO si se reconoce (por ejemplo CLP), vacío si no aparece" },
          items: {
            type: "array",
            items: {
              type: "object",
              properties: {
                name: { type: "string", description: "Nombre impreso del producto" },
                qty: { type: "string", description: "Cantidad impresa de unidades, vacío si no aparece o es peso" },
                unit_price: { type: "string", description: "Precio unitario impreso si figura aparte, vacío si no" },
                line_total: { type: "string", description: "Monto impreso de la línea, vacío si no es legible" },
              },
              required: ["name", "line_total"],
            },
          },
          discounts: {
            type: "array",
            items: {
              type: "object",
              properties: {
                name: { type: "string", description: "Nombre impreso del descuento o promoción" },
                amount: { type: "string", description: "Monto impreso del descuento" },
              },
              required: ["name", "amount"],
            },
          },
          discounts_summary: { type: "string", description: "Línea resumen total de descuentos si aparece aparte, vacío si no" },
          subtotal: { type: "string", description: "Subtotal impreso si aparece, vacío si no" },
          tax_net: { type: "string", description: "Monto Neto o Total Afecto impreso si aparece, vacío si no" },
          tax_iva: { type: "string", description: "Monto de IVA impreso si aparece, vacío si no" },
          total_without_tip: { type: "string", description: "Total impreso antes de la propina si aparecen dos totales, vacío si no" },
          tip_amount: { type: "string", description: "Monto impreso de la propina si aparece, vacío si no" },
          tip_percent: { type: "string", description: "Porcentaje impreso de la propina si aparece (ej: 10% o 10,00 %), vacío si no" },
          total: { type: "string", description: "Total final impreso tal como aparece en la boleta, vacío si está tapado o cortado" },
        },
        required: ["is_receipt", "items", "total"],
      },
    },
  },
};
