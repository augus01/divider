import { DEMO_PATH } from "./demo";

/** Cambia de pantalla: las rutas viven en el hash. */
export const go = (path: string) => { location.hash = path; };

/** Entra a la demo con una navegación completa para separar su sesión de la normal. */
export const goDemo = () => { location.href = `${DEMO_PATH}#/salidas`; };
