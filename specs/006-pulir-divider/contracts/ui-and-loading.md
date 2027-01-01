# UI & Loading Contracts: Pulir Divider

**Feature**: `006-pulir-divider` | **Date**: 2026-12-31

## 1. Boot Parallelism & Skeleton Contract

Al cargar la aplicación con una ruta directa en `location.hash`:

1. **Paralelismo inmediato**: antes del primer `useEffect` de `App`, el módulo de arranque dispara simultáneamente:
   - `checkSession()` (cuando la ruta no es `landing` ni `privacidad`; en `landing` se mantiene consulta pasiva sin crear sesión invitada).
   - La descarga del chunk exacto de la ruta actual (y solo esa ruta al inicio, para no descargar `Ranking` en `/#/como-funciona`).
   - La precarga de datos de esa ruta (`prefetchTable` + `prefetchRounds` + `prefetchPagos` para `/b/:billId/*`; `prefetchGroup` para `/grupos/:groupId`).
2. **Ingreso QR/código sin bloqueo de sesión**:
   - `#/m/:code`, `#/unirse` y `#/g/:code` renderizan `Join` / `JoinGroup` apenas esté disponible el chunk, sin esperar `uid !== undefined`.
3. **Esqueletos en lugar del logo girando**:
   - Componente `ScreenSkeleton({ variant, label })` en `src/components/ScreenSkeleton.tsx`.
   - Expone `role="status"` con `<span className="sr-only">{label}</span>` y bloques visuales `aria-hidden="true"` con clase `.screen-skeleton`.
   - Ninguna pantalla de flujo principal renderiza `.logo-loader` durante la carga en frío.
   - Respeta `@media (prefers-reduced-motion: reduce)` desactivando la animación shimmer.
4. **Presupuesto E2E de carga en frío (`e2e/cold-load.spec.ts`)**:
   - Mide el tiempo desde `navigationStart` hasta que el contenido real de la salida está visible en una pestaña nueva sin caché en memoria.
   - Verifica que `GET /api/session` y los `GET /api/data/*` parten en paralelo (antes de esperar el fin de `/api/session` si se simula latencia controlada en `/api/session` y en los chunks).
   - Falla si el tiempo supera el presupuesto (`< 1500 ms` en local) o si aparece `.logo-loader`.

## 2. Demo Lobby Contract

- Al abrir `#/b/:billId/ronda` en una salida demo como anfitrión:
  - `useDemoGames` llama `demoLobbyReady` para todos los miembros faltantes en paralelo sin espera inicial.
  - En una prueba E2E sobre demo, «Todos listos» aparece en `< 2500 ms` desde que abre la pestaña Juegos (tanto en la primera ronda como tras «Otra ronda»).

## 3. Resumen & Transferencias Contract

- `Resumen.tsx`:
  - Renderiza una única lista de integrantes (`aria-label="Cada uno debe"` / `"Cada uno paga"`).
  - No renderiza la tira `.members-strip` («En esta salida (N)»).
- `Settlement.tsx`:
  - Cuando el usuario tiene 1 o más transferencias propias visibles, muestra `ownLine` una sola vez encima de la lista de transferencias (`.transfer-own-summary`).
  - Cada `.transfer` despliega exclusivamente el detalle de la contraparte (y cobertura parcial si corresponde), sin repetir la línea propia.

## 4. Desktop Landing Contract

- En `Home.tsx` con viewport `>= 900 px` (verificado en 900 px, 1024 px y 1280 px):
  - «Nueva salida», «Probar sin boleta» y «Ver mis salidas» están en la misma fila horizontal (mismo `y`) y cada botón tiene altura de una sola línea (sin salto de línea en su texto).
  - En la barra superior `.nav-desktop`, «Mis salidas» y «Tengo un código» tienen altura de una sola línea y sin salto de texto.
  - `document.documentElement.scrollWidth <= viewport.width` tanto en móvil (320 px, 390 px) como en escritorio (900 px, 1024 px, 1280 px).

## 5. Error States & Double-Tap Contract

- **Sin conexión**: toda pantalla que carga datos muestra `role="alert"` en español de Chile y un botón `Reintentar` funcional; si `Salida` ya tiene datos cargados y falla un refresco periódico, conserva la salida visible y muestra un aviso con `Reintentar`.
- **Bedrock falla**: `Upload` muestra `role="alert"` (en móvil y escritorio), limpia el valor del `<input type="file">` para permitir reintentar incluso con el mismo archivo y mantiene accesible «Anotar a mano».
- **Sesión vencida (401)**: `failureMessage` traduce cualquier error con `status: 401` o mensaje de sesión vencida a `"Tu sesión venció. Recarga la página e intenta de nuevo."`.
- **Doble toque**: hacer doble clic rápido en crear salida, entrar con código, crear grupo, entrar al grupo, crear salida del grupo, guardar boleta, dividir partes iguales, iniciar juego, elegir Cara/Sello, cerrar salida, guardar datos bancarios, marcar «Ya pagué» o borrar salida produce exactamente 1 solicitud de escritura al servidor.
