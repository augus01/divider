# Data Model: Selector de idioma español e inglés y traducción completa

No se crean ni modifican tablas en PostgreSQL. El modelo de datos corresponde al estado de preferencia en el cliente y a la estructura de los catálogos de traducción y del resumen compartible.

## Entities

### 1. LanguagePreference

Representa el idioma activo de la interfaz en el dispositivo actual.

| Field | Type / Constraint | Description |
|-------|-------------------|-------------|
| `locale` | `"es" \| "en"` (required, default `"es"`) | Idioma activo de la aplicación. Cualquier otro valor es rechazado y normalizado al respaldo válido. |
| `storageKey` | Literal `"divider-locale"` | Clave en `localStorage` para persistir la preferencia entre recargas; si el almacenamiento falla o no existe, el estado persiste en memoria. |
| `queryParam` | Query param `lang` (`"es" \| "en"`, case-insensitive) | Si aparece en `location.search` con un valor soportado, tiene precedencia al inicializar y actualiza la preferencia guardada. |

**State Transitions**:
- Inicialización (`initLocale()`): lee `location.search` (`lang`) → si inválido/ausente lee `localStorage("divider-locale")` → si inválido/ausente usa `"es"`. Sincroniza `<html lang>`, `<title>` y `<meta name="description">`.
- Cambio manual (`setLocale(next)`): si `next` es `"es"` o `"en"` y difiere del valor actual, actualiza el valor en memoria, guarda en `localStorage` de forma segura, actualiza `<html lang>` y metadatos, y notifica a todos los suscriptores React en el mismo tick.

### 2. DocumentLocaleMeta

Metadatos del documento sincronizados con `LanguagePreference.locale`.

| Field | Type / Constraint | Description |
|-------|-------------------|-------------|
| `lang` | `"es" \| "en"` | Valor aplicado a `document.documentElement.lang`. |
| `title` | Non-empty string | Título de pestaña (`"Divider"`). |
| `description` | Non-empty string, sin emojis ni `!` | Texto aplicado a `<meta name="description">`. |

### 3. DomainCopyCatalog

Catálogo tipado de textos por feature o módulo compartido.

| Field | Type / Constraint | Description |
|-------|-------------------|-------------|
| `es` | Objeto/funciones tipadas (`Messages`) | Textos en español de Chile con tuteo, mayúscula inicial, sin emojis ni signos de exclamación. |
| `en` | Mismo tipo exacto `Messages` que `es` | Traducción al inglés natural, mayúscula inicial de oración, sin emojis ni signos de exclamación. |

**Invariants**:
- Paridad estructural garantizada por TypeScript (`Record<Locale, Messages>`): no puede existir una clave en `es` sin su par exacto en `en`.
- Ningún catálogo importa React ni módulos de red (compatible con `domain/` puro, ADR 03).

### 4. SummaryRequest (API extension)

Extensión retrocompatible del cuerpo enviado a `POST /api/bills/:id/summary`.

| Field | Type / Constraint | Description |
|-------|-------------------|-------------|
| `locale` | Optional `"es" \| "en"`, default `"es"` | Idioma solicitado para redactar el resumen en Bedrock o en la plantilla fija verificada. Cualquier valor fuera del conjunto se normaliza a `"es"`. |
