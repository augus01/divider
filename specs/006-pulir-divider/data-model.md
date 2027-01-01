# Data Model & Client State Invariants: Pulir Divider

**Feature**: `006-pulir-divider` | **Date**: 2026-12-31

No se modifican tablas, columnas, funciones SQL ni políticas RLS de PostgreSQL. Este documento define las estructuras e invariantes de estado en cliente introducidas o refinadas para cumplir la especificación.

## 1. Route Descriptor (`src/app/routes.ts`)

- **Entity**: `Route`
  - `name`: `"landing" | "privacidad" | "salidas" | "join" | "group" | "joinGroup" | BillView`
  - `billId` (cuando `name` es `BillView`): string no vacío extraído del hash `#/b/:billId/...`
  - `groupId` (cuando `name === "group"`): string no vacío extraído del hash `#/grupos/:groupId`
  - `code` (opcional en `"join"` y `"joinGroup"`): string extraído de `#/m/:code` o `#/g/:code`
- **Derived Mapping**:
  - `skeletonForRoute(route)`: retorna una variante de `SkeletonVariant` (`"table" | "summary" | "lobby" | "salidas" | "join" | "group" | "review" | "generic"`) y el texto accesible (`label`) para `role="status"`.
  - `requiresSessionToRender(route)`: `false` para `"landing"`, `"privacidad"`, `"join"` y `"joinGroup"`; `true` para el resto.

## 2. In-Flight Prefetch Deduplication (`useTable.ts`, `useRound.ts`, `usePagos.ts`, `useGrupo.ts`, `session.ts`)

- **Invariants**:
  - `checkSession()`: si ya existe una verificación en curso iniciada al arranque, las llamadas concurrentes comparten la misma promesa; al finalizar (éxito o error) se libera el registro para permitir reintentos limpios.
  - `prefetchTable(billId)`: mantiene un mapa `inFlight: Map<string, Promise<string | null>>`. Si `useTable` monta mientras `prefetchTable(billId)` está en curso, reutiliza su resultado sin emitir 5 `GET` duplicados; si la precarga falla (por ejemplo 401 antes de resolver sesión nula), no contamina `cache`.
  - `prefetchRounds(billId)` y `prefetchPagos(billId)` y `prefetchGroup(groupId)`: mismo patrón de deduplicación por `id` en curso; un error durante precarga especulativa no escribe en caché.

## 3. Transfer Breakdown (`src/features/salida/domain/transferDetail.ts`)

- **Entity**: `TransferBreakdown`
  - `ownLine: string | null`: explicación del saldo neto del usuario actual (`uid`), calculada una sola vez para el conjunto de transferencias visibles de ese usuario (`null` si no hay transferencias).
  - `byTransfer: string[][]`: para cada transferencia `i`, lista de 1 o 2 frases:
    1. Explicación de la contraparte (`transfer.from` si `transfer.to === uid`; `transfer.to` si `transfer.from === uid`).
    2. Opcionalmente, aclaración de cobertura parcial si `transfer.amount < fromDebt && transfer.amount < toCredit`.
- **Invariants**:
  - Ninguna línea de `byTransfer[i]` repite `ownLine`.
  - Ninguna línea menciona a terceros ajenos a `transfer.from` y `transfer.to`.
  - No se modifica ningún cálculo de montos (`amounts`, `settleUp`, `receiptContributions`).

## 4. Demo Lobby Synchronization (`src/features/minijuegos/domain/demoGames.ts`)

- **Function**: `pendingDemoLobbyMembers(players, readyKey): DemoMemberKey[]`
  - Devuelve en orden determinista (`"cata"`, `"benja"`, `"sofi"`) todos los amigos simulados cuya presencia no existe o cuyo `readyFor !== readyKey`.
- **Invariants**:
  - Cuando `pendingDemoLobbyMembers` devuelve 1 o más claves, `useDemoGames` los registra en paralelo (`Promise.all`) sin retardo artificial inicial.
  - Si `readyKey` cambia mientras un lote está en curso, al terminar el lote se vuelve a evaluar inmediatamente el nuevo `readyKey`.

## 5. Error Translation (`src/shared/errors.ts`)

- **Type**: `Failure = { message: string; code?: string; status?: number }`
- **Invariants**:
  - `code === "22003"` → `MAX_AMOUNT_MESSAGE`.
  - `status === 401` o patrón `/not authenticated|JWT|sesión venció/i` → `"Tu sesión venció. Recarga la página e intenta de nuevo."`.
  - Patrón de red `/failed to fetch|networkerror|load failed/i` → `"No hay conexión. Revisa tu internet e intenta de nuevo."`.
  - Nunca expone textos internos de Postgres, stack traces ni códigos crudos al usuario.
