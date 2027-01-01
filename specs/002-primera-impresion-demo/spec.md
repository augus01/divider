# Feature Specification: Mejoras de primera impresión y demo de Divider

**Feature Branch**: `002-primera-impresion-demo`

**Created**: 2026-12-30

**Status**: Draft

**Input**: User description: "Mejoras de primera impresión y demo de Divider, en un solo feature: 1. Landing primero: en /, quien no tiene salidas ve la landing al instante, sin spinner. Quien tiene salidas llega a 'Mis salidas' con un toque como máximo. #/como-funciona sigue funcionando. 2. Demo con amigos simulados: 'Probar sin boleta' suma a Cata, Benja y Sofi, que entran y toman ítems en vivo, y uno marca 'Ya pagué' al cerrar. La salida queda marcada como 'Demo' y se borra a las 24 horas (plazo en retention.ts y en la purga). Los simulados nunca aparecen en salidas reales y la boleta siempre cuadra. 3. Capturas de la landing: las pantallas 03 y 04 salen en blanco. Arreglarlas y agregar un e2e que falle si alguna imagen no carga. 4. Ítems con cantidad: en 'Cappuccino ×2', cada persona puede tomar 1 de 2 unidades, no solo el ítem entero. 5. Pestañas instantáneas: precargar Boletas, Resumen y Juegos para que no aparezca 'Cargando pantalla…' al cambiar de pestaña. 6. Pasos de la demo: que no arranque en 'Paso 2 de 3'."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Primera visita instantánea y acceso en un toque a «Mis salidas» (Priority: P1)

Quien entra por primera vez a la dirección principal de Divider ve la presentación del producto de inmediato, sin pantallas de carga intermedias ni creación de sesión pasiva. Quien ya tiene salidas creadas o compartidas puede llegar a «Mis salidas» en un solo toque (o directamente), y quienes abren enlaces antiguos a «Cómo funciona» siguen viendo la misma presentación.

**Why this priority**: Es el primer contacto con Divider. Mostrar una pantalla de carga o una lista vacía a un visitante nuevo frena el entendimiento del producto y la conversión hacia la prueba.

**Independent Test**: Se puede probar abriendo la raíz en un navegador limpio (sin cookies) y verificando que la presentación aparece sin indicador de carga y sin crear sesión, y luego abriendo la raíz con salidas existentes y llegando a «Mis salidas» con un solo clic o toque, además de abrir `#/como-funciona`.

**Acceptance Scenarios**:

1. **Given** una persona sin sesión ni salidas, **When** abre `/`, **Then** ve la presentación de Divider al instante, sin indicador de carga y sin crear una sesión pasiva.
2. **Given** una persona que ya tiene al menos una salida, **When** abre `/`, **Then** llega a «Mis salidas» en un toque como máximo desde un control visible en pantalla sin necesidad de desplazarse.
3. **Given** cualquier persona con un enlace guardado, **When** abre `#/como-funciona` o `#/salidas`, **Then** `#/como-funciona` muestra la presentación y `#/salidas` abre «Mis salidas».
4. **Given** una persona dentro de una salida, **When** toca «Mis salidas» en la barra superior, **Then** vuelve directamente a «Mis salidas».

---

### User Story 2 - Demo viva con amigos simulados, etiqueta «Demo» y borrado en 24 horas (Priority: P1)

Quien toca «Probar sin boleta» desde la presentación o desde «Mis salidas» entra a una salida de prueba realista marcada como «Demo» con una boleta cuadrada y tres amigos simulados (Cata, Benja y Sofi) que se suman en vivo, eligen ítems en vivo y, al cerrar la salida, uno de ellos marca «Ya pagué» para mostrar el flujo completo de transferencias. Las salidas demo se purgan automáticamente a las 24 horas y los amigos simulados jamás aparecen en salidas reales.

**Why this priority**: Probar Divider en solitario hoy no permite experimentar el valor colaborativo de la salida en vivo ni el seguimiento de pagos tras el cierre.

**Independent Test**: Se puede probar tocando «Probar sin boleta», avanzando a la salida, observando entrar y elegir ítems a Cata, Benja y Sofi en vivo, completando los ítems faltantes, cerrando la salida y comprobando que uno marca «Ya pagué», que la salida se muestra marcada como «Demo», que una salida real nunca admite simulados y que el plazo de borrado de 24 horas está alineado entre la aplicación y la purga automática.

**Acceptance Scenarios**:

1. **Given** una persona en la presentación o en «Mis salidas», **When** toca «Probar sin boleta» y confirma la salida demo, **Then** la salida queda marcada como «Demo», su boleta cuadra al peso y Cata, Benja y Sofi entran en vivo.
2. **Given** una salida demo abierta en modo por ítem, **When** la persona abre la salida, **Then** Cata, Benja y Sofi toman ítems en vivo dejando unidades o ítems disponibles para que la persona elija los suyos, y la suma de montos siempre cuadra con el total de la boleta.
3. **Given** una salida demo en la que todos los ítems quedan asignados, **When** el anfitrión cierra la salida, **Then** uno de los amigos simulados con deuda marca «Ya pagué» en vivo y la pantalla de transferencias refleja el cambio de «Pendiente» a «Pagado».
4. **Given** una salida real creada con «Nueva salida», **When** se intenta invocar una acción de simulación sobre ella, **Then** el sistema la rechaza y nunca agrega personas simuladas a salidas reales.
5. **Given** una salida demo que cumple 24 horas de antigüedad, **When** corre la purga de retención, **Then** la salida demo y sus datos asociados se eliminan automáticamente, usando el mismo plazo de 24 horas declarado en las constantes de retención de la aplicación.

---

### User Story 3 - Pasos coherentes al iniciar la demo (Priority: P2)

Quien inicia una salida mediante «Probar sin boleta» no ve un indicador que arranque en «Paso 2 de 3», ya que la demo omite la etapa de subir foto. Los pasos de la demo se numeran desde el paso 1 de 2, mientras las salidas normales conservan sus 3 pasos.

**Why this priority**: Empezar una demo diciendo «Paso 2 de 3» confunde al usuario y da sensación de error en el flujo de entrada.

**Independent Test**: Se puede probar iniciando «Probar sin boleta» y verificando que la primera pantalla de configuración muestra «Paso 1 de 2» (con marca «Demo») y la pantalla del QR muestra «Paso 2 de 2», mientras «Nueva salida» sigue mostrando «Paso 1 de 3», «Paso 2 de 3» y «Paso 3 de 3».

**Acceptance Scenarios**:

1. **Given** una salida iniciada desde «Probar sin boleta», **When** llega a elegir cómo dividir o revisar los ítems, **Then** el encabezado indica «Paso 1 de 2» (junto a la marca «Demo») y nunca «Paso 2 de 3».
2. **Given** una salida demo que pasa a la pantalla del QR de invitación, **When** la persona ve el encabezado de paso, **Then** indica «Paso 2 de 2» y nunca «Paso 3 de 3».
3. **Given** una salida real iniciada con «Nueva salida», **When** recorre foto, revisión y QR, **Then** mantiene la numeración «Paso 1 de 3», «Paso 2 de 3» y «Paso 3 de 3».

---

### User Story 4 - Elegir unidades individuales en ítems con cantidad mayor a 1 (Priority: P2)

Cuando una boleta tiene un ítem con cantidad mayor a 1 (como «Cappuccino ×2»), cada integrante puede tomar 1 unidad de las disponibles (o ajustar cuántas unidades tomó) en lugar de reclamar o dividir únicamente el ítem entero.

**Why this priority**: En casi todas las boletas de café, bar o restaurante hay ítems repetidos («Cappuccino ×2», «Bebida ×2», «Completo ×3»); reclamar por unidad es la acción natural y evita cuentas erróneas cuando alguien tomó solo uno.

**Independent Test**: Se puede probar en una boleta con «Cappuccino ×2» ($5.000 total): una persona toma 1 de 2 unidades (queda debiendo $2.500 y falta asignar 1 unidad, bloqueando el cierre), una segunda persona toma la unidad restante (ambas quedan en $2.500, 0 sin asignar, y la salida se puede cerrar).

**Acceptance Scenarios**:

1. **Given** un ítem «Cappuccino ×2» con total $5.000 sin asignaciones, **When** una persona toma 1 unidad, **Then** su monto refleja $2.500 (1 de 2 unidades), el ítem sigue mostrando que falta asignar 1 unidad y la salida aún no está lista para cerrar.
2. **Given** «Cappuccino ×2» con 1 unidad ya tomada por otra persona, **When** un segundo integrante toma 1 unidad, **Then** cada uno queda con 1 unidad ($2.500 cada uno), el ítem queda completamente asignado y el total cuadra al peso.
3. **Given** «Cappuccino ×2» con 1 unidad tomada por mí y 1 unidad libre, **When** aumento a 2 unidades o disminuyo a 0, **Then** mi monto y las unidades disponibles se actualizan en consecuencia y el cierre solo se habilita cuando no quedan unidades sin asignar.
4. **Given** un ítem con cantidad 2 y 1 unidad tomada por otra persona, **When** intento aumentar mi cantidad a 2 unidades, **Then** el sistema impide superar las unidades disponibles para toma individual.
5. **Given** un ítem con cantidad mayor a 1, **When** el anfitrión usa «Dividir» para repartirlo en partes iguales entre varias personas, **Then** el ítem completo queda asignado y repartido en partes iguales sin unidades pendientes.

---

### User Story 5 - Cambio instantáneo entre pestañas Boletas, Resumen y Juegos (Priority: P2)

Al moverse entre las pestañas principales de una salida (Boletas, Resumen y Juegos), la transición es inmediata y nunca aparece la pantalla intermedia «Cargando pantalla…».

**Why this priority**: Un parpadeo de carga completa al cambiar de pestaña dentro de la misma salida degrada la fluidez percibida de la aplicación.

**Independent Test**: Se puede probar entrando a una salida y navegando repetidamente entre Boletas, Resumen y Juegos (incluso con red lenta) verificando que nunca aparece «Cargando pantalla…» ni un cargador de pantalla completa durante el cambio de pestaña.

**Acceptance Scenarios**:

1. **Given** una persona dentro de una salida, **When** cambia entre las pestañas Boletas, Resumen y Juegos en cualquier orden, **Then** cada pestaña se muestra al instante sin mostrar «Cargando pantalla…».
2. **Given** una persona que entra por primera vez a la presentación pública, **When** no ha abierto la sección de ranking de minijuegos, **Then** las pantallas secundarias fuera de la salida siguen sin descargarse innecesariamente en la carga inicial.

---

### User Story 6 - Capturas visibles en la sección «Así se ve» de la presentación (Priority: P3)

Las cuatro capturas de teléfono mostradas en la presentación (01, 02, 03 y 04) cargan y se ven correctamente en móvil y escritorio, sin cuadros en blanco en las pantallas 03 y 04, respaldado por una prueba de extremo a extremo que falla si cualquier imagen de la presentación no carga.

**Why this priority**: Dos marcos de teléfono en blanco en la página de presentación dañan la primera impresión y la confianza en el producto.

**Independent Test**: Se puede probar abriendo la presentación en móvil y escritorio y ejecutando una prueba automatizada de extremo a extremo que verifique que todas las imágenes presentes en la presentación responden con éxito, terminan de cargar y tienen dimensiones reales positivas.

**Acceptance Scenarios**:

1. **Given** cualquier persona que abre `/` o `#/como-funciona`, **When** llega a la sección «Así se ve» (en móvil o escritorio), **Then** las capturas 01, 02, 03 y 04 se muestran completas y ninguna aparece en blanco.
2. **Given** la suite de pruebas de extremo a extremo, **When** alguna imagen de la presentación no carga o tiene ancho natural 0, **Then** la prueba falla explícitamente.

---

### Edge Cases

- ¿Qué pasa si la persona en una salida demo se llama «Cata», «Benja» o «Sofi»? Los simulados tienen identidades propias distintas a la del anfitrión, así que no sobrescriben ni bloquean al anfitrión.
- ¿Qué pasa si el usuario en una salida demo ya reclamó un ítem o unidad antes de que actúe un amigo simulado? El simulado toma otro ítem o unidad libre disponible, o no reclama si no queda ninguno libre, sin sobrescribir la selección del usuario.
- ¿Qué pasa si el usuario en una salida demo divide la boleta en «Partes iguales» en vez de «Por ítem»? Cata, Benja y Sofi igual se suman en vivo, la cuenta se reparte parejo entre los cuatro y al cerrar uno de ellos marca «Ya pagué».
- ¿Qué pasa si el usuario recarga la página de una salida demo ya cerrada? El marcado de «Ya pagué» de la demo es idempotente y no vuelve a marcar pagos adicionales en cada recarga.
- ¿Qué pasa si una persona intenta abusar de las acciones de demo haciendo muchas llamadas seguidas? Existe un límite de frecuencia (rate limit) que devuelve respuesta de exceso de intentos y protege el servicio.
- ¿Qué pasa si alguien que no es el anfitrión intenta ejecutar acciones de demo sobre la salida de otra persona? El control de acceso (RLS y verificación de anfitrión) rechaza la operación.
- ¿Qué pasa si el usuario visita `/` y falla la consulta de sesión en segundo plano? La presentación sigue visible y usable; al entrar a «Mis salidas» con error de carga se muestra el mensaje de error con botón «Reintentar».
- ¿Qué pasa si en un ítem con cantidad 3 el total no es divisible exacto por 3 (por ejemplo $10.000)? El reparto por unidad usa redondeo justo al peso para que la suma de las partes siempre cuadre exactamente con el total del ítem y la boleta.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Al abrir `/`, la aplicación DEBE mostrar la presentación de Divider de inmediato, sin mostrar un indicador de carga ni crear una sesión invitada pasiva.
- **FR-002**: La presentación en `/` DEBE ofrecer un acceso visible en un toque a «Mis salidas» (`#/salidas`) tanto en móvil como en escritorio, sin requerir desplazamiento para quien tiene salidas.
- **FR-003**: La ruta `#/como-funciona` DEBE seguir mostrando la presentación de Divider, y la navegación de vuelta desde una salida («Mis salidas») DEBE llevar directamente a `#/salidas`.
- **FR-004**: Si la carga de datos falla en «Mis salidas» o en cualquier pantalla que carga datos, la pantalla DEBE mostrar un mensaje de error en español de Chile con un botón «Reintentar».
- **FR-005**: Al iniciar «Probar sin boleta» desde la presentación o desde «Mis salidas», el sistema DEBE crear una salida marcada como demo con una boleta de ejemplo cuyos ítems menos descuentos cuadren exactamente con el total impreso.
- **FR-006**: En una salida marcada como demo, el sistema DEBE sumar en vivo a tres integrantes simulados llamados «Cata», «Benja» y «Sofi».
- **FR-007**: En una salida demo abierta con división por ítem, Cata, Benja y Sofi DEBEN tomar ítems o unidades en vivo dejando al menos una unidad o ítem libre para la interacción del usuario y sin sobrescribir reclamos previos del usuario.
- **FR-008**: Al cerrarse una salida demo con transferencias pendientes desde amigos simulados, exactamente uno de los amigos simulados deudores DEBE marcar «Ya pagué» en vivo de forma idempotente.
- **FR-009**: La salida demo DEBE mostrarse claramente marcada con la etiqueta «Demo» en «Mis salidas», en los pasos de creación y dentro de la salida.
- **FR-010**: Los integrantes simulados NUNCA DEBEN poder agregarse a salidas reales ni aparecer en ellas; la restricción DEBE hacerse cumplir a nivel de servidor/base de datos además de la interfaz.
- **FR-011**: El plazo de retención de las salidas demo DEBE ser de 24 horas, definido en la configuración compartida de retención y aplicado por la purga automática (eliminando tanto salidas demo abiertas como cerradas una vez cumplidas 24 horas desde su creación).
- **FR-012**: Todas las nuevas operaciones de servidor y datos (acciones demo y ajuste de unidades en ítems) DEBEN estar protegidas por control de acceso a nivel de fila y validación de membresía/anfitrión, y las nuevas operaciones de demo DEBEN aplicar límite de frecuencia por cliente.
- **FR-013**: Las cuatro capturas de la sección «Así se ve» (01, 02, 03 y 04) DEBEN cargar de forma inmediata y visible sin quedar en blanco en móvil ni en escritorio.
- **FR-014**: La suite de pruebas de extremo a extremo DEBE incluir una verificación que falle si cualquier imagen de la presentación no completa su carga o queda con ancho natural cero.
- **FR-015**: En ítems con cantidad mayor a 1 (por ejemplo «Cappuccino ×2»), cada integrante DEBE poder elegir unidades individuales (por ejemplo 1 de 2) y ajustar su cantidad entre 0 y las unidades disponibles.
- **FR-016**: El cálculo de reparto DEBE prorratear un ítem con cantidad `Q > 1` sobre el máximo entre `Q` y el total de participaciones reclamadas, manteniendo las unidades no reclamadas como monto pendiente sin asignar hasta que las `Q` unidades estén cubiertas.
- **FR-017**: El cierre de una salida DEBE bloquearse tanto en la interfaz como en la base de datos si algún ítem con cantidad mayor a 1 tiene unidades sin asignar.
- **FR-018**: La acción «Dividir» del anfitrión sobre un ítem con cantidad mayor a 1 DEBE cubrir todas las unidades del ítem al repartirlo en partes iguales entre las personas seleccionadas.
- **FR-019**: Las vistas y datos de las pestañas principales de una salida (Boletas, Resumen y Juegos) DEBEN precargarse para que cambiar entre ellas nunca muestre «Cargando pantalla…».
- **FR-020**: El flujo de creación iniciado desde «Probar sin boleta» DEBE numerar sus pasos partiendo desde «Paso 1 de 2» (nunca desde «Paso 2 de 3»), mientras el flujo real con «Nueva salida» conserva «Paso 1 de 3», «Paso 2 de 3» y «Paso 3 de 3».
- **FR-021**: Todos los textos visibles nuevos DEBEN estar en español de Chile, con tuteo, mayúscula solo inicial, sin emojis ni signos de exclamación.

### Key Entities

- **Salida (Bill)**: Cuenta grupal identificada por código corto; incorpora un indicador inmutable de salida de prueba («Demo») que habilita el flujo simulado, el etiquetado visual y la purga a las 24 horas.
- **Integrante (Member)**: Persona perteneciente a una salida; puede ser un participante real autenticado o un integrante simulado («Cata», «Benja» o «Sofi») permitido únicamente en salidas demo.
- **Ítem (Item)**: Línea de consumo de una boleta con cantidad entera positiva (`qty >= 1`) y total de línea; cuando `qty > 1`, admite asignación por unidades individuales.
- **Reclamo de ítem (Claim)**: Participación entera positiva (`shares`) de un integrante sobre un ítem; representa unidades tomadas cuando la suma no supera `qty`, o participaciones proporcionales cuando el ítem se comparte entre más personas que `qty`.
- **Pago de transferencia (Transfer Payment)**: Registro de que un deudor marcó «Ya pagué» hacia un pagador tras cerrar la salida; en salidas demo puede ser registrado por un integrante simulado deudor.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Al abrir `/` sin sesión previa, el contenido principal de la presentación es visible de inmediato con 0 apariciones de indicadores de carga y 0 creaciones de sesión invitada.
- **SC-002**: Una persona con salidas existentes llega desde `/` a «Mis salidas» en 1 toque como máximo, y desde una salida vuelve a «Mis salidas» en 1 toque.
- **SC-003**: El 100% de las pruebas de demo completan el ciclo completo (inicio sin «Paso 2 de 3», entrada en vivo de Cata, Benja y Sofi, reclamos en vivo, cuadratura exacta al peso, cierre y marcado en vivo de «Ya pagué» por un simulado) y el 100% de los intentos de agregar simulados a una salida real son rechazados.
- **SC-004**: El plazo de 24 horas para salidas demo coincide exactamente entre la constante de retención de la aplicación y la función de purga automática, verificado por prueba automatizada.
- **SC-005**: El 100% de las imágenes de la presentación (incluidas las pantallas 03 y 04) cargan con respuesta exitosa y dimensiones visibles tanto en móvil (390 px) como en escritorio (1280 px), verificado por una prueba de extremo a extremo.
- **SC-006**: En un ítem con cantidad 2, tomar 1 de 2 unidades asigna exactamente la mitad del monto y deja 1 unidad pendiente (impidiendo el cierre hasta completar las 2 unidades), y la suma final de todos los integrantes cuadra al peso con el total de la boleta en el 100% de los casos probados.
- **SC-007**: Cambiar entre las pestañas Boletas, Resumen y Juegos dentro de una salida produce 0 apariciones de «Cargando pantalla…» o pantallas de carga completas.

## Assumptions

- Las capturas de pantalla `01` a `04` ya contienen el contenido gráfico correcto y el problema de visualización en blanco proviene de su carga diferida y/o manejo de presentación en la landing; no se requiere rediseñar las imágenes salvo que se detecte un defecto en los archivos.
- El botón «Probar sin boleta» dentro de la pantalla de subir foto de una salida ya creada con «Nueva salida» continúa cargando solo datos de boleta de ejemplo sin convertir esa salida real en demo ni sumar personas simuladas, respetando la regla de que los simulados nunca aparecen en salidas reales.
- Los amigos simulados en una salida demo participan en la salida (entran, eligen ítems y uno marca «Ya pagué» al cerrar) pero no bloquean la sala de espera de minijuegos si el anfitrión decide probar un juego.
- El flujo de prueba e2e y la validación de base de datos se ejecutan contra el stack local de Amplify Gen 3, sin modificar recursos reales de AWS ni la carpeta `.agents/skills/aws-amplify/`.
