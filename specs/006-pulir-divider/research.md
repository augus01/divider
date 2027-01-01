# Research & Audit Findings: Pulir Divider

**Feature**: `006-pulir-divider` | **Date**: 2026-12-31

## 1. Primera carga en frío (cascada sesión → chunk → datos)

- **Decision**: Parsear la ruta inicial desde `location.hash` al cargar el módulo (`src/app/routes.ts`) y disparar en paralelo: (a) `checkSession()` (compartiendo la promesa en vuelo), (b) el `import()` del chunk exacto de la ruta inicial (sin precargar chunks de otras rutas como `Ranking` desde la landing, preservando `e2e/lazy-screens.spec.ts`), y (c) la precarga de datos correspondiente (`prefetchTable`, `prefetchRounds`, `prefetchPagos` para `/b/:id/*`; `prefetchGroup` para `/grupos/:id`), deduplicando las promesas en vuelo en `useTable`, `useRound`, `usePagos` y `useGrupo`. Además, renderizar `Join` y `JoinGroup` sin bloquear en `uid === undefined`, y reemplazar `LogoLoader` por `ScreenSkeleton` con `role="status"`.
- **Rationale**: Hoy `App.tsx` espera `checkSession()` en `useEffect`, recién entonces monta el componente `lazy(...)` (descargando el chunk) y recién al montarse el componente se dispara `useTable` → `useRound` → `usePagos`. En una carga en frío eso encadena 3 a 4 viajes de red secuenciales mientras se muestra el logo girando. Al lanzar los tres en paralelo desde el inicio y deduplicar promesas en vuelo, se elimina la cascada sin duplicar solicitudes HTTP.
- **Alternatives considered**:
  - *Quitar code-splitting y meter todas las pantallas en el bundle inicial*: descartado porque penaliza la portada (`Home`) y rompe el contrato verificado por `e2e/lazy-screens.spec.ts`.
  - *Crear un endpoint backend agregado `/api/boot`*: descartado porque el requerimiento es pulir lo existente sin añadir APIs nuevas ni tocar seguridad/RLS, y los datos ya se consultan en paralelo por la API del mismo origen.

## 2. Lobby de Juegos en demo (espera ~10 s con «Fuera»)

- **Decision**: Reemplazar el registro secuencial de Cata, Benja y Sofi (`LOBBY_STEP_MS = 450 ms` × 3 + `reloadTable` + `joinLobby` polling por cada uno) en `useDemoGames.ts` por una llamada paralela inmediata (`Promise.all`) sobre `pendingDemoLobbyMembers(players, readyKey)` en cuanto se abre el lobby (0 ms de espera), seguida de un único `reloadTable()` (si falta algún integrante en `members`) y `refreshLobby()` en paralelo, con re-disparo seguro si `readyKey` cambia mientras una sincronización está en vuelo.
- **Rationale**: El flujo actual espera 450 ms por amigo, llama 1 RPC, espera 5 consultas de `reloadTable` y 2 consultas de `joinLobby` antes de pasar al siguiente amigo; además, si `inFlight.current` seguía en `true` cuando el efecto se re-ejecutaba, el siguiente amigo se perdía hasta el siguiente ciclo de polling (3 s o 18 s). En paralelo con 0 ms todos entran y dan «Listo» en una sola ida y vuelta (~200–600 ms).
- **Alternatives considered**:
  - *Solo bajar `LOBBY_STEP_MS` a 100 ms manteniendo secuencia*: descartado porque aún requiere 3 roundtrips secuenciales de red + 3 recargas de tabla/lobby, y deja la carrera de `inFlight`.

## 3. Resumen (explicación repetida por transferencia e integrantes duplicados)

- **Decision**:
  1. Eliminar `<Participants />` (la tira horizontal `.members-strip`) de `Resumen.tsx`, conservando únicamente `<Members />` (la lista única «Integrantes (N) · cada uno debe/paga» con «Tú» primero y detalle desplegable).
  2. Agregar `explainTransfers(transfers, ctx)` en `src/features/salida/domain/transferDetail.ts` que devuelve `{ ownLine, byTransfer }`: `ownLine` explica el balance del usuario actual **una sola vez** al principio de Transferencias, y cada tarjeta de transferencia muestra únicamente la explicación de la contraparte (más la línea de cobertura parcial si aplica).
- **Rationale**: Cuando una persona pagó la cuenta y 3 amigos le deben, hoy se repite la misma línea «Pagaste $16.000 (…) − tu parte… = te deben…» 3 veces seguidas; cuando debe a 2 personas, repite 2 veces «Tu parte… − pagaste… = te faltan…». Sacar `ownLine` una sola vez deja exactamente una explicación por persona sin perder claridad cuando hay una sola transferencia ni mencionar a terceros no involucrados.
- **Alternatives considered**:
  - *Ocultar por completo el detalle de transferencias*: descartado porque quita transparencia sobre por qué corresponde cada monto cuando hay varias boletas pagadas por distintas personas.

## 4. Landing en computador (botones partidos en dos líneas)

- **Decision**: En `Home.tsx` y `src/app/index.css`:
  1. Mover `<p className="eyebrow show-m">` y `<p className="eyebrow show-d">` debajo del contenedor `.hero-ctas` para que no aplasten los botones en la fila horizontal.
  2. Agrupar «Nueva salida», «Probar sin boleta» y «Ver mis salidas» dentro de `.hero-ctas` (ocultando solo «Tengo un código» en escritorio porque ya está en `.nav-desktop`) con `white-space: nowrap`, `flex: none` y padding/gap calibrado en `@media (min-width: 900px)` para que los tres botones queden en una sola línea sin partir su texto desde 900 px hasta 1440 px+.
  3. Añadir `white-space: nowrap` a los enlaces y botones de `.nav-desktop` («Mis salidas», «Tengo un código», navegación) y evitar wrapping no deseado de la barra superior en escritorio.
- **Rationale**: Hoy `.btn` carece de `white-space: nowrap`, `<p className="eyebrow show-d">` compite por ancho dentro del flex row `.hero-ctas`, y «Ver mis salidas» vive fuera de `.hero-ctas` en una segunda línea. El ajuste resuelve ambos quiebres (dentro de los botones y entre botones) sin romper el diseño móvil.
- **Alternatives considered**:
  - *Hacer la columna izquierda del hero mucho más ancha sacrificando la tarjeta ejemplo*: descartado porque desbalancea la portada en 900–1024 px.

## 5. Hallazgos de auditoría de punta a punta y estados de error

1. **Colisión de `.field` en `src/app/index.css`**: El bloque agregado al final para Grupos sobrescribió `.field` con `display: flex; flex-direction: column; font-size: 14px; font-weight: 500;`, causando zoom automático en iOS en todos los inputs `.field` y doble borde/altura fija en los `<label className="field">` de `NewGroupSheet` y `JoinGroup`. Solución: eliminar la redefinición y migrar `NewGroupSheet` y `JoinGroup` a `.field-label` + `<input className="field" />`.
2. **Estilos faltantes en `ShareSummarySheet` e `ItemList`**: `.summary-toggle` (casilla «Incluir datos para transferir») y `.split-shares-wrap`/`.split-shares-edit` no tenían reglas CSS. Además, `ShareSummarySheet.copyText` tragaba errores de portapapeles sin avisar y dejaba un `setTimeout` sin limpiar.
3. **Traducción de sesión vencida (`status === 401`)**: `server/auth/session.ts` y `server/receipts/routes.ts` responden HTTP 401 con `{ error: "Tu sesión venció." }`, pero `failureMessage()` en `src/shared/errors.ts` solo buscaba `/not authenticated|JWT/` y no miraba `error.status === 401`, mostrando fallbacks genéricos en vez del aviso claro de sesión vencida.
4. **Pantallas de error sin «Reintentar» o con estructura rota**:
   - `LoadError.tsx` enlazaba «Ir a mis salidas» a `#/` en vez de `#/salidas`.
   - `Grupo.tsx` envolvía `<LoadError>` dentro de `<main className="app">`, duplicando `<main>` y `<Brand />`.
   - `Review.tsx` dejaba un formulario roto sin botón «Reintentar» si fallaba la carga inicial, y su error inline no tenía `role="alert"`.
   - `Ranking.tsx`, `Reflejos.tsx` y `Ronda.tsx` ocultaban errores iniciales de `useRound` detrás de estados vacíos («Todavía no han jugado…» / «Sin ronda activa») sin botón «Reintentar».
   - `Salida.tsx` reemplazaba toda la salida por `<LoadError>` ante una caída transitoria del polling de 5 s aun cuando `data` ya estaba cargada; se debe mantener la salida visible con alerta inline + «Reintentar» si ya había datos y mostrar `<LoadError>` solo cuando falla la carga inicial (`!data`).
   - `useSalidas.ts` y `useGrupos.ts` perdían el error devuelto por la API y mostraban siempre el mismo texto genérico incluso ante caída de conexión o 401.
   - `NewBillSheet.tsx` omitía `role="alert"` en su contenedor `.error`.
5. **Fallo de Bedrock / lectura automática de boleta (`Upload.tsx`)**: Ningún `<input type="file">` reiniciaba `e.currentTarget.value = ""`, por lo que al fallar Bedrock y volver a elegir la misma foto el navegador no disparaba `onChange`. Además, `CameraView` usaba `role="status"` en vez de `role="alert"` al mostrar un error.
6. **Doble toque sincrónico**: Varios manejadores (`useNewBill`, `Join`, `NewGroupSheet`, `JoinGroup`, `useGrupo`, `useSalida`, `Ronda.handleStart`, `MonedaGame.choose`, `usePagos`, `Review.save`, `Dividir.splitEqually`, `DeleteSalida`, `PrivacyActions`, `Upload.demo`, `usePhotoRead`) dependían únicamente de `useState(busy)`, que no impide dos invocaciones en el mismo tick antes del re-render. Se protege cada uno con un `useRef(false)` sincrónico.
