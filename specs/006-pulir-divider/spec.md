# Feature Specification: Pulir Divider

**Feature Branch**: `006-pulir-divider`

**Created**: 2026-12-31

**Status**: Draft

**Input**: User description: "Pulir Divider completo antes del 5 de enero, en un solo feature. Nada nuevo: que lo que ya existe se sienta rápido, claro y sin fallas. (1) Primera carga en paralelo con precarga de pantalla según la ruta y esqueleto en vez del logo girando, más prueba E2E de presupuesto de tiempo en carga en frío. (2) Demo: Cata, Benja y Sofi entran y dan Listo apenas se abre el lobby de Juegos. (3) Resumen: sin repetir la misma explicación de saldo en cada transferencia y una sola lista de integrantes. (4) Landing en computador: botones Nueva salida, Probar sin boleta y Mis salidas en una sola línea. (5) Revisión de punta a punta como anfitrión e invitado en teléfono y computador, más estados de error (sin conexión, fallo de lectura de boleta, doble toque y sesión vencida) con pruebas E2E por cada falla corregida."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Primera carga rápida y sin pantalla de logo girando (Priority: P1)

Quien abre por primera vez un enlace directo de Divider (por ejemplo al escanear el QR de una salida, abrir el enlace de una salida activa, entrar a un grupo o abrir Mis salidas) ve de inmediato un esqueleto fiel a la pantalla destino mientras la verificación de sesión, la carga de la pantalla correspondiente a esa ruta y los datos iniciales avanzan en paralelo, sin esperar secuencialmente ni ver el mensaje «Cargando pantalla…» con el logo girando.

**Why this priority**: Es la primera impresión real de cada invitado al escanear el QR o volver a su salida en un teléfono con red móvil; eliminar la cascada secuencial reduce de forma directa la espera percibida y real.

**Independent Test**: Abrir un enlace directo a una salida o invitación en una carga en frío (pestaña nueva sin caché en memoria) y medir el tiempo hasta ver la salida lista, verificando que sesión, pantalla y datos parten en paralelo, que no aparece el logo girando y que una regresión de tiempo hace fallar la prueba automática.

**Acceptance Scenarios**:

1. **Given** un integrante con sesión activa abre en una pestaña nueva el enlace directo de una salida, **When** la página carga en frío, **Then** la verificación de sesión, la descarga de la pantalla correspondiente y la lectura inicial de datos se inician en paralelo; mientras tanto se muestra el esqueleto de la pantalla en vez del logo girando, y la salida queda visible dentro del presupuesto de tiempo definido.
2. **Given** un invitado escanea un QR o abre el enlace de invitación a una salida o a un grupo por primera vez, **When** la página carga en frío, **Then** la pantalla de ingreso se precarga según la ruta del enlace, no se bloquea esperando la sesión para mostrarse y no muestra el logo girando.
3. **Given** un usuario abre Mis salidas o un grupo en carga en frío, **When** los datos aún están en camino, **Then** ve un esqueleto acorde a la pantalla en vez del logo girando y, al llegar los datos, el contenido aparece sin saltos bruscos.
4. **Given** una persona entra sin sesión activa a una salida o grupo que requiere pertenencia, **When** la verificación de sesión termina, **Then** ve el mensaje claro de sesión faltante con su botón para volver a unirse o ir a Mis salidas, sin errores falsos de carga.

---

### User Story 2 - Lobby de Juegos en la demo inmediato (Priority: P1)

En una salida de demostración, cuando el anfitrión abre el lobby de Juegos, Cata, Benja y Sofi aparecen en la sala y marcan «Listo» de inmediato, sin quedarse cerca de 10 segundos marcados como «Fuera».

**Why this priority**: La demo es el primer recorrido para probar Divider sin boleta; una espera de 10 segundos viendo a los amigos simulados como «Fuera» hace que el lobby se sienta roto o lento.

**Independent Test**: Iniciar una salida demo, abrir la pestaña Juegos y comprobar que Cata, Benja y Sofi figuran presentes y listos (estado «Todos listos») apenas abre el lobby, tanto en la primera ronda como al volver para otra ronda.

**Acceptance Scenarios**:

1. **Given** el anfitrión de una salida demo abre la pestaña Juegos por primera vez, **When** se carga el lobby, **Then** Cata, Benja y Sofi entran y quedan marcados como «Listo» apenas se abre el lobby (sin mostrar «Fuera» por varios segundos) y el botón para iniciar el juego queda habilitado de inmediato.
2. **Given** el anfitrión terminó una ronda en la demo y toca «Otra ronda», **When** vuelve al lobby, **Then** Cata, Benja y Sofi vuelven a marcar «Listo» para la nueva ronda de inmediato.
3. **Given** el anfitrión permanece en el lobby demo cambiando juego, dificultad o recargo, **When** pasan varios segundos antes de iniciar, **Then** los tres amigos simulados mantienen su estado «Listo» sin volver a «Fuera».

---

### User Story 3 - Resumen claro sin información duplicada (Priority: P1)

Al abrir el Resumen de una salida, cada persona aparece una sola vez en una única lista de integrantes con su monto, y el detalle de las transferencias muestra la explicación de saldo una sola vez por persona en vez de repetir la misma línea «Pagaste $X − tu parte… = te deben…» en cada transferencia.

**Why this priority**: El Resumen es la pantalla decisiva al cerrar la salida y pagar; repetir a las personas en dos bloques y repetir la misma fórmula en cada transferencia satura la vista y confunde.

**Independent Test**: Abrir el Resumen de una salida con al menos 3 personas donde uno pagó y el resto le debe (o donde uno debe a varios) y verificar que existe una sola lista de integrantes y que cada explicación de saldo propio aparece una única vez.

**Acceptance Scenarios**:

1. **Given** una salida con varias personas abiertas o cerradas, **When** cualquier integrante abre Resumen, **Then** los integrantes aparecen en una sola lista (sin tira duplicada de fichas encima de la lista).
2. **Given** una persona pagó boletas y varias personas le deben dinero, **When** mira la sección Transferencias en Resumen, **Then** su propia explicación de saldo («Pagaste… − tu parte… = te deben…») aparece una sola vez y cada transferencia muestra solo la parte correspondiente a la otra persona (y, si aplica, la aclaración de cobertura parcial).
3. **Given** una persona debe dinero a más de un pagador, **When** mira la sección Transferencias en Resumen, **Then** su propia explicación de saldo («Tu parte… − pagaste… = te faltan…») aparece una sola vez y cada transferencia detalla la situación del destinatario correspondiente.
4. **Given** una salida con una sola transferencia visible para el usuario, **When** mira la sección Transferencias, **Then** sigue viendo con claridad tanto su saldo como el de la otra persona, sin duplicar líneas.

---

### User Story 4 - Landing en computador con botones en una sola línea (Priority: P2)

Quien abre la página de inicio de Divider en un computador ve los botones «Nueva salida», «Probar sin boleta» y «Mis salidas» (y sus accesos en barra superior y cabecera) sin que sus textos se partan en dos líneas.

**Why this priority**: Es la portada visible en escritorio; botones con etiquetas partidas en dos líneas dañan la legibilidad y la percepción de calidad del producto.

**Independent Test**: Abrir la landing en anchos de computador habituales (por ejemplo 900 px, 1024 px, 1280 px y 1440 px) y verificar geométricamente que los textos de «Nueva salida», «Probar sin boleta» y «Mis salidas» ocupan una sola línea y no se desbordan.

**Acceptance Scenarios**:

1. **Given** un usuario abre la landing en un computador (desde 900 px de ancho en adelante), **When** observa la cabecera y la zona principal, **Then** «Nueva salida», «Probar sin boleta» y «Mis salidas» (tanto en la navegación superior como en las acciones del encabezado) mantienen su etiqueta en una sola línea sin partirse.
2. **Given** un usuario abre la landing en teléfono (320 px a 430 px), **When** observa las acciones principales, **Then** las acciones siguen legibles, sin desborde horizontal y con todos los accesos intactos.

---

### User Story 5 - Revisión integral de flujos y estados de error en teléfono y computador (Priority: P1)

Todos los flujos existentes de Divider funcionan sin fallas visuales ni de comportamiento como anfitrión y como invitado, tanto en teléfono como en computador, y los estados de error habituales (sin conexión, fallo de lectura automática de boleta, doble toque en botones y sesión vencida) responden de forma clara, segura y recuperable.

**Why this priority**: Antes del lanzamiento del 5 de enero, cualquier falla en formularios, errores sin reintento, dobles envíos o sesiones vencidas puede arruinar una salida real con amigos.

**Independent Test**: Recorrer de punta a punta todos los flujos solicitados (crear con foto y a mano, demo, unirse con QR y código, ítems y unidades, propina y descuento, juegos Normal y Difícil con práctica, recargo porcentual y monto fijo, Ruleta y Cara o sello, grupos, cierre, resumen WhatsApp, datos de transferencia y «Ya pagué») y los cuatro estados de error, verificando cada corrección con una prueba automática dedicada.

**Acceptance Scenarios**:

1. **Given** un usuario sin conexión o con caída temporal de red en cualquier pantalla que carga datos (salidas, salida, revisión de boleta, juegos, ranking, grupo, resumen para WhatsApp), **When** falla la carga o una acción, **Then** ve un mensaje claro en español de Chile (sin texto técnico) y un botón «Reintentar» operativo.
2. **Given** el servicio de lectura automática de boletas falla al subir una foto, **When** el anfitrión recibe el aviso, **Then** ve el error con rol accesible de alerta, puede reintentar eligiendo incluso la misma imagen de nuevo o pasar a anotar a mano sin quedar bloqueado.
3. **Given** un usuario hace doble toque rápido en botones de creación o acción crítica (crear salida, entrar con código, crear grupo, entrar al grupo, crear salida del grupo, guardar boleta, iniciar juego, lanzar moneda, cerrar salida, guardar datos de transferencia, marcar «Ya pagué», borrar salida), **When** ambos toques ocurren casi simultáneamente, **Then** la acción se ejecuta una sola vez sin duplicar registros ni errores espurios.
4. **Given** la sesión del usuario venció mientras usa la app, **When** realiza una consulta o acción que responde sesión vencida, **Then** ve el mensaje claro «Tu sesión venció. Recarga la página e intenta de nuevo.» en vez de un error genérico.
5. **Given** un usuario abre formularios de grupos o el diálogo de compartir resumen en teléfono o computador, **When** interactúa con los campos y controles, **Then** los campos no muestran bordes duplicados ni tipografía reducida que dispare zoom en teléfonos, la casilla de incluir datos bancarios está alineada y copiar el resumen informa el resultado incluso si el portapapeles restringe el acceso.
6. **Given** el anfitrión y uno o más invitados recorren en teléfono y computador todos los flujos existentes (foto, manual, demo, QR, código, ítems, unidades, propina, descuento, juegos Normal y Difícil con práctica, recargo % y monto fijo, Ruleta, Cara o sello, grupos, cierre, resumen WhatsApp, datos de transferencia y «Ya pagué»), **When** completan cada flujo, **Then** no hay desborde horizontal, controles tapados, enlaces rotos ni cambios en los montos calculados, plazos de borrado o reglas de aislamiento por grupo/salida.

### Edge Cases

- ¿Qué ocurre si al abrir en frío el enlace de una salida la verificación de sesión devuelve que no hay sesión, mientras la precarga de datos ya partió en paralelo? Las lecturas precargadas fallidas no deben mostrarse como error de red ni dejar datos sucios; al resolverse la sesión nula se muestra la vista de sesión faltante.
- ¿Qué ocurre si la conexión falla justo durante una actualización en segundo plano cuando la salida ya estaba cargada en pantalla? El usuario no pierde de golpe la pantalla en uso si ya tiene los datos, o puede reintentar limpiamente según el estado de carga inicial vs actualización.
- ¿Qué ocurre si el usuario elige la misma foto de boleta tras un fallo del lector automático? El selector de archivo debe aceptar volver a disparar la lectura con el mismo archivo.
- ¿Qué ocurre si una salida demo abre Juegos antes de que los tres amigos simulados terminen de sumarse a la tabla de integrantes? El lobby debe sumarlos y dejarlos listos en paralelo sin depender de varios ciclos de espera.
- ¿Qué ocurre si en Resumen hay múltiples transferencias hacia distintos destinatarios o desde distintos deudores, incluyendo transferencias parciales? Cada explicación personal se muestra una sola vez por persona, manteniendo intactas las aclaraciones de cobertura parcial.
- ¿Qué ocurre si un usuario navega a «Ir a mis salidas» desde una pantalla de error de carga? Debe llegar directamente a Mis salidas y no a la portada.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Al abrir cualquier enlace directo de la aplicación en carga en frío, el sistema MUST iniciar en paralelo la verificación de sesión, la carga de la pantalla correspondiente a la ruta del enlace y la solicitud de datos iniciales de esa ruta (cuando aplique), sin esperar una etapa tras otra.
- **FR-002**: El sistema MUST mostrar un esqueleto visual acorde a la pantalla destino en lugar del logo girando durante la carga inicial y durante la carga de pantallas de salida, salidas, boleta, juegos y grupo, manteniendo la etiqueta de estado accesible para lectores de pantalla.
- **FR-003**: Las pantallas de ingreso por enlace o código (salida y grupo) MUST renderizarse apenas cargue su pantalla sin esperar la verificación de sesión previa.
- **FR-004**: El sistema MUST deduplicar las solicitudes de precarga en curso para evitar peticiones duplicadas cuando la pantalla termina de montarse mientras los datos precargados aún están llegando.
- **FR-005**: Debe existir una prueba automática de punta a punta que mida el tiempo de carga en frío hasta ver la salida lista y falle si supera el umbral acordado o si vuelve el logo girando en la carga inicial.
- **FR-006**: En una salida demo, al abrir el lobby de Juegos, Cata, Benja y Sofi MUST incorporarse y marcar «Listo» en paralelo de inmediato (sin esperas artificiales secuenciales por integrante) y actualizar la vista del lobby en un solo ciclo.
- **FR-007**: En la pantalla Resumen, el sistema MUST mostrar a los integrantes en una sola lista (eliminando la tira duplicada de fichas) conservando la identificación clara de «Tú», los montos y el detalle desplegable por persona.
- **FR-008**: En la sección Transferencias, el sistema MUST mostrar la explicación de saldo propio una sola vez cuando varias transferencias comparten el mismo lado repetido, evitando repetir la misma frase «Pagaste… − tu parte… = te deben…» (o equivalente) en cada tarjeta de transferencia.
- **FR-009**: En la página de inicio en computador (ancho desde 900 px), los botones «Nueva salida», «Probar sin boleta» y los accesos «Mis salidas» / «Ver mis salidas» MUST mantenerse en una sola línea sin partir su texto ni provocar desborde horizontal.
- **FR-010**: Todas las pantallas que cargan datos (incluyendo revisión de boleta, ranking, juego activo, sala de espera, grupo y Mis salidas) MUST mostrar un estado de error claro en español de Chile con botón «Reintentar» cuando falla la carga inicial, sin anidar contenedores principales ni enlazar «Ir a mis salidas» a una ruta incorrecta.
- **FR-011**: Los formularios de grupos y el diálogo de compartir resumen MUST usar estilos consistentes sin colisión de reglas visuales, manteniendo tamaño legible en campos móviles (al menos 16 px para evitar zoom automático), alineación de casillas y realimentación visible al copiar el resumen.
- **FR-012**: Cuando ocurre un fallo en la lectura automática de boleta, la pantalla de subida MUST informar el error de forma accesible, permitir reintentar seleccionando incluso el mismo archivo y ofrecer el paso inmediato a anotar a mano.
- **FR-013**: Cuando una sesión expira (respuesta no autorizada o sesión vencida), el sistema MUST traducir el error al mensaje claro «Tu sesión venció. Recarga la página e intenta de nuevo.» en todos los flujos de datos, boletas y resumen.
- **FR-014**: Todos los botones y envíos de acciones críticas MUST protegerse contra doble toque sincrónico (no solo mediante estado diferido de interfaz) para impedir solicitudes duplicadas.
- **FR-015**: Ningún cambio de este feature MUST alterar los montos calculados (consumo, descuentos, propina, redondeo justo, recargos de juegos ni transferencias), los plazos de retención/borrado ni las reglas de aislamiento de acceso (RLS), salvo corrección explícita de una falla.
- **FR-016**: Cada falla detectada y corregida durante la revisión de punta a punta MUST quedar cubierta por una prueba automática E2E verificable.

### Key Entities *(include if feature involves data)*

No se crean entidades nuevas ni cambios de esquema de base de datos; se trabaja exclusivamente sobre las entidades existentes:

- **Salida (Bill)**: Cuenta compartida con código, estado (`draft`, `review`, `open`, `closed`), marca de demostración y vínculos a integrantes, boletas, rondas y pagos.
- **Integrante (Member)**: Persona que participa en una salida o grupo, con nombre y monto adeudado al cierre.
- **Transferencia (Transfer)**: Pago sugerido de un integrante a otro con explicación de consumo, boletas pagadas y estado de pago marcado.
- **Presencia en lobby (Lobby Presence)**: Estado de conexión y confirmación «Listo» de cada integrante en la sala de juegos, incluyendo a los tres amigos simulados en salidas demo.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Al abrir el enlace directo de una salida en carga en frío bajo condiciones locales controladas, la salida queda visible en menos de 1.500 ms (medido automáticamente en prueba E2E), con sesión, pantalla y datos solicitados en paralelo y 0 apariciones del logo girando.
- **SC-002**: En una salida demo, al abrir el lobby de Juegos, Cata, Benja y Sofi alcanzan el estado «Todos listos» en menos de 2.500 ms (frente a los ~10.000 ms previos), verificado automáticamente en prueba E2E.
- **SC-003**: En la pantalla Resumen de una salida con 3 o más personas y múltiples transferencias, cada integrante aparece una sola vez en la lista y la frase de balance propio aparece exactamente 1 vez (en lugar de repetirse N veces).
- **SC-004**: En la landing en computador (900 px, 1024 px y 1280 px), los textos de «Nueva salida», «Probar sin boleta» y «Mis salidas» tienen altura de una sola línea y 0 px de desborde horizontal.
- **SC-005**: El 100% de los flujos existentes recorridos (anfitrión e invitado, móvil y escritorio) y los 4 estados de error (sin conexión, fallo de lector automático, doble toque, sesión vencida) pasan todas las verificaciones de calidad y la suite completa de pruebas unitarias y E2E en verde.

## Assumptions

- No se introducen funcionalidades nuevas; todo el alcance corresponde a velocidad percibida/real, claridad visual y corrección de fallas sobre lo existente.
- Se respetan íntegramente las reglas de `AGENTS.md`: textos en español de Chile con tuteo y mayúscula solo inicial, sin emojis ni exclamaciones, estructura por dominio, máximo 300 líneas por archivo y versiones exactas de dependencias.
- No se modifica `.agents/skills/aws-amplify/` ni se realizan operaciones contra la cuenta de AWS; todas las pruebas E2E se ejecutan contra el stack local.
- Las ramas locales de Spec Kit no se suben al remoto; al finalizar, todo queda integrado en `dev` con un único PR sin fusionar.
