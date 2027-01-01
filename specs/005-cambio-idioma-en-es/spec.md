# Feature Specification: Selector de idioma español e inglés y traducción completa

**Feature Branch**: `005-cambio-idioma-en-es`

**Created**: 2026-12-31

**Status**: Draft

**Input**: User description: "necesito que realices con el flujo de speckit un toggle en la parte superior de todos los navbar un cambio para ingles o español y toda la traduccion de la pagina para que el jurado de aws vea la pagina en ingles"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Selector de idioma en la parte superior de todas las barras de navegación (Priority: P1)

Cualquier persona que abre Divider —incluido un integrante del jurado de AWS— ve un selector compacto de idioma (`ES` / `EN`) en la parte superior de la barra de navegación de todas las pantallas. Con un solo toque cambia toda la interfaz entre español e inglés al instante, sin perder el contexto ni recargar la sesión, y su elección se mantiene al navegar o recargar la página.

**Why this priority**: Es la puerta de entrada visible y permanente para que el jurado pueda evaluar el producto en inglés desde la primera pantalla y en cualquier punto del recorrido.

**Independent Test**: Se puede verificar abriendo la portada, cambiando el selector a `EN`, navegando a Mis salidas, creando o abriendo una salida de demostración, pasando por las pestañas de la salida, grupos, privacidad y pantallas de carga de boleta, y comprobando que el selector aparece en la barra superior de todas esas vistas, refleja el idioma activo y persiste tras recargar el navegador.

**Acceptance Scenarios**:

1. **Given** un visitante abre la portada de Divider por primera vez (sin parámetro de idioma ni preferencia previa), **When** mira la barra de navegación superior en móvil o escritorio, **Then** ve el selector de idioma con español activo por defecto y la opción para cambiar a inglés.
2. **Given** el usuario está en cualquier pantalla con barra de navegación superior (portada, Mis salidas, salida, pasos de boleta, QR, unirse por código, grupos, privacidad o pantallas de error), **When** selecciona `EN`, **Then** la interfaz cambia inmediatamente a inglés sin cerrar la sesión ni sacar al usuario de la pantalla actual.
3. **Given** el usuario cambió el idioma a inglés, **When** navega a otras vistas o recarga la página, **Then** el idioma inglés permanece activo y el documento refleja el idioma correspondiente.
4. **Given** se comparte un enlace con parámetro de idioma en inglés (por ejemplo `?lang=en`), **When** un miembro del jurado abre ese enlace, **Then** la aplicación inicia directamente en inglés y recuerda esa preferencia.

---

### User Story 2 - Traducción completa de la presentación, salidas, boletas y salida (Priority: P1)

Cuando el idioma activo es inglés, toda la experiencia principal de Divider —presentación inicial, política de privacidad, listado de salidas, creación de salida o demostración, ingreso por código o QR, carga/revisión/división de boletas, asignación de ítems y unidades, propina, cierre de cuenta, saldos, transferencias y datos bancarios— se muestra completamente en inglés natural y consistente, conservando el español de Chile cuando se selecciona español.

**Why this priority**: Son los flujos centrales que un evaluador recorre primero para entender el producto, probar la lectura de boletas y validar la división de gastos.

**Independent Test**: Se puede verificar cambiando a inglés y recorriendo el flujo completo de presentación → prueba sin boleta (demo) → revisión de boletas → asignación de ítems/unidades → resumen y cierre → compartir resumen, comprobando que no queden textos visibles en español propios de la interfaz.

**Acceptance Scenarios**:

1. **Given** el idioma activo es inglés, **When** el usuario recorre la página de inicio y la página de privacidad, **Then** todos los títulos, botones, descripciones de ocasiones, pasos, capturas de pantalla, bloque de juegos, avisos de retención y pie de privacidad aparecen en inglés.
2. **Given** el idioma activo es inglés, **When** el usuario entra a Mis salidas, crea una salida o inicia la demo y gestiona una boleta (foto/subida, elegir cómo dividir, revisar ítems, invitar por QR), **Then** todos los encabezados, etiquetas, ayudas, estados de carga y acciones se muestran en inglés.
3. **Given** el idioma activo es inglés, **When** el usuario trabaja dentro de la salida (pestañas inferiores, lista de ítems, selector de unidades, propina, quién pagó, resumen, cierre de salida, transferencias, hoja de datos bancarios y hoja de compartir resumen), **Then** toda la interfaz y el resumen generado para compartir aparecen en inglés sin alterar los nombres ingresados por personas ni los montos numéricos.

---

### User Story 3 - Traducción completa de grupos recurrentes y los 10 minijuegos (Priority: P2)

Cuando el idioma activo es inglés, la sección de grupos recurrentes (crear grupo, compartir enlace, unirse, balance acumulado e historial) y la experiencia completa de los 10 minijuegos (sala de espera, carrusel de juegos y dificultad, selector de recargo, cuenta regresiva, modo práctica, tableros y reglas de los 8 juegos clásicos, Ruleta, Cara o sello y ranking) se muestran íntegramente en inglés.

**Why this priority**: Los minijuegos y grupos recurrentes son diferenciadores clave del producto en la demo para el jurado; dejarlos sin traducir rompería la experiencia al explorarlos.

**Independent Test**: Se puede verificar en inglés creando un grupo y abriendo la pestaña de juegos dentro de una salida para recorrer el carrusel de juegos, el paso de dificultad, el selector de recargo, la práctica de un juego clásico (como Colores o Reflejos), los juegos de azar y el ranking.

**Acceptance Scenarios**:

1. **Given** el idioma activo es inglés, **When** el usuario crea un grupo recurrente, abre su detalle o entra mediante un enlace de invitación a grupo, **Then** todos los textos de balance, saldos netos, miembros y botones aparecen en inglés.
2. **Given** el idioma activo es inglés, **When** el usuario entra a la sala de juegos, cambia de juego y dificultad en el carrusel y configura el recargo, **Then** los nombres, descripciones, insignias, niveles (`Normal` / `Hard`), reglas de práctica y etiquetas de recargo se muestran en inglés.
3. **Given** el idioma activo es inglés, **When** el usuario juega cualquiera de los 8 minijuegos clásicos (incluyendo cambio de regla en Colores, señal falsa en Reflejos y nombres de colores), Ruleta o Cara o sello, y consulta el ranking, **Then** las instrucciones, estados en vivo, penalizaciones y resultados se muestran en inglés.

---

### User Story 4 - Errores, confirmaciones, textos compartidos y accesibilidad bilingües (Priority: P2)

Todos los mensajes de error recuperables (con acción «Reintentar» / «Retry»), validaciones de formularios, avisos de copia o compartir, enlaces y textos compartibles, además de las etiquetas accesibles para lectores de pantalla, responden al idioma seleccionado.

**Why this priority**: Garantiza consistencia total incluso ante fallos de red, validaciones o al copiar/compartir resultados durante la evaluación.

**Independent Test**: Se puede verificar en inglés provocando errores de validación (por ejemplo nombre vacío, código inválido o datos de transferencia incompletos), copiando el enlace de invitación o generando el resumen compartible, y comprobando que los avisos, botones de reintento y etiquetas accesibles están en inglés.

**Acceptance Scenarios**:

1. **Given** el idioma activo es inglés y ocurre un error al cargar datos o enviar una acción, **When** la interfaz muestra el aviso de error, **Then** el mensaje y el botón de reintento se muestran en inglés.
2. **Given** el idioma activo es inglés, **When** el usuario copia un enlace, copia datos bancarios o genera el resumen compartible de la salida cerrada, **Then** los mensajes de confirmación y el texto del resumen se generan en inglés conservando exactos todos los montos y nombres de participantes.
3. **Given** el usuario alterna entre español e inglés en cualquier pantalla, **When** inspecciona los atributos accesibles de botones, campos, pestañas y selector de idioma, **Then** las etiquetas accesibles corresponden al idioma activo y el idioma del documento coincide con la selección.

---

### Edge Cases

- **Ancho móvil pequeño (320 px – 390 px)**: El selector `ES / EN` en la barra superior de todas las pantallas (incluida la barra superior fija de la salida con código y cantidad de personas, la portada móvil y la cámara) debe encajar sin desborde horizontal ni solapamiento con el título, botón de volver o insignias.
- **Almacenamiento bloqueado o no disponible**: Si el navegador restringe el almacenamiento local (modo privado estricto), el cambio de idioma sigue funcionando durante la sesión en memoria sin lanzar errores.
- **Parámetro de idioma inválido en la URL**: Si alguien visita `?lang=fr` o un valor no soportado, la aplicación ignora el valor inválido y usa la preferencia guardada o español por defecto.
- **Datos ingresados por el usuario y nombres de comercios/ítems**: Los nombres propios de participantes, nombres de locales, ítems leídos de boletas y datos bancarios ingresados por las personas nunca se alteran ni intentan traducirse automáticamente; solo cambia la interfaz y los textos generados por la aplicación.
- **Cambios de idioma en medio de un formulario o hoja modal**: Cambiar el idioma en la barra superior actualiza las etiquetas visibles sin reiniciar la sesión ni perder el estado persistido de la salida o grupo.
- **Juego de Colores en inglés**: Las palabras y opciones de colores del minijuego Colores se presentan en inglés (`Blue`, `Orange`, `Green`, `Violet`) cuando el idioma es inglés y en español (`Azul`, `Naranjo`, `Verde`, `Violeta`) cuando es español, manteniendo intacta la lógica y validación de puntajes.
- **Verificación estricta de montos en resúmenes en inglés**: El resumen compartible redactado en inglés debe pasar exactamente la misma validación numérica estricta (ningún monto alterado ni inventado) y caer a la plantilla fija en inglés si el servicio de redacción no está disponible.
- **Compatibilidad con el estilo editorial de ambos idiomas**: En español se mantienen intactos el tuteo chileno, la mayúscula solo inicial y la ausencia de emojis y signos de exclamación; en inglés se aplica el mismo tono claro, directo y sin emojis ni signos de exclamación.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sistema MUST mostrar un control selector de idioma (`ES` / `EN`) en la parte superior de la barra de navegación de todas las pantallas de la aplicación (portada en móvil y escritorio, Mis salidas, barra superior de la salida, pasos de carga/cámara/división/revisión de boleta, invitar/QR, unirse a salida, grupos, unirse a grupo, privacidad y pantallas de error o sin sesión).
- **FR-002**: El selector de idioma MUST indicar claramente cuál idioma está activo (visual y accesiblemente) y permitir alternar entre español (`es`) e inglés (`en`) con un solo clic o toque, aplicando el cambio de forma inmediata en toda la pantalla actual.
- **FR-003**: El sistema MUST usar español (`es`) como idioma por defecto cuando no existe preferencia guardada ni parámetro explícito en la URL, preservando el comportamiento actual para usuarios existentes.
- **FR-004**: El sistema MUST persistir la preferencia de idioma elegida por el usuario entre navegaciones y recargas del navegador, y MUST aceptar un parámetro de consulta inicial (`?lang=en` o `?lang=es`) que active y guarde el idioma indicado al abrir la página.
- **FR-005**: Al cambiar el idioma, el sistema MUST actualizar el atributo de idioma del documento (`lang`) y el título/descripción de la página acordes al idioma activo.
- **FR-006**: El sistema MUST traducir al inglés el 100% de los textos visibles de la interfaz en: portada (`Home`), política de privacidad, pie de página, Mis salidas, creación de salida/demo, unirse por código, pantallas de carga/error, cámara/subida de boleta, elección de división, revisión de ítems, invitar/QR, salida completa (pestañas, boletas, ítems, unidades, propina, pagador, resumen, cierre, transferencias, datos bancarios y hoja de compartir resumen).
- **FR-007**: El sistema MUST traducir al inglés el 100% de los textos visibles de grupos recurrentes (sección en Mis salidas, creación de grupo, pantalla de grupo, balance acumulado y pantalla de unirse a grupo) y de los 10 minijuegos (sala de espera, carrusel de juegos y dificultad, selector de recargo, selector de objetivo en Cara o sello, cuenta regresiva, modo práctica, los 8 tableros/juegos clásicos, Ruleta, Cara o sello, resultados y ranking).
- **FR-008**: El sistema MUST mostrar mensajes de error, validaciones, avisos de copia/compartir y el botón de recuperación («Reintentar» / «Retry») en el idioma activo.
- **FR-009**: El resumen compartible para WhatsApp (tanto la redacción asistida como la plantilla fija verificada y el anexo opcional de datos bancarios) MUST generarse en el idioma activo manteniendo íntegra la verificación exacta de todos los montos y nombres de participantes.
- **FR-010**: La interfaz en español MUST conservar todas las convenciones editoriales existentes (español de Chile con tuteo, mayúscula solo inicial, sin emojis ni signos de exclamación), y la interfaz en inglés MUST usar inglés natural y conciso, con mayúscula inicial de oración y sin emojis ni signos de exclamación.
- **FR-011**: El selector de idioma en la barra superior MUST mantenerse legible, accesible por teclado y sin desborde horizontal en pantallas desde 320 px de ancho hasta escritorio.
- **FR-012**: La traducción MUST ser reactiva sin alterar nombres de personas, comercios, descripciones de ítems de boleta ni datos bancarios ingresados por los usuarios.

### Key Entities *(include if feature involves data)*

- **LanguagePreference**: Preferencia local del navegador con valor restringido a `es` (español) o `en` (inglés), resuelta con precedencia parámetro de URL válido → preferencia guardada → `es` por defecto.
- **TranslationCatalog**: Conjunto completo y tipado de textos de interfaz por dominio (navegación, portada, privacidad, salidas, boletas, salida, pagos, grupos, minijuegos, errores y resúmenes), con paridad garantizada entre `es` y `en` para que ninguna clave quede sin traducción.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El 100% de las pantallas con barra de navegación superior muestran el selector `ES / EN` visible y operativo sin desborde horizontal en anchos desde 320 px hasta 1440 px.
- **SC-002**: Un evaluador puede cambiar la página de español a inglés desde la barra superior en 1 clic (menos de 1 segundo de respuesta visual) y recorrer portada, salida demo, boletas, resumen, grupos, minijuegos y privacidad sin encontrar textos de interfaz sin traducir en español.
- **SC-003**: El 100% de las claves de traducción definidas para español existen con su equivalente verificado en inglés, comprobado automáticamente por pruebas unitarias.
- **SC-004**: El resumen compartible generado en inglés conserva el 100% de los montos exactos y supera la misma verificación numérica que en español.
- **SC-005**: Todas las verificaciones existentes y nuevas pruebas automatizadas (unitarias, de arquitectura y de extremo a extremo para el cambio de idioma y recorrido en inglés) aprueban al 100% sin regresiones en el comportamiento por defecto en español.

## Assumptions

- **Idioma por defecto**: Se mantiene español (`es`) como idioma inicial por defecto para no alterar la experiencia habitual ni romper flujos existentes, permitiendo cambiar a inglés con un toque en cualquier barra superior o abrir directamente con `?lang=en`.
- **Formato monetario**: Los montos siguen formateándose según la moneda de la salida (`CLP` por defecto, u otra moneda registrada), manteniendo separadores claros y sin cambiar los valores numéricos ni las reglas de redondeo.
- **Capturas de la sección «Así se ve»**: Las imágenes de ejemplo en la landing se mantienen (son capturas estáticas), traduciendo sus títulos, leyendas y textos alternativos (`alt`) al inglés.
- **Datos del servidor en idioma fijo**: Los nombres de ítems de boleta de demostración y mensajes de error crudos del servidor se traducen en la capa de presentación cuando corresponden a errores conocidos; los nombres de personas, locales e ítems ingresados por usuarios se muestran tal cual fueron ingresados.
- **Alcance de la preferencia**: El idioma es una preferencia local de cada dispositivo/navegador (no se impone a otros integrantes de la misma salida, de modo que una persona puede ver la salida en inglés y otra en español al mismo tiempo).
