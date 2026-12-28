/**
 * Capas de Divider (docs/architecture/decisions/01-estructura-por-dominio.md).
 * test/capas.test.ts demuestra que cada regla rechaza la importación que prohíbe.
 */

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "shared-sin-dependencias-internas",
      comment: "shared/ no conoce el resto de la app. Mueve ahí solo utilidades sin dominio (ADR 01).",
      severity: "error",
      from: { path: "^src/shared/" },
      to: { path: "^src/(app|features|components|infrastructure)/" },
    },
    {
      name: "infraestructura-no-sube",
      comment: "infrastructure/ solo conoce shared/ (ADR 01).",
      severity: "error",
      from: { path: "^src/infrastructure/" },
      to: { path: "^src/(app|features|components)/" },
    },
    {
      name: "components-sin-dominio",
      comment: "components/ es interfaz reutilizable: recibe todo por props, sin features ni Supabase (ADR 01).",
      severity: "error",
      from: { path: "^src/components/" },
      to: { path: "^src/(app|features|infrastructure)/" },
    },
    {
      name: "features-no-importan-app",
      comment: "Un feature no conoce las rutas que lo montan; para navegar usa @/shared/navigation (ADR 01).",
      severity: "error",
      from: { path: "^src/features/" },
      to: { path: "^src/app/" },
    },
    {
      name: "features-solo-por-index",
      comment: "De otro feature se importa solo @/features/<dominio> (su index.ts), nunca sus archivos internos (ADR 01).",
      severity: "error",
      from: { path: "^src/features/([^/]+)/" },
      to: { path: "^src/features/[^/]+/", pathNot: ["^src/features/$1/", "^src/features/[^/]+/index\\.ts$"] },
    },
    {
      name: "app-solo-pantallas",
      comment: "Desde fuera de features/ se importa el index.ts o una pantalla de screens/, que se carga por separado (ADR 01).",
      severity: "error",
      from: { path: "^src/", pathNot: "^src/features/" },
      to: { path: "^src/features/", pathNot: "^src/features/[^/]+/(index\\.ts$|screens/)" },
    },
    {
      name: "index-sin-pantallas",
      comment: "El index.ts no exporta pantallas: entrarían al paquete inicial y se perdería la carga diferida (ADR 01).",
      severity: "error",
      from: { path: "^src/features/[^/]+/index\\.ts$" },
      to: { path: "/screens/" },
    },
    {
      name: "supabase-solo-en-api",
      comment: "Solo features/*/api/ habla con Supabase. Crea ahí la función y llámala desde el hook o la pantalla (ADR 02).",
      severity: "error",
      from: { path: "^src/", pathNot: "^src/(infrastructure/|features/[^/]+/api/|.*\\.test\\.tsx?$)" },
      to: { path: "^src/infrastructure/supabase|node_modules/@supabase/" },
    },
    {
      name: "domain-puro",
      comment: "domain/ son cálculos puros: sin React, red, hooks ni interfaz, para poder probarlos solos (ADR 01 y 03).",
      severity: "error",
      from: { path: "^src/features/[^/]+/domain/", pathNot: "\\.test\\.ts$" },
      to: { path: "^src/(app|components|infrastructure)/|^src/features/[^/]+/(api|hooks|components|screens)/|node_modules/(react|react-dom)/" },
    },
    {
      name: "sin-ciclos",
      comment: "Dos módulos que se importan entre sí no se pueden entender ni probar por separado (ADR 01).",
      severity: "error",
      from: {},
      to: { circular: true },
    },
    {
      name: "sin-importaciones-sin-resolver",
      comment: "La importación no existe: revisa la ruta o el alias.",
      severity: "error",
      from: {},
      to: { couldNotResolve: true },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    parser: "swc",
    tsPreCompilationDeps: true,
    webpackConfig: { fileName: "./.dependency-cruiser.resolve.cjs" },
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default", "types"],
      extensions: [".ts", ".tsx", ".js", ".mjs", ".cjs", ".css"],
    },
  },
};
