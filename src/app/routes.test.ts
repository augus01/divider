import { describe, expect, it } from "vitest";
import { isTableRoute, needsDemoEntry, parseHash, requiresSessionToRender, skeletonForRoute } from "./routes";

describe("routes", () => {
  it("parsea rutas de invitación, salidas, grupos y vistas de salida", () => {
    expect(parseHash("#/m/AB12CD", "/")).toEqual({ name: "join", code: "AB12CD" });
    expect(parseHash("#/unirse", "/")).toEqual({ name: "join" });
    expect(parseHash("#/g/XY98ZT", "/")).toEqual({ name: "joinGroup", code: "XY98ZT" });
    expect(parseHash("#/grupos/g-1", "/")).toEqual({ name: "group", groupId: "g-1" });
    expect(parseHash("#/salidas", "/")).toEqual({ name: "salidas" });
    expect(parseHash("#/b/bill-1", "/")).toEqual({ name: "table", billId: "bill-1", arg: undefined });
    expect(parseHash("#/b/bill-1/resumen", "/")).toEqual({ name: "summary", billId: "bill-1", arg: undefined });
    expect(parseHash("#/b/bill-1/ronda", "/")).toEqual({ name: "ronda", billId: "bill-1", arg: undefined });
    expect(parseHash("#/b/bill-1/detalle/r-1", "/")).toEqual({ name: "table", billId: "bill-1", arg: "r-1" });
    expect(parseHash("", "/privacidad")).toEqual({ name: "privacidad" });
    expect(parseHash("", "/")).toEqual({ name: "landing" });
    expect(parseHash("", "/demo")).toEqual({ name: "salidas" });
    expect(parseHash("#/", "/demo")).toEqual({ name: "salidas" });
    expect(parseHash("#/b/bill-1/resumen", "/demo")).toEqual({ name: "summary", billId: "bill-1", arg: undefined });
  });

  it("no bloquea pantallas de ingreso por código/QR esperando sesión", () => {
    expect(requiresSessionToRender({ name: "join", code: "ABC123" })).toBe(false);
    expect(requiresSessionToRender({ name: "joinGroup", code: "ABC123" })).toBe(false);
    expect(requiresSessionToRender({ name: "landing" })).toBe(false);
    expect(requiresSessionToRender({ name: "table", billId: "b-1" })).toBe(true);
    expect(requiresSessionToRender({ name: "salidas" })).toBe(true);
    expect(requiresSessionToRender({ name: "group", groupId: "g-1" })).toBe(true);
  });

  it("elige el esqueleto acorde a la ruta", () => {
    expect(isTableRoute({ name: "table", billId: "b-1" })).toBe(true);
    expect(isTableRoute({ name: "join", code: "123456" })).toBe(false);
    expect(skeletonForRoute({ name: "table", billId: "b-1" }).variant).toBe("table");
    expect(skeletonForRoute({ name: "summary", billId: "b-1" }).variant).toBe("summary");
    expect(skeletonForRoute({ name: "ronda", billId: "b-1" }).variant).toBe("lobby");
    expect(skeletonForRoute({ name: "join", code: "123456" }).variant).toBe("join");
    expect(skeletonForRoute({ name: "salidas" })).toEqual({ variant: "salidas", label: "Cargando tus salidas…" });
  });

  it("pide la entrada demo si falta sesión o si el perfil demo aún no existe en Mis salidas", () => {
    expect(needsDemoEntry({ name: "salidas" }, null, false, true)).toBe(true);
    expect(needsDemoEntry({ name: "salidas" }, "u1", false, true)).toBe(true);
    expect(needsDemoEntry({ name: "salidas" }, "u1", true, true)).toBe(false);
    expect(needsDemoEntry({ name: "salidas" }, "u1", false, false)).toBe(false);
    expect(needsDemoEntry({ name: "group", groupId: "g1" }, "u1", false, true)).toBe(false);
    expect(needsDemoEntry({ name: "group", groupId: "g1" }, null, false, true)).toBe(true);
    expect(needsDemoEntry({ name: "join", code: "ABC123" }, null, false, true)).toBe(false);
  });
});
