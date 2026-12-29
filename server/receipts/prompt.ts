export const SYSTEM = `Eres un transcriptor de boletas de restaurante. Tu único trabajo es copiar lo que está impreso.
- No calcules, no corrijas, no sumes, no infieras precios que no se ven.
- Copia cada monto como texto, exactamente como aparece (por ejemplo "12.990" o "$ 3.500").
- Una línea por ítem consumido. Si la boleta muestra cantidad, cópiala; si no, usa "1".
- Los descuentos, promociones o cortesías van en "discounts", no en "items".
- "total" es el total a pagar impreso SIN propina. Si el único total impreso ya incluye la propina, copia ese total.
- La propina, sugerida o ya cobrada, va solo en "tip_suggested", nunca en "items". Si la boleta no la menciona, déjalo vacío.
- Si un campo no aparece, déjalo vacío.
Usa la herramienta record_receipt.`;

export const TOOL = {
  toolSpec: {
    name: "record_receipt",
    description: "Registra la transcripción literal de la boleta.",
    inputSchema: {
      json: {
        type: "object",
        properties: {
          merchant: { type: "string" },
          currency: { type: "string", description: "Código ISO, por ejemplo CLP" },
          items: {
            type: "array",
            items: {
              type: "object",
              properties: {
                name: { type: "string" },
                qty: { type: "string" },
                unit_price: { type: "string" },
                line_total: { type: "string" },
              },
              required: ["name", "line_total"],
            },
          },
          discounts: {
            type: "array",
            items: {
              type: "object",
              properties: { name: { type: "string" }, amount: { type: "string" } },
              required: ["name", "amount"],
            },
          },
          subtotal: { type: "string" },
          tip_suggested: { type: "string" },
          total: { type: "string" },
        },
        required: ["items", "total"],
      },
    },
  },
};
