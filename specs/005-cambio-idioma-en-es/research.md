# Research: Selector de idioma español e inglés y traducción completa

## Decision 1: Motor de idioma propio en TypeScript sin librerías externas

- **Decision**: Implementar un almacén reactivo mínimo en `src/shared/locale.ts` (puro TS, sin React) más `src/shared/useLocale.ts` (`useSyncExternalStore`) y catálogos tipados por dominio (`Record<Locale, ...>`).
- **Rationale**: Divider evita dependencias innecesarias (ver `docs/architecture/decisions/README.md`). Un módulo de ~60 líneas ofrece tipado estricto en compilación (paridad garantizada entre `es` y `en`), cero overhead de runtime, compatibilidad con Node (`server/summary.ts`) y preservación del code-splitting por pantalla (`e2e/lazy-screens.spec.ts`).
- **Alternatives considered**:
  - `i18next` / `react-i18next`: agrega varias dependencias, archivos JSON sin verificación estricta de interpolaciones por defecto y más peso en el bundle inicial.
  - `React.Context` en `App.tsx`: obligaría a envolver cada test unitario de componentes con un Provider y no sirve directamente en helpers puros de `shared/` o `api/`. `useSyncExternalStore` sobre `src/shared/locale.ts` funciona tanto en React como en utilidades puras y pruebas sin wrappers extra.

## Decision 2: Idioma por defecto español (`es`) con parámetro `?lang=en` opcional

- **Decision**: Resolver el idioma inicial en orden: parámetro `?lang=en|es` en la URL → preferencia guardada en `localStorage("divider-locale")` → `"es"` por defecto. No auto-detectar `navigator.language`.
- **Rationale**: Los navegadores automatizados (incluido Playwright en `playwright.config.ts`) arrancan en `en-US` por defecto; auto-detectar `navigator.language` rompería las 13 suites E2E existentes en español y cambiaría el comportamiento por defecto para usuarios chilenos con el sistema en inglés. En cambio, mantener `"es"` por defecto, mostrar el toggle `ES / EN` en la parte superior de cada barra de navegación y aceptar `?lang=en` permite tanto cambiar en un clic como compartir un enlace directo en inglés para el jurado de AWS.
- **Alternatives considered**:
  - Auto-detectar `navigator.language`: descartado por romper compatibilidad y pruebas E2E existentes.
  - Idioma solo en hash (`#/en/...`): descartado porque duplica o rompe todos los enlaces compartidos (`#/m/CODE`, `#/g/CODE`, `#/b/ID`) y las rutas existentes.

## Decision 3: Selector `ES / EN` por props con clase dedicada `.lang-toggle`

- **Decision**: Crear `src/components/LanguageToggle.tsx` recibiendo `{ locale, onChange, tone? }` por props, usando `role="group"`, dos botones `ES` y `EN` con `aria-pressed` y clase CSS `.lang-toggle` (sin usar `.pill`).
- **Rationale**: Respeta la regla `src/components/` recibe todo por props (`AGENTS.md`), no interfiere con selectores estrictos de pruebas existentes como `page.locator(".table-top .pill")` en `e2e/divider.spec.ts` ni con `getByRole("status")` en `e2e/lazy-screens.spec.ts`, y permite una variante oscura (`tone="dark"`) para la cabecera de la cámara (`cam-top`) y pantallas de juego.
- **Alternatives considered**:
  - Un solo botón que muestra solo el idioma opuesto (`EN` / `ES`): es ambiguo si la etiqueta indica el idioma actual o al que cambiará; un control segmentado `ES | EN` con el activo resaltado y `aria-pressed` es inequívoco a primera vista.
  - Botón flotante global fuera de los navbars: incumple el pedido explícito del usuario de ubicar el toggle en la parte superior de todos los navbar y podría tapar contenido en pantallas móviles de 320 px.

## Decision 4: Traducción bilingüe del resumen para WhatsApp y validación numérica

- **Decision**: Extender `POST /api/bills/:id/summary` para aceptar `{ locale?: "es" | "en" }` en el cuerpo JSON, pasar el idioma al prompt de Amazon Bedrock y a `buildFixedSummary(input, locale)`, y ampliar `parseIntegerToken` en `src/shared/summary.ts` para aceptar separadores de miles por coma (`12,000`) además de punto (`12.000`), manteniendo el rechazo de decimales inventados.
- **Rationale**: Cuando el jurado pruebe el botón «Share summary» en una salida cerrada en inglés, recibirá un resumen redactado en inglés (vía Bedrock o plantilla fija verificada) con la misma garantía matemática contra alucinaciones de montos.
- **Alternatives considered**:
  - Mantener el resumen solo en español: rompería la inmersión del jurado justo en una de las funcionalidades destacadas con Amazon Bedrock.
