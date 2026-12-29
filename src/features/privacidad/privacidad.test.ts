import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { BILL_DAYS, PAYOUT_DAYS, RECEIPT_PHOTO_DAYS } from "@/shared/retention";
import { Privacidad } from "./screens/Privacidad";

vi.mock("@/shared/retention", () => ({ BILL_DAYS: 31, PAYOUT_DAYS: 8, RECEIPT_PHOTO_DAYS: 9 }));

it("publica la versión, los datos de contacto y los plazos compartidos", () => {
  const html = renderToStaticMarkup(createElement(Privacidad));
  expect(html).toContain("Versión 1.0");
  expect(html).toContain("29 de diciembre de 2026");
  expect(html).toContain("[NOMBRE DEL RESPONSABLE]");
  expect(html).toContain("[CORREO DE CONTACTO]");
  expect(html).toContain(`o ${PAYOUT_DAYS} días después de cerrar la cuenta.`);
  expect(html).toContain(`Las fotos de boletas se borran ${RECEIPT_PHOTO_DAYS} días después del cierre.`);
  expect(html).toContain(`La salida completa se borra ${BILL_DAYS} días después del cierre.`);
});
