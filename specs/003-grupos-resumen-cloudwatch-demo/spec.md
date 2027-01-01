# Feature Specification: Grupos recurrentes, resumen para compartir, observabilidad, juegos en demo y soltar unidades

**Feature Branch**: `003-grupos-resumen-cloudwatch-demo`

**Created**: 2026-12-30

**Status**: Draft

**Input**: User description: "En el caso de los ítems con unidades que ya tienen todas las unidades tomadas y aparece un botón para editar y sumar más cantidad, probar otra forma de soltarlo. Cuatro mejoras para Divider, en un solo feature: 1. Grupos recurrentes con integrantes guardados, creación de salida en un toque, visibilidad en Mis salidas sin escanear otro QR, saldo acumulado entre salidas, misma sesión de invitado y borrado a los 90 días sin actividad (en retention.ts, purga y /privacidad). 2. Resumen para enviar al cerrar la salida: botón Compartir resumen que arma texto corto para WhatsApp redactado por Nova Pro en Bedrock en tono chileno y cercano con montos calculados por código, validación numérica estricta con fallback a plantilla fija, y datos bancarios opcionales (fuera por defecto). 3. CloudWatch: métricas de negocio en formato EMF desde el servidor (boletas leídas, segundos de lectura, boletas que cuadran sin corregir, tokens de Bedrock y salidas cerradas), máximo 10 métricas propias para no salir de la capa gratuita, más docs/OBSERVABILIDAD.md con JSON de dashboard y alarma de errores 5xx. 4. Juegos en la demo: Cata, Benja y Sofi entran al lobby de Juegos y dan Listo solos, juegan con resultados simulados y creíbles en todos los minijuegos incluidos Ruleta y Cara o sello, aplicando el recargo igual que en una salida real, y existiendo solo en salidas demo."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Grupos recurrentes con creación en un toque y saldo acumulado (Priority: P1)

Un grupo de personas que sale seguido (por ejemplo, «Los del lab») crea un grupo con nombre usando su misma sesión de invitado, sin registro ni contraseñas. Sus integrantes se suman una sola vez por enlace o código. Desde el grupo, cualquiera de sus integrantes crea una salida nueva en un toque; todos los integrantes del grupo ven automáticamente la salida en «Mis salidas» sin volver a escanear un QR. La vista del grupo muestra el saldo acumulado entre todas las salidas cerradas del grupo (descontando los pagos ya marcados como «Ya pagué»), como «Cata te debe $8.500 en total». Si un grupo pasa 90 días sin actividad, se borra automáticamente y ese plazo se informa en la página de privacidad.

**Why this priority**: Evita repetir el ritual de escanear el QR en cada salida entre amigos frecuentes y resuelve la cuenta corriente real entre varias juntas.

**Independent Test**: Se puede probar creando un grupo «Los del lab» con un invitado, sumando a una segunda persona con el enlace del grupo, creando una salida desde el grupo en un toque, verificando que la segunda persona la ve de inmediato en «Mis salidas» sin escanear otro QR, cerrando dos salidas con deudas y un pago parcial, verificando el saldo acumulado neto y comprobando que la retención de 90 días está sincronizada en constantes, purga y `/privacidad`.

**Acceptance Scenarios**:

1. **Given** una persona en «Mis salidas», **When** crea un grupo con nombre (por ejemplo, «Los del lab») y comparte su enlace o código con otra persona que se une con su nombre, **Then** ambos quedan guardados como integrantes del grupo usando su sesión de invitado habitual, sin crear cuentas ni contraseñas.
2. **Given** un grupo con varios integrantes, **When** un integrante toca «Nueva salida» dentro del grupo, **Then** se crea una salida vinculada al grupo con todos los integrantes ya incorporados y el resto del grupo la ve directamente en «Mis salidas» sin escanear otro QR.
3. **Given** un grupo con dos o más salidas cerradas donde hubo deudas en ambos sentidos y al menos un pago marcado como «Ya pagué», **When** un integrante abre el grupo, **Then** ve el saldo acumulado neto respecto de cada integrante (por ejemplo, «Cata te debe $8.500 en total» o «Le debes $2.500 a Benja en total») o «Están al día» si todo quedó saldado.
4. **Given** una persona que no pertenece a un grupo, **When** intenta leer sus datos, integrantes, salidas o crear una salida en ese grupo, **Then** el sistema rechaza la operación y protege el acceso a nivel de datos.
5. **Given** un grupo cuya última actividad supera los 90 días, **When** corre la purga automática de retención, **Then** el grupo se elimina automáticamente y el plazo de 90 días aparece declarado de forma coherente en la configuración de retención y en la pantalla `/privacidad`.

---

### User Story 2 - Resumen listo para enviar por WhatsApp al cerrar la salida (Priority: P1)

Cuando una salida está cerrada, el botón «Compartir resumen» en la pantalla de Resumen genera un texto corto listo para enviar por WhatsApp con el total de la salida, cuánto pone cada persona y a quién le paga cada uno. Un modelo de lenguaje redacta el texto en tono chileno y cercano a partir de los montos calculados por el código; si algún número del texto redactado no coincide exactamente con los montos calculados, o si el servicio de redacción falla, el sistema entrega automáticamente una plantilla fija con los mismos montos exactos. Por defecto no se incluyen datos bancarios, y solo se agregan si la persona marca la opción explícitamente.

**Why this priority**: Al cerrar la cuenta en la salida, el paso inmediato de la vida real es mandar el resumen al chat grupal de WhatsApp sin copiar montos a mano ni arriesgar errores numéricos ni filtrar datos bancarios por accidente.

**Independent Test**: Se puede probar cerrando una salida con transferencias y datos bancarios cargados, tocando «Compartir resumen», verificando que el texto incluye el total, los aportes por persona y las transferencias exactas sin datos bancarios por defecto, activando la opción de incluir datos bancarios para verificar que se agregan, y probando con pruebas automatizadas que cualquier desviación numérica o error del modelo dispara la plantilla fija exacta.

**Acceptance Scenarios**:

1. **Given** una salida cerrada con integrantes y transferencias, **When** un integrante toca «Compartir resumen», **Then** ve un texto corto para WhatsApp con el total exacto, cuánto pone cada persona y quién le transfiere a quién, listo para copiar o abrir en WhatsApp.
2. **Given** una salida cerrada donde quien recibe plata guardó datos bancarios vigentes, **When** se genera el resumen por defecto, **Then** el texto NO incluye RUT, banco ni número de cuenta, y solo los incorpora si la persona activa explícitamente la casilla «Incluir datos para transferir».
3. **Given** que el servicio de redacción devuelve un texto con un número alterado, faltante o inventado, o responde con error o fuera de tiempo, **When** se solicita el resumen, **Then** el sistema descarta esa redacción y entrega la plantilla fija con los montos exactos calculados por el código.
4. **Given** una salida todavía abierta, **When** se mira la pantalla de Resumen, **Then** el botón «Compartir resumen» no está disponible y el servidor rechaza solicitudes de resumen sobre salidas abiertas o sin membresía.

---

### User Story 3 - Soltar unidades sin ruido visual cuando un ítem con cantidad ya está completo (Priority: P2)

En un ítem con cantidad mayor a 1 (como «Limonada ×2» o «Cappuccino ×2»), cuando todas sus unidades ya fueron tomadas por los integrantes, quien tiene unidades tomadas ve una acción clara y directa para soltar su parte («Soltar» si tiene 1 unidad, o «Soltar 1» si tiene más de 1), sin un control «+» deshabilitado ni un botón «Editar división» compitiendo en la fila principal. El botón de sumar otra unidad solo aparece cuando todavía quedan unidades disponibles para tomar, y el anfitrión conserva la opción de ajustar la división desde el detalle expandido del ítem sin ensuciar la fila principal.

**Why this priority**: Corrige una fricción visual directa detectada al usar ítems con unidades en una salida real, haciendo obvio cómo soltar una unidad sin mostrar controles inútiles.

**Independent Test**: Se puede probar en una boleta con «Limonada ×2» donde dos personas toman 1 unidad cada una: verificar que ya no aparece un botón «+» deshabilitado ni «Editar división» en la fila principal, que aparece un botón «Soltar» claro, que al tocar «Soltar» se libera la unidad y vuelve a ofrecer «Tomar 1», y que cuando quedan unidades libres quien ya tomó 1 sí puede sumar otra unidad.

**Acceptance Scenarios**:

1. **Given** un ítem «Limonada ×2» donde ya se tomaron las 2 unidades (1 mía y 1 de otra persona), **When** miro la fila del ítem, **Then** veo una acción simple «Soltar» para liberar mi unidad, sin ningún control «+» deshabilitado para sumar más ni «Editar división» saturando la fila principal.
2. **Given** un ítem «Limonada ×2» donde tomé las 2 unidades (0 libres), **When** miro la fila del ítem, **Then** puedo soltar de a una unidad («Soltar 1») sin ver un botón «+» deshabilitado.
3. **Given** un ítem «Limonada ×2» donde tengo 1 unidad y todavía queda 1 unidad libre, **When** miro la fila del ítem, **Then** puedo tanto soltar mi unidad como tomar otra unidad disponible.
4. **Given** que soy el anfitrión en un ítem con varias personas asignadas, **When** quiero reasignar el ítem en partes iguales, **Then** puedo abrir «Editar división» desde el detalle expandido de participantes («Entre N personas») sin clutter en la fila superior.

---

### User Story 4 - Juegos completos con amigos simulados en la salida demo (Priority: P2)

Cuando una persona entra a la pestaña Juegos dentro de una salida demo, Cata, Benja y Sofi entran automáticamente al lobby y marcan «Listo» solos en vivo, habilitando el inicio de la partida. Al iniciar cualquier minijuego —tanto los cronometrados o de tablero como Ruleta y Cara o sello—, Cata, Benja y Sofi juegan con resultados simulados y creíbles dentro de rangos humanos normales (y en Cara o sello, si un simulado es el retador, elige cara o sello y lanza solo), y el recargo o premio resultante se aplica al total de la salida igual que en una salida real. Los simulados jamás existen ni pueden participar en juegos de salidas reales.

**Why this priority**: Permite experimentar en solitario todo el valor lúdico de Divider —incluidos los juegos de azar y los recargos sobre la cuenta— durante la prueba demo.

**Independent Test**: Se puede probar abriendo una salida demo, entrando a la pestaña Juegos, observando entrar y marcar «Listo» a Cata, Benja y Sofi, jugando una ronda con recargo (por ejemplo Reflejos) y verificando que los tres envían puntajes humanos válidos y se aplica el recargo en el resumen; probando además Ruleta y Cara o sello con un simulado como retador; y verificando que el servidor rechaza cualquier operación de juego simulado sobre una salida real.

**Acceptance Scenarios**:

1. **Given** una salida demo donde Cata, Benja y Sofi están en la salida, **When** el anfitrión entra al lobby de Juegos, **Then** los tres entran a la sala y marcan «Listo» solos en vivo hasta quedar «Todos listos» y habilitar el botón para iniciar.
2. **Given** una ronda iniciada en una salida demo de cualquier minijuego de puntaje o tablero (`reflejos`, `pulso`, `latido`, `punteria`, `orden`, `colores`, `memoria`, `distinto`), **When** transcurre la ronda, **Then** Cata, Benja y Sofi registran resultados simulados al azar dentro de rangos normales para cada juego, el ranking se completa y el recargo elegido (porcentaje o monto fijo) se refleja en los montos finales igual que en una salida real.
3. **Given** una ronda de Ruleta o Cara o sello iniciada en una salida demo, **When** se juega la ronda (incluyendo cuando un amigo simulado es elegido retador en Cara o sello), **Then** la ronda se resuelve en vivo (el simulado elige cara o sello y lanza solo) y el ajuste («no paga» / «paga doble») se aplica al resumen igual que en una salida real.
4. **Given** una salida real (no demo), **When** se intenta registrar presencia en lobby, puntaje o lanzamiento de moneda de un amigo simulado, **Then** el sistema lo rechaza en base de datos y servidor, impidiendo que los simulados aparezcan en salidas reales.

---

### User Story 5 - Métricas de negocio en formato CloudWatch EMF y guía de observabilidad (Priority: P2)

El servidor emite métricas estructuradas de negocio en formato CloudWatch Embedded Metric Format (EMF) hacia los logs de runtime: boletas leídas, segundos de lectura, boletas que cuadran sin corregir, tokens de Bedrock (entrada y salida) y salidas cerradas, manteniéndose estrictamente en un máximo de 10 métricas propias para no salir de la capa gratuita de CloudWatch. Además, el repositorio incluye `docs/OBSERVABILIDAD.md` con el JSON listo para crear un dashboard en CloudWatch y el JSON listo para crear una alarma de errores 5xx que se aplicarán posteriormente en AWS.

**Why this priority**: Permite medir la calidad real del OCR, los costos de tokens y el uso de Divider en producción sin agregar infraestructura paga ni exceder la capa gratuita.

**Independent Test**: Se puede probar mediante pruebas unitarias e integración del servidor verificando que al leer boletas, redactar resúmenes y cerrar salidas se escriben líneas JSON válidas según la especificación CloudWatch EMF con las métricas, unidades y dimensiones definidas, que el total de métricas propias nunca supera 10, y que `docs/OBSERVABILIDAD.md` contiene JSON válido para el dashboard y la alarma de errores 5xx.

**Acceptance Scenarios**:

1. **Given** una lectura de boleta procesada por el servidor, **When** finaliza la lectura, **Then** el servidor emite una línea EMF válida con el conteo de boletas leídas, la duración en segundos, si cuadró sin corregir (`parse_ok`) y los tokens consumidos de Bedrock.
2. **Given** una solicitud de cierre de salida exitosa o una generación de resumen con Bedrock, **When** se completa la operación, **Then** el servidor emite la métrica EMF correspondiente (salidas cerradas y tokens de Bedrock) sin registrar datos personales, fotos ni datos bancarios en el log.
3. **Given** el catálogo completo de métricas propias emitidas por el servidor, **When** se cuenta el total de combinaciones métricas × dimensiones activas, **Then** el total es como máximo 10 métricas propias dentro del namespace de la aplicación.
4. **Given** el documento `docs/OBSERVABILIDAD.md`, **When** se revisan sus bloques de configuración, **Then** incluye instrucciones claras y los JSON válidos listos para crear el dashboard (métricas de negocio + métricas nativas de Amplify Gen 3) y la alarma de errores 5xx con tratamiento de datos faltantes sin falsas alarmas.

---

### Edge Cases

- ¿Qué pasa si una persona sale o aún no tiene salidas cerradas en un grupo? El grupo muestra «Están al día» (o «Todavía no hay salidas cerradas en este grupo») y permite crear la primera salida en un toque.
- ¿Qué pasa si en un grupo alguien cambia su nombre al unirse o ya estaba en el grupo y vuelve a abrir el enlace de invitación? Unirse a un grupo en el que ya se es integrante es idempotente y abre el grupo directamente sin duplicar miembros.
- ¿Qué pasa si en un grupo hay una salida borrada o todavía abierta? Solo las salidas cerradas cuentan para el saldo acumulado entre salidas; las abiertas aparecen como «En curso» en el grupo y en «Mis salidas».
- ¿Qué pasa si en una salida cerrada del grupo se marcaron todos los pagos como «Ya pagué»? El saldo acumulado descuenta los pagos ya marcados y pasa a mostrar «Están al día».
- ¿Qué pasa si una persona activa «Incluir datos para transferir» en «Compartir resumen» pero ningún pagador guardó datos bancarios vigentes? La opción indica que no hay datos bancarios guardados o vigentes y no agrega bloques vacíos; nunca se envían datos bancarios a Bedrock.
- ¿Qué pasa si en «Compartir resumen» una salida tiene montos con miles chilenos (`$12.500`), propina o recargo de juego, y Bedrock cambia `$12.500` por `$12.000` o inventa un `$500` extra? El validador numérico compara los montos exactos del texto contra los calculados por el código, rechaza la redacción de Bedrock y devuelve la plantilla fija verificada.
- ¿Qué pasa si el anfitrión entra al lobby de Juegos de una salida demo antes de que Cata, Benja y Sofi hayan entrado a la salida? El flujo demo primero asegura que Cata, Benja y Sofi estén en la salida (o los suma igual que en la salida) y luego los marca listos en el lobby para que siempre puedan jugar.
- ¿Qué pasa si en un ítem con `qty = 3`, yo tengo 1 unidad, otra persona tiene 1 unidad y queda 1 libre (`remaining = 1`)? Como todavía queda 1 unidad libre, sí puedo sumar otra unidad (`+1` / stepper) o soltar mi unidad; en cuanto las 3 unidades quedan cubiertas (`remaining = 0`), desaparece la opción de sumar y queda solo la acción limpia de soltar («Soltar» si tengo 1, «Soltar 1» si tengo 2 o 3).
- ¿Qué pasa si una persona abusa de los endpoints nuevos (crear grupos, unirse a grupos, crear salida de grupo, generar resumen con Bedrock o acciones de juego demo)? Todos los endpoints y procedimientos nuevos aplican límite de peticiones (rate limit) y responden con control de frecuencia (`429`).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sistema DEBE permitir crear un grupo con nombre (entre 1 y 60 caracteres) usando la sesión de invitado existente, sin cuentas ni contraseñas, generando un código corto compartible.
- **FR-002**: El sistema DEBE permitir unirse a un grupo mediante su enlace o código corto indicando el nombre de la persona, guardando a sus integrantes de forma idempotente.
- **FR-003**: Desde la vista de un grupo, cualquier integrante DEBE poder crear una nueva salida en un toque; la salida DEBE quedar asociada al grupo con todos los integrantes del grupo ya agregados como miembros.
- **FR-004**: Las salidas creadas desde un grupo DEBEN aparecer automáticamente en «Mis salidas» para todos los integrantes del grupo, sin necesidad de escanear un nuevo código QR.
- **FR-005**: La vista del grupo DEBE mostrar el saldo acumulado neto entre salidas cerradas del grupo (descontando pagos ya marcados como «Ya pagué»), en frases claras en español de Chile como «Cata te debe $8.500 en total».
- **FR-006**: Un grupo sin actividad durante 90 días DEBE borrarse automáticamente; el plazo de 90 días DEBE definirse en `src/shared/retention.ts`, aplicarse en la purga automática de base de datos y mostrarse en la pantalla `/privacidad`.
- **FR-007**: Las tablas y procedimientos de grupos DEBEN estar protegidos con seguridad a nivel de filas (RLS) para que solo los integrantes de un grupo puedan ver sus datos y crear salidas en él, y DEBEN aplicar límite de peticiones (rate limit) en creación, unión y creación de salidas de grupo.
- **FR-008**: Al cerrar una salida, la pantalla de Resumen DEBE mostrar el botón «Compartir resumen» que genera un texto corto listo para enviar por WhatsApp con el total, cuánto pone cada persona y a quién le transfiere cada uno.
- **FR-009**: El servidor DEBE calcular los montos exactos en código y pedir a Amazon Nova Pro en Bedrock únicamente la redacción en tono chileno y cercano; si algún número del texto redactado no coincide con los montos calculados o Bedrock falla, DEBE devolver automáticamente una plantilla fija con los montos exactos.
- **FR-010**: Por defecto, el texto de «Compartir resumen» NO DEBE incluir datos bancarios; solo DEBE anexarlos de forma determinista cuando la persona activa explícitamente la opción en la interfaz, sin enviar nunca datos bancarios a Bedrock.
- **FR-011**: El endpoint de «Compartir resumen» DEBE exigir membresía en una salida cerrada y aplicar límite de peticiones (rate limit).
- **FR-012**: En ítems con cantidad mayor a 1 cuando no quedan unidades libres (`remaining === 0`), quien tiene unidades tomadas DEBE ver una acción directa para soltar («Soltar» si tiene 1 unidad, «Soltar 1» si tiene más de 1) sin botón «+» deshabilitado ni botón «Editar división» en la fila principal.
- **FR-013**: En ítems con cantidad mayor a 1 cuando aún quedan unidades libres (`remaining > 0`), quien ya tomó al menos 1 unidad DEBE poder tanto soltar como tomar otra unidad disponible; el anfitrión DEBE conservar la opción de «Editar división» accesible desde el detalle expandido de participantes cuando el ítem ya está repartido.
- **FR-014**: En una salida demo, Cata, Benja y Sofi DEBEN entrar solos al lobby de Juegos y marcar «Listo» en vivo para permitir iniciar una ronda.
- **FR-015**: En una salida demo, Cata, Benja y Sofi DEBEN registrar resultados simulados y creíbles al azar dentro de rangos normales en todos los minijuegos (incluidos los cronometrados, de tablero, Ruleta y Cara o sello, eligiendo cara o sello y lanzando cuando un simulado es el retador), y el recargo o premio resultante DEBE aplicarse a la cuenta igual que en una salida real.
- **FR-016**: Los jugadores simulados de juegos demo DEBEN estar restringidos estrictamente a salidas demo (`is_demo = true`) mediante validaciones de servidor, base de datos (restricciones/triggers y RLS) y límite de peticiones, impidiendo su aparición en salidas reales.
- **FR-017**: El servidor DEBE emitir métricas de negocio en formato CloudWatch Embedded Metric Format (EMF) hacia stdout: boletas leídas, segundos de lectura, boletas que cuadran sin corregir, tokens de Bedrock (entrada y salida) y salidas cerradas.
- **FR-018**: El catálogo total de métricas propias emitidas por el servidor DEBE tener como máximo 10 métricas propias (con cardinalidad de dimensiones controlada) para mantenerse dentro de la capa gratuita de CloudWatch.
- **FR-019**: El repositorio DEBE incluir `docs/OBSERVABILIDAD.md` con documentación operativa, un JSON válido de dashboard de CloudWatch y un JSON válido de alarma de errores 5xx listos para crearse posteriormente en AWS.
- **FR-020**: Todos los textos nuevos en la aplicación DEBEN seguir `AGENTS.md` (español de Chile, tuteo, mayúscula solo inicial, sin emojis ni signos de exclamación), y toda nueva pantalla que carga datos DEBE mostrar un error con botón «Reintentar» si falla.

### Key Entities

- **Grupo (Group)**: Agrupación persistente con nombre, código corto compartible, creador y marca de última actividad (`last_activity_at`), con purga automática a los 90 días sin actividad.
- **Integrante de grupo (Group Member)**: Persona (sesión de invitado) guardada en un grupo con su nombre visible y fecha de incorporación.
- **Salida vinculada a grupo (Bill with Group)**: Salida normal (`bills`) con referencia opcional (`group_id`) al grupo desde donde se creó, preservando la salida incluso si el grupo se borra o permitiendo agregar el saldo acumulado del grupo.
- **Resumen compartible (Shareable Summary)**: Texto breve validado numéricamente para WhatsApp, generado a partir de los montos cerrados de una salida y opcionalmente enriquecido en cliente/servidor con datos bancarios vigentes solo si el usuario lo elige.
- **Evento de métrica EMF (Business Metric Event)**: Objeto JSON de una línea en formato CloudWatch EMF emitido por stdout del servidor para boletas, Bedrock y cierres de salida, bajo un tope máximo de 10 métricas propias.
- **Participación simulada en juegos (Demo Game Action)**: Presencia en lobby, puntaje o lanzamiento de moneda ejecutado por el anfitrión de una salida demo en nombre de Cata, Benja o Sofi, prohibido en salidas reales.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un grupo de 2 o más personas puede crearse, incorporar integrantes una vez y abrir una salida en 1 toque; el 100% de sus integrantes ve la nueva salida en «Mis salidas» sin escanear un segundo QR, y el saldo acumulado neto coincide al peso con la suma de transferencias impagas entre salidas cerradas del grupo.
- **SC-002**: El plazo de 90 días sin actividad para grupos coincide exactamente entre `src/shared/retention.ts`, la función de purga automática en base de datos y el texto de `/privacidad`, verificado por pruebas automatizadas.
- **SC-003**: El 100% de los resúmenes generados por «Compartir resumen» presentan montos idénticos al cálculo del código (con fallback automático a plantilla fija ante cualquier error o discrepancia numérica de Bedrock) y el 100% omite datos bancarios por defecto hasta que la persona active la casilla.
- **SC-004**: En un ítem con cantidad mayor a 1 con todas sus unidades tomadas, el usuario suelta su unidad en 1 toque con «Soltar»/«Soltar 1» y se registran 0 botones «+» deshabilitados y 0 botones «Editar división» en la fila superior.
- **SC-005**: En una salida demo, los 3 amigos simulados (Cata, Benja y Sofi) quedan «Listo» en el lobby y completan rondas en juegos de puntaje, Ruleta y Cara o sello aplicando el recargo al resumen, mientras el 100% de intentos de ejecutar acciones de juego simulado en salidas reales es rechazado.
- **SC-006**: El servidor emite líneas JSON conformes a CloudWatch EMF para las métricas de negocio con un máximo estricto de 10 métricas propias verificable por prueba unitaria, y `docs/OBSERVABILIDAD.md` contiene JSON sintácticamente válido para el dashboard y la alarma 5xx.
- **SC-007**: `npm run check` y `npm run test:e2e` pasan en verde al 100%, sin tocar `.agents/skills/aws-amplify/` ni modificar recursos de AWS.

## Assumptions

- Cualquier integrante del grupo puede tocar «Nueva salida» dentro del grupo; quien la toca queda como anfitrión de esa salida y todos los integrantes actuales del grupo entran automáticamente como miembros de la salida.
- Al crearse una salida desde un grupo, todos los integrantes del grupo pueden verla de inmediato en «Mis salidas» una vez que tiene boleta (o incluso en estado `review`/`draft`? Para que la vean apenas se crea en 1 toque o apenas el anfitrión elige cómo dividir/anotar, al llegar a `review`/`open` ya se muestra en «Mis salidas» — y si se crea directamente en `open` o al subir la boleta, también aparece; en `Salidas`, las salidas del grupo en `review`/`open`/`closed` aparecen sin escanear QR). Más aún: en la vista del grupo se listan las salidas recientes del grupo y el saldo acumulado entre salidas cerradas.
- Un grupo sin actividad durante 90 días se borra en la purga automática; las salidas cerradas ya tienen su propia retención de 30 días, y si una salida abierta o cerrada todavía existiera al borrarse un grupo, la referencia `group_id` usa `on delete set null` para no romper salidas activas inesperadamente.
- En «Compartir resumen», los datos bancarios solo se ofrecen si existe al menos un pagador con datos bancarios vigentes en la salida; por privacidad y costo, los datos bancarios nunca se envían a Bedrock y se anexan al final del texto de forma determinista solo cuando la persona activa la casilla.
- Para el modo local de desarrollo y pruebas E2E (`DIVIDER_LOCAL_RECEIPTS=1` o sin credenciales de Bedrock), el endpoint de resumen usa la misma canalización de verificación y cae limpiamente en la plantilla fija (o redacción local inyectable en pruebas), sin requerir acceso a AWS.
- Las pruebas unitarias de EMF validan la estructura exacta de `_aws.CloudWatchMetrics`, namespaces, unidades, dimensiones y el límite de `<= 10` métricas propias.
