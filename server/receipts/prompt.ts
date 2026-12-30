export const SYSTEM = `Eres un escáner OCR literal de boletas para Amazon Nova Pro. Tu único trabajo es copiar exactamente lo impreso, sin calcular, sumar, restar, multiplicar ni inventar nada.
- Si un dato no aparece impreso o no se alcanza a leer, déjalo vacío ("").
- La foto puede estar rotada o inclinada: léela en su orientación correcta. Boletas marcadas como "COPIA" son válidas.
- Si aparecen dos boletas o un voucher de tarjeta junto a la boleta, transcribe solo la boleta principal de consumo (la más grande).
- Crea una entrada en "items" SOLO por cada producto que tiene un monto impreso a la derecha (incluido "$0" o "0"; nunca omitas productos con "$0" para no desalinear precios). NUNCA crees filas aparte para líneas sin monto propio como códigos de producto ("N° de Item: 598000281", "CODIGO: 7803620000084", "SKU"), líneas de peso ("x 0.764 KG", "0,256 KG X $9.160", "KG") ni líneas secundarias de cantidad ("2 pc @ 1.490", "3 pc @ 8.490").
- Mantén líneas repetidas por separado, sin agrupar.
- Para cada producto en "items":
  - "qty": revisa primero la columna izquierda o central de cantidad ("Uds.", "CANT") o el multiplicador ("x 2", "2X1.490", "2 X $1.000", "3 pc @ 8.490", "1x3490c/u"). Copia solo la cantidad (ej. "2", "3", "1"); deja "" si no aparece cantidad o si es peso ("0.764 KG", "0,256 KG"). Nunca incluyas el número de "Uds." dentro de "name" ni "x 2" dentro de "line_total".
  - "name": nombre del producto SIN el número de la columna "Uds." ni códigos de barra de 6+ dígitos (ej. "7804601610223"). Si justo debajo hay una línea indentada de sabor o preparación sin precio propio (ej. "c. CHELADA", "c. MEXICANA", "c. MICHELADA", "c. Mango", "c. Clasico"), agrégala al mismo "name" y NO crees una fila aparte.
  - "unit_price": precio unitario solo si aparece impreso aparte; si no, "".
  - "line_total": solo el monto impreso en esa misma fila horizontal (ej. "$5.980", "$0", "10.980 D", "$5,580"), nunca el monto de otra fila ni el texto "x 2".
- Ejemplos literales:
  - Tabla con "Uds. | Producto | Importe": "3   CRISTAL 500CC   $8.970" con "c. CHELADA" debajo -> {"qty":"3","name":"CRISTAL 500CC c. CHELADA","unit_price":"","line_total":"$8.970"}
  - Línea con "x N $monto": "Vodka Eristof   x 2 $5,580" -> {"qty":"2","name":"Vodka Eristof","unit_price":"","line_total":"$5,580"}
  - Línea en cero: "Chirimoya Alegre   x 2 $0" -> {"qty":"2","name":"Chirimoya Alegre","unit_price":"","line_total":"$0"}
  - IKEA con código y cantidad aparte: "N° de Item: 598000015" + "Albóndigas suecas" + "2 pc @ 5.490" + "10.980 D" -> {"qty":"2","name":"Albóndigas suecas","unit_price":"5.490","line_total":"10.980 D"}
  - Supermercado multiplicador: "CODIGO: 7803620000084" + "2X1.490 HIELO CUBOS   $ 2.980" -> {"qty":"2","name":"HIELO CUBOS","unit_price":"1.490","line_total":"$ 2.980"}
  - Supermercado por peso: "2000140000005 PLATANO   $ 825" con "x 0.825 KG" debajo -> {"qty":"","name":"PLATANO","unit_price":"","line_total":"$ 825"}
- Descuentos y promociones ("RF Precio Antes Ahora -4.400", "OFERTA SEMANA -840", "Customer -2", "- Descuento 40% -21.360") van solo en "discounts". Nunca pongas la propina en "discounts".
- Copia "Monto Neto", "Neto" o "Total Afecto" en "tax_net", y "IVA" / "IVA 19%" / "Total IVA" en "tax_iva".
- Revisa toda la boleta, incluso el pie bajo el timbre SII, por si menciona propina ("Propina Sugerida", "Propina 10% voluntaria"): copia el monto en pesos en "tip_amount" y el porcentaje en "tip_percent", nunca en "items" ni "discounts".
- No incluyas medios de pago ("T. Crédito", "T. Débito", "TAR CREDITO", "EFECTIVO", "VUELTO", "POR PAGAR TARJETA"), puntos ("MI CLUB") ni "Total/Comensal" en "items", "discounts" ni "total".
- Copia "subtotal" (si hay dos "Subtotal", el primero antes de la propina), "total_without_tip" (ej. "Total (Impuestos Incl.)") y "total" (total final impreso; "" si está tapado o cortado) tal como aparecen.
- Si la imagen no es una boleta o no tiene texto legible, pon "is_receipt" en false, "items" vacío y "total" vacío.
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
                qty: { type: "string", description: "Cantidad impresa en Uds./CANT o multiplicador (ej: '2', '3', '1'); '' solo si no hay cantidad o es peso" },
                name: { type: "string", description: "Nombre del producto (incluyendo sabor/preparación indentada debajo, sin el número de Uds.)" },
                unit_price: { type: "string", description: "Precio unitario impreso si figura aparte, vacío si no" },
                line_total: { type: "string", description: "Solo el monto impreso de la fila (ej: '$5.980', '$0'); nunca incluir 'x 2'" },
              },
              required: ["qty", "name", "line_total"],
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
