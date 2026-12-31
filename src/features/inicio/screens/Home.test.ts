import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { BILL_DAYS, PAYOUT_DAYS, RECEIPT_PHOTO_DAYS } from "@/shared/retention";
import { Home } from "./Home";

vi.mock("@/shared/retention", () => ({ BILL_DAYS: 31, PAYOUT_DAYS: 8, RECEIPT_PHOTO_DAYS: 9 }));

it("enlaza la política de privacidad y muestra los plazos compartidos", () => {
  const html = renderToStaticMarkup(createElement(Home, { onSession: vi.fn() }));
  expect(html).toContain("Tus datos duran lo que dura la salida.");
  expect(html).toContain(`o ${PAYOUT_DAYS} días después de cerrar la salida.`);
  expect(html).toContain(`Las fotos de boletas se borran a los ${RECEIPT_PHOTO_DAYS} días y la salida completa a los ${BILL_DAYS}.`);
  expect(html).toContain('href="#/privacidad">Cómo cuidamos tus datos</a>');
});

it("enlaza directamente a Mis salidas y carga las cuatro capturas sin carga diferida", () => {
  const html = renderToStaticMarkup(createElement(Home, { onSession: vi.fn() }));
  expect(html).toContain('href="#/salidas"');
  for (const file of ["salidas.png", "foto.png", "verificar.png", "qr.png"]) {
    expect(html).toContain(`/pantallas/${file}`);
  }
  expect(html).not.toContain('loading="lazy"');
});

it("mantiene la landing al día con los 10 juegos, niveles y recargo en monto fijo", () => {
  const html = renderToStaticMarkup(createElement(Home, { onSession: vi.fn() }));
  for (const name of [
    "Reflejos", "Pulso", "Latido grupal", "Puntería", "Orden",
    "Colores", "Memoria", "El distinto", "Ruleta", "Cara o sello",
  ]) {
    expect(html).toContain(name);
  }
  expect(html).toContain("Normal o Difícil");
  expect(html).toContain("práctica previa");
  expect(html).toContain("Porcentaje (5 a 20%)");
  expect(html).toContain("Monto fijo");
});
