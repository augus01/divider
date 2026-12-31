import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { BILL_DAYS, DEMO_BILL_HOURS, GROUP_INACTIVE_DAYS, PAYOUT_DAYS, RECEIPT_PHOTO_DAYS } from "@/shared/retention";
import { Privacidad } from "./screens/Privacidad";

vi.mock("@/shared/retention", () => ({
  BILL_DAYS: 31,
  DEMO_BILL_HOURS: 25,
  GROUP_INACTIVE_DAYS: 91,
  PAYOUT_DAYS: 8,
  RECEIPT_PHOTO_DAYS: 9,
}));

it("publica la versión, los datos de contacto y los plazos compartidos", () => {
  const html = renderToStaticMarkup(createElement(Privacidad));
  expect(html).toContain("Versión 1.0");
  expect(html).toContain("29 de diciembre de 2026");
  expect(html).toContain("[NOMBRE DEL RESPONSABLE]");
  expect(html).toContain("[CORREO DE CONTACTO]");
  expect(html).toContain(`o ${PAYOUT_DAYS} días después de cerrar la salida.`);
  expect(html).toContain(`Las fotos de boletas se borran ${RECEIPT_PHOTO_DAYS} días después del cierre.`);
  expect(html).toContain(`La salida completa se borra ${BILL_DAYS} días después del cierre.`);
  expect(html).toContain(`Las salidas demo se borran a las ${DEMO_BILL_HOURS} horas de haberse creado.`);
  expect(html).toContain(`Los grupos sin actividad se borran a los ${GROUP_INACTIVE_DAYS} días.`);
});
