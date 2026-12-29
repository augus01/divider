import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { PAYOUT_FORM_NOTICE } from "@/shared/retention";
import { PayoutSheet } from "./PayoutSheet";

it("muestra el RUT opcional y el aviso de conservación junto al botón para guardar", () => {
  const markup = renderToStaticMarkup(
    <PayoutSheet trigger={Object.create(null) as HTMLButtonElement} onSave={async () => null} onDismiss={() => {}} />,
  );
  expect(markup).toContain("El RUT, la cédula o el RIF son opcionales.");
  expect(markup).toContain(PAYOUT_FORM_NOTICE);
  expect(markup.indexOf(PAYOUT_FORM_NOTICE)).toBeGreaterThan(markup.indexOf("Guardar datos"));
});
