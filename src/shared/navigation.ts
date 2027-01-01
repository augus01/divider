import { DEMO_PATH, isDemoLocation, isDemoPath } from "./demo";

/** Convierte una ruta interna en URL limpia, conservando el prefijo /demo cuando corresponde. */
export const appHref = (path: string, demo = isDemoLocation()) => {
  if (!path.startsWith("/") || path.startsWith("//") || isDemoPath(path)) return path;
  if (!demo) return path;
  return path === "/" ? `${DEMO_PATH}/salidas` : `${DEMO_PATH}${path}`;
};

const currentUrl = () => `${location.pathname}${location.search}${location.hash}`;

/** Cambia de pantalla sin recargar, con la ruta limpia. */
export const go = (path: string) => {
  const target = appHref(path);
  if (currentUrl() === target) return;
  history.pushState(null, "", target);
  window.dispatchEvent(new PopStateEvent("popstate"));
};

/** Reemplaza la entrada actual del historial. */
export const replace = (path: string) => {
  history.replaceState(null, "", appHref(path));
  window.dispatchEvent(new PopStateEvent("popstate"));
};

/** Entra a la demo con una navegación completa para separar su sesión de la normal. */
export const goDemo = () => { location.href = `${DEMO_PATH}/salidas`; };
