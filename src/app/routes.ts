import type { SkeletonVariant } from "@/components/ScreenSkeleton";

export type BillView =
  | "upload"
  | "choose"
  | "review"
  | "items"
  | "equal"
  | "invite"
  | "table"
  | "summary"
  | "ronda"
  | "reflejos"
  | "ranking"
  | "minijuegos";

export type Route =
  | { name: "landing" }
  | { name: "privacidad" }
  | { name: "salidas" }
  | { name: "join"; code?: string }
  | { name: "group"; groupId: string }
  | { name: "joinGroup"; code?: string }
  | { name: BillView; billId: string; arg?: string };

export type TableRoute = Exclude<
  Route,
  { name: "landing" | "privacidad" | "salidas" | "join" | "group" | "joinGroup" }
>;

const VIEWS: Record<string, BillView> = {
  boleta: "upload",
  division: "choose",
  revision: "review",
  items: "items",
  pareja: "equal",
  qr: "invite",
  ronda: "ronda",
  reflejos: "reflejos",
  ranking: "ranking",
  minijuegos: "minijuegos",
  detalle: "table",
  resumen: "summary",
};

export function parseHash(hash = location.hash, pathname = location.pathname): Route {
  const [, a, b, view, arg] = hash.replace(/^#/, "").split("/");
  if (a === "privacidad" || (!hash && pathname === "/privacidad")) return { name: "privacidad" };
  if (a === "unirse") return { name: "join" };
  if (a === "salidas") return { name: "salidas" };
  if (a === "como-funciona") return { name: "landing" };
  if (a === "grupos" && b) return { name: "group", groupId: b };
  if (a === "g") return { name: "joinGroup", code: b };
  if (a === "m" && b) return { name: "join", code: b };
  if (a === "b" && b) return { name: VIEWS[view ?? ""] ?? "table", billId: b, arg };
  return { name: "landing" };
}

export function isTableRoute(route: Route): route is TableRoute {
  return "billId" in route;
}

export function requiresSessionToRender(route: Route): boolean {
  return route.name !== "landing"
    && route.name !== "privacidad"
    && route.name !== "join"
    && route.name !== "joinGroup";
}

export function skeletonForRoute(route: Route): { variant: SkeletonVariant; label: string } {
  switch (route.name) {
    case "salidas": return { variant: "salidas", label: "Cargando tus salidas…" };
    case "join":
    case "joinGroup": return { variant: "join", label: "Cargando pantalla…" };
    case "group": return { variant: "group", label: "Cargando pantalla…" };
    case "table": return { variant: "table", label: "Cargando pantalla…" };
    case "summary": return { variant: "summary", label: "Cargando pantalla…" };
    case "ronda":
    case "reflejos":
    case "ranking":
    case "minijuegos": return { variant: "lobby", label: "Cargando pantalla…" };
    case "review":
    case "items":
    case "equal":
    case "choose":
    case "upload": return { variant: "review", label: "Cargando pantalla…" };
    default: return { variant: "generic", label: "Cargando pantalla…" };
  }
}
