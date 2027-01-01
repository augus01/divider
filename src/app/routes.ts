import type { SkeletonVariant } from "@/components/ScreenSkeleton";
import { isDemoPath } from "@/shared/demo";
import { SHARED_COPY } from "@/shared/i18n";
import type { Locale } from "@/shared/locale";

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
  if (!a && isDemoPath(pathname)) return { name: "salidas" };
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

/** En demo se pide la entrada si falta sesión o si Mis salidas aún no tiene perfil demo. */
export function needsDemoEntry(route: Route, uid: string | null, hasDemoProfile: boolean, demo: boolean): boolean {
  if (!demo || !requiresSessionToRender(route)) return false;
  return uid === null || (route.name === "salidas" && !hasDemoProfile);
}

export function skeletonForRoute(route: Route, locale: Locale = "es"): { variant: SkeletonVariant; label: string } {
  const t = SHARED_COPY[locale];
  switch (route.name) {
    case "salidas": return { variant: "salidas", label: t.loadingOutings };
    case "join":
    case "joinGroup": return { variant: "join", label: t.loadingScreen };
    case "group": return { variant: "group", label: t.loadingScreen };
    case "table": return { variant: "table", label: t.loadingScreen };
    case "summary": return { variant: "summary", label: t.loadingScreen };
    case "ronda":
    case "reflejos":
    case "ranking":
    case "minijuegos": return { variant: "lobby", label: t.loadingScreen };
    case "review":
    case "items":
    case "equal":
    case "choose":
    case "upload": return { variant: "review", label: t.loadingScreen };
    default: return { variant: "generic", label: t.loadingScreen };
  }
}
