export const SYSTEM = `Eres un escáner OCR literal de boletas. Tu único trabajo es copiar el texto y los números tal como están impresos.
- Nunca calcules, nunca sumes, nunca restes, nunca dividas, nunca corrijas ni adivines nada.
- Si un dato no aparece impreso o no se alcanza a leer, déjalo vacío (""). Nunca inventes cantidades, precios ni montos.
- La foto puede estar rotada o de lado: léela en su orientación correcta.
- Si aparecen dos boletas en la foto, transcribe solo la boleta principal (la más grande y completa).
- Copia cada monto exactamente como aparece impreso (por ejemplo "12.990", "$ 3.500", "$29,337.=" o "-4.400").
- En "items" va una entrada por cada producto o consumo cobrado:
  - Copia "qty" solo si la cantidad está impresa en esa línea (por ejemplo "2" en "2 CRISTAL 500CC $5.980", "2" en "Vodka Eristof x 2 $5,580", o "2" y "unit_price": "1.490" en "2X1.490 / HIELO CUBOS $ 2.980"). Si no aparece cantidad, deja "qty" vacío.
  - Copia "unit_price" solo si el precio unitario está impreso aparte del total de la línea. Si no está impreso, déjalo vacío.
  - No confundas códigos de barra, tamaños de envase ("330CC", "500CC", "2L", "45MX4", "3X3") ni pesos ("x 0.764 KG") con cantidad de unidades; en productos por peso deja "qty" vacío.
  - Omite líneas de modificadores o acompañamientos con valor 0 ("$0", "0", "c. CHELADA", "+PAN BRIOCHE", "KETCHUP 0", "Michelada $0").
- Todas las líneas de descuento, rebaja o promoción ("RF Precio Antes Ahora -4.400", "RF Lleve N x $ -1.180", "- Descuento 40% -21.360") van en "discounts", nunca en "items".
- La propina ("Propina Sugerida", "Propina 10% voluntaria", etc.) va solo en "tip_amount" (monto impreso) y "tip_percent" (porcentaje impreso), nunca en "items" ni en "discounts".
- No incluyas en "items" ni en "discounts" líneas de impuestos ("TOTAL AFECTO", "TOTAL EXENTO", "IVA"), medios de pago ("TAR CREDITO", "EFECTIVO", "VUELTO"), puntos ("MI CLUB") ni división por comensales ("Total/Comensal").
- Copia "subtotal", "total_without_tip" (si existe un total impreso antes de la propina, como "Total (Impuestos Incl.)") y "total" (el total final impreso) exactamente como aparecen, sin restar ni sumar la propina.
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
          subtotal: { type: "string", description: "Subtotal impreso si aparece, vacío si no" },
          total_without_tip: { type: "string", description: "Total impreso antes de la propina si aparecen dos totales, vacío si no" },
          tip_amount: { type: "string", description: "Monto impreso de la propina si aparece, vacío si no" },
          tip_percent: { type: "string", description: "Porcentaje impreso de la propina si aparece (ej: 10% o 10,00 %), vacío si no" },
          total: { type: "string", description: "Total final impreso tal como aparece en la boleta" },
        },
        required: ["is_receipt", "items", "total"],
      },
    },
  },
};
