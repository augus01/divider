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
  expect(html).toContain('href="/privacidad">Cómo cuidamos tus datos</a>');
});

it("enlaza directamente a Mis salidas y carga las cuatro capturas sin carga diferida", () => {
  const html = renderToStaticMarkup(createElement(Home, { onSession: vi.fn() }));
  expect(html).toContain('href="/salidas"');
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

it("muestra las secciones gráficas de ocasiones, problema y pasos", () => {
  const html = renderToStaticMarkup(createElement(Home, { onSession: vi.fn() }));
  expect(html).toContain("Toca una ocasión para ver un ejemplo");
  expect(html).toContain("Asado en casa");
  expect(html).toContain("Fiestas Patrias");
  expect(html).toContain("Mascotas");
  expect(html).toContain("Forma tu grupo.");
  expect(html).toContain("Salidas en un toque");
  expect(html).not.toContain("Explora las funciones");
  expect(html).toContain('href="#juegos"');
  expect(html).toContain("Sin Divider");
  expect(html).toContain("Con Divider");
  expect(html).not.toContain("Toca un paso para ver cómo funciona");
  expect(html).toContain("Suben los gastos");
});

it("muestra el carrusel, sus secciones y el ejemplo del recargo", () => {
  const html = renderToStaticMarkup(createElement(Home, { onSession: vi.fn() }));
  expect(html.match(/name="juego-landing"/g)).toHaveLength(8);
  expect(html).toContain("Clásicos");
  expect(html).toContain("Para los más valientes");
  expect(html).toContain('<p class="t">Reflejos</p>');
  expect(html).toContain("$11.000");
  expect(html).toContain("$9.500");
  expect(html).toContain("$30.000");
});

it("mantiene los links dentro de /demo y oculta el botón Demo cuando corre en demo", () => {
  vi.stubGlobal("location", { pathname: "/demo/salidas" });
  try {
    const html = renderToStaticMarkup(createElement(Home, { onSession: vi.fn() }));
    expect(html).toContain('href="/demo/salidas"');
    expect(html).toContain('href="/demo/unirse"');
    expect(html).not.toContain("btn-brasa");
  } finally {
    vi.unstubAllGlobals();
  }
});
