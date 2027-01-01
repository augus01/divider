# Demo aislada bajo /demo

Fecha: 2027-01-01
Estado: propuesto para aprobación

## Intención y porqué

La demo que se abre desde el landing o desde «Mis salidas» hoy comparte la misma sesión de invitado que la app normal. Al crear el perfil de prueba, el grupo «Crew» y sus cuatro salidas demo quedan colgados del mismo usuario, aparecen en «Mis salidas» y persisten aunque la prueba haya terminado. Para el jurado queremos una demo que se pueda recorrer completa, pero aislada de la app real y sin dejar rastro en la sesión normal.

## Objetivos

- Servir toda la demo bajo el prefijo de ruta `/demo`, conservando las rutas de siempre después: `/demo/salidas`, `/demo/b/:id/...`, `/demo/grupos/:id`, etc.
- Mantener exactamente el contenido y el comportamiento actual de la demo: perfil con grupo «Crew», dos salidas activas, dos cerradas, Cata, Benja y Sofi, juegos, propinas, transferencias y «Ya pagué».
- Usar una sesión de demo separada de la sesión normal, de modo que las salidas, grupos y movimientos de la demo nunca aparezcan en `/` ni en `/salidas`.
- Conservar la demo al recargar durante la sesión del navegador, y que desaparezca al cerrar el navegador o al volver a la app normal.
- Dejar igual las «boletas de prueba» que se cargan dentro de una salida real.

## No objetivos

- No cambiar el contenido, los textos ni los tiempos de la demo actual.
- No rehacer la demo como simulación en memoria ni duplicar la lógica de negocio en el cliente.
- No agregar una pantalla ni un botón de salida de la demo.
- No tocar el borrado de salidas demo a las 24 horas ni la política de privacidad.

## Anti-objetivos

- Que la demo cree datos bajo la sesión normal del visitante.
- Que la app normal muestre salidas, grupos o saldos demo.
- Que la sesión normal se pierda o se reemplace al entrar a la demo.
- Que recargar la demo deje al jurado en una pantalla vacía o con error.

## Restricciones

- Las rutas de la app viven en el hash; el pathname viaja aparte.
- El manifiesto de `adapter-nodejs` no aplica por sí solo `spa_fallback`; `npm run build:amplify` inserta un rewrite SPA antes del catch-all estático para que las rutas limpias profundas carguen la SPA.
- El código nuevo respeta `AGENTS.md`: dominio en `src/features/<dominio>/`, API en `api/`, textos en español de Chile, archivos de 300 líneas como máximo y sin dependencias nuevas.
- La demo se apoya en las operaciones del servidor para que Cata, Benja y Sofi actúen en vivo; no se reemplaza esa base.

## Enfoques considerados

1. **Ruta `/demo` con rutas hash de siempre y sesión demo aparte (elegido).** El pathname `/demo` marca el modo demo y se conservan todas las rutas del hash. El servidor distingue la sesión demo de la normal con una cookie propia que solo se usa cuando el cliente envía una cabecera de demo. Es el cambio más chico que aísla de verdad la sesión.
2. **Ruta `/demo` con la misma sesión y filtrado por `is_demo`.** Menos cambios en servidor, pero la demo seguiría colgada del usuario normal y cualquier salida nueva creada dentro de la demo podría filtrarse a «Mis salidas». No cumple el aislamiento pedido.
3. **Demo completamente en memoria en el navegador.** Cumple «no guardar nada», pero obliga a rehacer en cliente reclamos, juegos, pagos, cierres y resúmenes. Se descarta porque el contenido actual se debe conservar tal cual.

## Diseño

### Rutas y navegación

- El modo demo se activa cuando el pathname es `/demo` (o empieza con `/demo/`).
- Las rutas internas son limpias, sin `#`: `/demo/salidas`, `/demo/b/:id/resumen`, `/demo/grupos/:id`, `/demo/ronda`, etc. Las rutas normales equivalen al mismo pathname sin el prefijo `/demo`.
- Visitar `/demo` lleva a `/demo/salidas`. Los enlaces antiguos con `#/` se convierten a su ruta limpia al cargar.
- Al navegar sin recargar, los enlaces internos usan `appHref`, que conserva el prefijo `/demo` cuando corresponde. El QR y los enlaces para invitar también quedan bajo `/demo`.
- Cruce entre app normal y demo: siempre por navegación completa de documento (cambia el pathname), para que la sesión y el estado de arranque se resuelvan de nuevo.

### Entrada y contenido

- El botón «Demo» del landing (`/`) y el de «Mis salidas» normal (`/salidas`) llevan a `/demo/salidas`.
- En `/demo/salidas` el botón «Demo» no se muestra; tampoco en el resto de las rutas de demo.
- Si la sesión demo aún no tiene perfil, se mantiene el mismo paso actual de pedir el nombre (precargado con el nombre guardado) y luego se crea el perfil demo existente: grupo «Crew» y las cuatro salidas demo.
- Si el perfil demo ya existe en la sesión demo, se reutiliza y se muestra el mismo contenido de hoy.
- «Boleta de prueba» dentro de una salida real se mantiene sin cambios.

### Sesión demo aislada

- El cliente agrega la cabecera `X-Divider-Demo: 1` a todas las llamadas de API cuando está bajo `/demo`.
- Cuando esa cabecera viene presente, el servidor lee y escribe la cookie de sesión demo `divider_demo_session` (HttpOnly, SameSite=Lax, Path=/, sin Max-Age: dura la sesión del navegador) y nunca toca la cookie normal `amplifygen3.session_token`.
- Si no hay sesión demo válida, se crea un invitado nuevo con el mismo mecanismo actual; ese invitado es el dueño del perfil demo.
- Las llamadas normales no envían la cabecera y siguen usando solo la sesión normal. Las llamadas demo no pueden leer ni escribir datos de la sesión normal.
- La cookie demo es de sesión: recargar `/demo` conserva el mismo perfil; cerrar el navegador la elimina y la próxima visita crea un perfil nuevo. Los datos demo del invitado desechable se siguen purgando a las 24 horas.
- Las salidas nuevas creadas dentro de `/demo` —desde Mis salidas o desde un grupo— se crean con `is_demo = true`, así quedan marcadas como demo y se purgan con el mismo plazo de 24 horas.

### Dentro de /demo

- Todas las pantallas y flujos existentes funcionan sobre la sesión demo: «Mis salidas», salida, boletas, resumen, transferencias, juegos, QR, grupos, privacidad y cambio de idioma.
- Las etiquetas «Demo», la numeración «Demo · Paso 1 de 2» y el resto de los textos quedan iguales.
- No se agrega salida explícita de la demo: volver a la app normal es navegar a `/` o cerrar el navegador. La sesión demo no contamina la normal en ningún caso.

### Errores y bordes

- Si la sesión demo expiró o falta, `/demo/...` pide el nombre y vuelve a crear el perfil demo, sin afectar la sesión normal.
- Los errores de red mantienen el comportamiento actual con «Reintentar».
- El idioma elegido sigue guardado como hoy; no forma parte de la sesión demo.

## Piezas afectadas

- `src/app/routes.ts` y `src/app/App.tsx`: parsear pathname, detectar `/demo`, resolver `/demo` a `/demo/salidas` y usar la sesión demo en el arranque.
- `src/infrastructure/http.ts`: cabecera de demo en la sesión demo.
- `src/features/inicio/screens/Home.tsx`, `src/features/salidas/screens/Salidas.tsx` y `src/features/salidas/hooks/useNewBill.ts`: entrada a `/demo`, ocultar el botón dentro de demo y crear perfil demo en la sesión demo.
- `server/auth/session.ts` y pruebas de servidor: cookie demo separada y reutilización de invitado demo.
- Pruebas: unitarias de rutas/sesión y e2e de demo, inglés y aislamiento (normal no ve demo; `/demo` sí).

## Verificación

- `npm run check` en verde.
- E2E de demo actualizado a `/demo/salidas`, con el mismo recorrido de contenido.
- E2E nuevo de aislamiento: usar la demo, luego ir a `/salidas` normal y comprobar que no aparecen «Crew» ni las salidas demo; crear una salida real antes de la demo y comprobar que sigue sola después.
- Comprobar que en `/demo/salidas` no aparece el botón «Demo», y que en `/` y `/salidas` sí aparece.
- Comprobar que recargar `/demo/salidas` mantiene la demo y que una ventana de navegador nueva crea un perfil demo nuevo.
