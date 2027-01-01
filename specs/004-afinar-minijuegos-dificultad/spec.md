# Feature Specification: Afinar minijuegos y nivel Difícil

**Feature Branch**: `004-afinar-minijuegos-dificultad`

**Created**: 2026-12-30

**Status**: Draft

**Input**: User description: "Afinar los minijuegos de Divider y darles más dificultad, en un solo feature: mismo tablero determinista por semilla de ronda para todos, selector de nivel Normal o Difícil en el lobby con transición en la misma card al carrusel de dificultad y visible junto al recargo para toda la sala, modo práctica una vez antes de la ronda sin que cuente, reglas Difícil y ajustes de penalización para los 8 minijuegos clásicos (Reflejos, Pulso, Latido grupal, Puntería, Orden, Colores, Memoria, El distinto), rangos de puntaje válidos por nivel, accesibilidad para daltonismo y preferencia de movimiento reducido, tests de semillas y puntajes, y actualización de la landing con los 10 juegos y el recargo en monto fijo."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Mismo tablero determinista por ronda para toda la sala (Priority: P1)

Cuando una salida juega cualquiera de los 8 minijuegos clásicos, todos los teléfonos generan exactamente el mismo desafío a partir de la semilla única de la ronda (su identificador). Así nadie recibe un Memoria con pares pegados, un El distinto más evidente, una secuencia de Colores más simple ni un objetivo distinto en Pulso.

**Why this priority**: Es la base de justicia competitiva de todos los minijuegos y el cimiento técnico compartido sobre el que operan tanto Normal como Difícil.

**Independent Test**: Se puede verificar de forma independiente iniciando una ronda con dos personas (o evaluando el generador con la misma semilla en dos clientes distintos) y comprobando que la secuencia de blancos, el orden de números, las palabras y tintas, el mazo de cartas, los tableros de El distinto, la espera/señal falsa de Reflejos y el objetivo de Pulso coinciden exactamente para la misma ronda y cambian entre rondas distintas.

**Acceptance Scenarios**:

1. **Given** una ronda creada con un identificador único, **When** dos teléfonos distintos abren el mismo minijuego de esa ronda, **Then** ambos reciben el mismo tablero, orden, palabras, cartas, tonos, objetivo de Pulso o espera inicial de Reflejos.
2. **Given** dos rondas consecutivas del mismo juego y nivel, **When** cada ronda genera su desafío, **Then** los tableros producidos difieren entre rondas porque cambian sus semillas.
3. **Given** una partida de Reflejos donde un jugador se adelanta y reintenta, **When** vuelve a armar la espera, **Then** el sistema conserva el castigo acumulado y utiliza una espera determinista distinta para el reintento, evitando que adivine el milisegundo exacto del intento fallido.

---

### User Story 2 - Selector de nivel Normal o Difícil en el lobby con transición en la misma tarjeta (Priority: P1)

El anfitrión puede elegir el nivel **Normal** o **Difícil** para los 8 minijuegos clásicos. Al elegir un juego en la hoja modal del lobby, la misma tarjeta hace una transición suave hacia el selector de dificultad con el mismo formato de carrusel de portadas que la selección de juegos. Además, el nivel queda visible y editable en el lobby junto al recargo, sincronizado en vivo para que todos los integrantes vean cuál quedó antes de marcar listo, y se guarda en la ronda para el juego y el ranking.

**Why this priority**: Permite activar y comunicar el nivel de dificultad en toda la experiencia multijugador antes de iniciar la partida, con consentimiento claro del grupo.

**Independent Test**: Se puede verificar abriendo el selector de juegos como anfitrión, eligiendo un juego clásico, avanzando en la misma tarjeta al carrusel de dificultad, seleccionando Difícil, comprobando el acceso directo de nivel junto al recargo en el lobby, verificando que un invitado ve la insignia de nivel en vivo en su sala y que la ronda creada persiste ese nivel en el juego y el ranking.

**Acceptance Scenarios**:

1. **Given** el anfitrión abre el selector de juegos en el lobby y elige un juego clásico, **When** avanza al paso de dificultad dentro de la misma tarjeta, **Then** la tarjeta realiza una transición suave hacia un carrusel de portadas idéntico al de juegos con las opciones Normal y Difícil y la descripción de lo que cambia en ese juego.
2. **Given** el anfitrión elige un juego de azar (Ruleta o Cara o sello) en el selector, **When** confirma su elección, **Then** la tarjeta cierra directamente sin paso de dificultad, y el control de nivel en el lobby queda deshabilitado indicando que no aplica.
3. **Given** el anfitrión cambia el nivel entre Normal y Difícil (desde la transición de la tarjeta o desde el botón de nivel junto al recargo en el lobby), **When** otro integrante mira el lobby en su teléfono, **Then** ve en vivo el nivel activo y la descripción actualizada del juego antes de marcar «Estoy listo».
4. **Given** una ronda jugada en Difícil, **When** termina y los jugadores abren el ranking o el historial de rondas, **Then** se muestra claramente que la ronda se jugó en nivel Difícil.

---

### User Story 3 - Reglas afinadas y nivel Difícil para los 8 minijuegos clásicos (Priority: P1)

Cada uno de los 8 minijuegos clásicos tiene mecánicas diferenciadas en Difícil, y Reflejos y Memoria aplican penalizaciones reales por error incluso en Normal. Todos validan sus rangos de puntaje según el juego y el nivel tanto en el cliente como en el servidor, distinguen sus elementos sin depender solo de rojo-verde y respetan la preferencia del dispositivo de reducir movimiento.

**Why this priority**: Es el corazón jugable del feature: transforma la experiencia de los 8 minijuegos para hacerlos más tensos, justos y rejugables sin romper accesibilidad ni validación de puntajes.

**Independent Test**: Se puede verificar jugando cada uno de los 8 minijuegos en Normal y en Difícil (y mediante pruebas unitarias de reglas, semillas y rangos de puntaje) comprobando los parámetros exactos, castigos y guardado válido en el ranking.

**Acceptance Scenarios**:

1. **Given** una ronda de **Reflejos** en Normal o Difícil, **When** el jugador toca antes de la señal real (o toca una señal falsa en Difícil), **Then** acumula un castigo de 300 ms por cada error sin poder reintentar gratis; en Difícil además la espera va de 1,5 a 6 s y en rondas determinadas por semilla aparece una señal falsa de otro color y símbolo que no cuenta.
2. **Given** una ronda de **Pulso** en Difícil, **When** los jugadores entran a jugar, **Then** todos comparten el mismo objetivo entre 4 y 9 segundos derivado de la ronda y el reloj visible se oculta a los 0,5 s (en vez de 1,5 s).
3. **Given** una ronda de **Latido grupal** en Difícil, **When** avanza la partida, **Then** el ritmo acelera a mitad de la ronda, el pulso visual se apaga en los últimos 3 toques, se evalúa el desfase contra el calendario acelerado y el juego sigue sin recargo.
4. **Given** una ronda de **Puntería** en Difícil, **When** aparecen los 10 blancos, **Then** los blancos son más chicos, cada uno desaparece si no se toca en 1,2 s contando como error, y los últimos 3 blancos se mueven dentro del área (salvo que el dispositivo pida reducir animación, en cuyo caso permanecen quietos).
5. **Given** una ronda de **Orden** en Difícil, **When** aparece el tablero, **Then** muestra 16 números (del 1 al 16) y exige tocarlos en orden descendente del 16 al 1.
6. **Given** una ronda de **Colores** en Difícil, **When** aparece el tablero, **Then** son 12 palabras (en vez de 8), y a mitad de la ronda (desde la palabra 7) la regla cambia a «toca lo que dice la palabra» con un aviso visible en pantalla; las tintas mantienen distinción apta para daltonismo.
7. **Given** una ronda de **Memoria**, **When** un jugador destapa dos cartas distintas, **Then** cada error suma 500 ms también en Normal; en Difícil además hay 8 pares (16 cartas con formas geométricas distintas) y el vistazo baja de 650 ms a 400 ms.
8. **Given** una ronda de **El distinto** en Difícil, **When** el jugador avanza por la partida, **Then** completa 8 tableros que crecen hasta 6×6 y reducen la diferencia de luminosidad hasta 4.
9. **Given** cualquier puntaje obtenido en Normal o Difícil dentro de los límites válidos del juego y nivel, **When** se envía al servidor, **Then** el servidor lo acepta usando el rango específico de ese juego y nivel y rechaza puntajes fuera de rango.

---

### User Story 4 - Práctica única antes de la ronda (Priority: P2)

Antes de que el anfitrión inicie la ronda, cada integrante en el lobby puede probar el juego elegido (con su nivel actual Normal o Difícil) una sola vez sin que el puntaje se guarde ni afecte el ranking ni la cuenta.

**Why this priority**: Permite que quienes no conocen un juego o quieren tantear el nivel Difícil entiendan la mecánica antes de jugarse el recargo, sin diluir la tensión de la ronda real.

**Independent Test**: Se puede verificar desde el lobby tocando «Practicar» en un juego clásico, completando la partida de prueba, comprobando que muestra un resultado marcado como práctica sin crear filas en `game_scores`, verificando que el botón queda bloqueado como práctica usada para esa misma partida/juego/nivel y comprobando que si el anfitrión inicia la ronda mientras alguien practica, la cuenta regresiva real reemplaza a la práctica.

**Acceptance Scenarios**:

1. **Given** un integrante está en el lobby con un juego clásico seleccionado y aún no ha practicado para esa combinación de ronda pendiente, juego y nivel, **When** toca «Practicar», **Then** juega una partida completa con las reglas y el nivel elegidos usando una semilla de prueba independiente, con aviso visible de que es práctica y no cuenta.
2. **Given** un integrante ya inició o completó su práctica para el juego y nivel actuales de la ronda pendiente, **When** vuelve al lobby, **Then** no puede volver a practicar ese mismo juego y nivel hasta que se juegue la ronda o el anfitrión cambie de juego o nivel.
3. **Given** un invitado está en medio de una práctica, **When** el anfitrión inicia la ronda real, **Then** la práctica se cierra automáticamente y aparece la cuenta regresiva real de la ronda.
4. **Given** el juego elegido en el lobby es Ruleta o Cara o sello, **When** cualquier integrante mira el lobby, **Then** no se ofrece el botón de práctica porque son juegos de azar sin mecánica de habilidad.

---

### User Story 5 - Landing actualizada con los 10 minijuegos y recargo en monto fijo (Priority: P3)

Quien visita la presentación de Divider (`/como-funciona`) ve la lista al día de los 10 minijuegos disponibles (los 8 clásicos con niveles Normal y Difícil más Ruleta y Cara o sello), la práctica previa y todas las modalidades de apuesta/recargo vigentes, incluido el recargo en monto fijo.

**Why this priority**: Mantiene la página de entrada alineada con las capacidades reales de la aplicación para nuevos usuarios.

**Independent Test**: Se puede verificar renderizando la pantalla `Home` y comprobando que incluye los 10 juegos por nombre, menciona Ruleta, Cara o sello, niveles Normal y Difícil, y el recargo tanto en porcentaje (5 a 20%) como en monto fijo.

**Acceptance Scenarios**:

1. **Given** un visitante abre la landing de Divider, **When** llega a la sección de minijuegos, **Then** ve los 10 minijuegos actuales (los 8 clásicos más Ruleta y Cara o sello), la opción de elegir nivel Normal o Difícil y probar antes de la ronda.
2. **Given** un visitante revisa las opciones de recargo en la landing, **When** lee las tarjetas de apuesta, **Then** encuentra tanto el recargo porcentual (5 a 20%) como el recargo en monto fijo y las reglas de Ruleta y Cara o sello.

---

### Edge Cases

- **Rondas históricas sin columna `difficulty`**: Las rondas creadas antes de esta migración tienen `difficulty = 'normal'` por defecto y siguen mostrando su ranking, tabla general y recargos sin cambios ni errores.
- **Movimiento reducido (`prefers-reduced-motion: reduce`)**: En dispositivos que piden menos animación, los últimos 3 blancos de Puntería Difícil permanecen quietos (sin desplazamiento), la transición del carrusel de dificultad dentro de la tarjeta no anima desplazamientos, y Latido grupal señala el ritmo sin escalar/mover el ícono.
- **Daltonismo**: Las tintas de Colores evitan verde-rojo y mantienen contraste suficiente entre sí y contra el fondo; la señal falsa de Reflejos usa color distinto (no rojo/verde confuso) más ícono de equis y texto explícito «Señal falsa»; Memoria usa 8 formas geométricas inconfundibles; El distinto varía solo la luminosidad de un mismo tono.
- **Puntería Difícil — expiración de blanco**: Si un blanco expira al cumplirse 1,2 s sin toque, suma un error, avanza automáticamente al siguiente blanco y, si era el último, cierra el tablero y calcula el puntaje.
- **Reflejos — múltiples adelantamientos**: Si un jugador se adelanta repetidamente (o toca la señal falsa), cada fallo suma 300 ms al puntaje final, acotado al máximo válido del nivel para que un jugador penalizado no pueda escapar del puntaje forzando «fuera de rango»; tiempos menores a 100 ms siguen rechazándose por no ser humanos.
- **Memoria — error en 1.ª vs 2.ª carta**: Solo cuenta como error (+500 ms) al destapar una segunda carta cuyo símbolo no coincide con la primera; destapar la primera carta nunca suma penalización.
- **Práctica sin filtración de tablero real**: La práctica nunca usa el identificador de una ronda real futura ni envía llamadas de guardado al servidor.
- **Seguridad y límite de peticiones**: Todas las rutas RPC de minijuegos (`create_game_round`, `submit_game_score`, `flip_round_coin`) validan RLS/pertenencia/rol en Postgres y pasan por control de límite de peticiones en la API del mismo origen.
- **Ancho de pantalla pequeño (320 px / 390 px)**: Los tableros de 4×4 (Orden Difícil, Memoria Difícil) y hasta 6×6 (El distinto Difícil), así como la transición del carrusel de dificultad dentro de la hoja modal, caben sin desborde horizontal ni vertical dentro de la vista móvil.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sistema MUST derivar de forma determinista todos los tableros, secuencias, tiempos de espera, señales falsas y objetivos de los 8 minijuegos clásicos a partir de una semilla basada en el identificador de la ronda (`round.id`), el juego y el nivel, garantizando resultados idénticos para todos los jugadores de una misma ronda.
- **FR-002**: El sistema MUST persistir el nivel de dificultad (`normal` o `dificil`, por defecto `normal`) en cada ronda de juego; para los juegos de azar (`ruleta`, `moneda`) el servidor MUST fijar siempre `normal`.
- **FR-003**: El sistema MUST sincronizar el nivel de dificultad elegido por el anfitrión en vivo en la sala de espera (`lobby`) para que todos los integrantes vean el nivel activo antes de confirmar que están listos.
- **FR-004**: El selector de juego del anfitrión MUST incluir una transición dentro de la misma tarjeta/hoja modal que lleve desde la elección de un juego clásico hacia la elección de dificultad (`Normal` o `Difícil`) usando el mismo componente de carrusel de portadas que la selección de juegos, y MUST permitir volver a elegir juego sin cerrar la hoja.
- **FR-005**: El lobby MUST mostrar un acceso directo al nivel de dificultad junto al selector de recargo para el anfitrión (deshabilitado en juegos de azar) y una insignia visible del nivel elegido para todos los integrantes; también MUST mostrarse el nivel en el juego, la cuenta regresiva y el ranking/historial cuando sea Difícil (o en el encabezado de ronda).
- **FR-006**: El lobby MUST ofrecer a cada integrante (anfitrión e invitados) un modo **Práctica** para probar el juego clásico elegido y su nivel actual una sola vez antes de iniciar la ronda, sin guardar puntajes ni afectar el ranking o los recargos, cerrándose automáticamente si el anfitrión inicia la ronda real.
- **FR-007**: En **Reflejos**, tocar antes de la señal real MUST sumar 300 ms de penalización tanto en Normal como en Difícil (sin reintento gratuito). En Difícil, la espera MUST variar de forma determinista entre 1,5 y 6,0 s y en rondas determinadas por semilla MUST mostrar una señal falsa de otro color, con símbolo y texto propios, que no cuenta como señal real y cuyo toque también suma 300 ms.
- **FR-008**: En **Pulso**, Normal MUST mantener objetivo de 5 s y ocultar el reloj a los 1,5 s. En Difícil, el objetivo MUST variar por ronda de forma determinista entre 4 y 9 segundos igual para todos los jugadores, mostrarse en pantalla y ocultar el reloj a los 0,5 s.
- **FR-009**: En **Latido grupal**, Normal MUST mantener 8 toques a ritmo constante con pulso visual. En Difícil, el ritmo MUST acelerar a mitad de la ronda, el pulso visual MUST apagarse en los últimos 3 toques, el puntaje MUST calcularse contra el calendario de tiempos acelerado, y el juego MUST seguir siendo cooperativo sin recargo.
- **FR-010**: En **Puntería**, Normal MUST mantener 10 blancos estáticos sin límite de tiempo por blanco. En Difícil, los 10 blancos MUST ser más pequeños, desaparecer si no se tocan en 1,2 s sumando un error y avanzando al siguiente blanco, y los últimos 3 blancos MUST moverse de forma determinista dentro del área de juego (salvo preferencia de movimiento reducido).
- **FR-011**: En **Orden**, Normal MUST presentar 12 números a tocar del 1 al 12. En Difícil, MUST presentar 16 números (cuadrícula 4×4) a tocar en orden descendente del 16 al 1.
- **FR-012**: En **Colores**, Normal MUST presentar 8 palabras con la regla de tocar el color de la tinta. En Difícil, MUST presentar 12 palabras y a mitad de la ronda (desde la palabra 7) cambiar la regla a «toca lo que dice la palabra» con un aviso visible en pantalla. Las tintas MUST distinguirse adecuadamente con daltonismo.
- **FR-013**: En **Memoria**, cada par fallido MUST sumar 500 ms de penalización tanto en Normal como en Difícil. Normal MUST mantener 6 pares y vistazo de 650 ms; Difícil MUST presentar 8 pares (16 cartas con 8 símbolos geométricos distintos) y reducir el vistazo a 400 ms.
- **FR-014**: En **El distinto**, Normal MUST mantener 6 tableros hasta 5×5 con diferencia mínima de 7. Difícil MUST presentar 8 tableros que escalan hasta 6×6 y bajan la diferencia de tono (luminosidad) hasta 4.
- **FR-015**: El sistema MUST definir y aplicar rangos válidos de puntaje (`min` y `max`) por juego y nivel tanto en el dominio del cliente como en la base de datos (`game_scores` y `submit_game_score`), garantizando paridad exacta entre ambos.
- **FR-016**: Todas las animaciones y movimientos nuevos (blancos móviles en Puntería, transición entre pasos de la hoja del carrusel, pulso de Latido) MUST respetar `prefers-reduced-motion: reduce`, eliminando movimiento cuando el dispositivo solicita menos animación.
- **FR-017**: La API del mismo origen y las migraciones SQL MUST mantener RLS por pertenencia a la salida en todas las tablas y aplicar límite de peticiones a las acciones de escritura de minijuegos (`create_game_round`, `submit_game_score`, `flip_round_coin`).
- **FR-018**: La página de presentación (`Home`) MUST mostrar los 10 minijuegos actuales (incluidos Ruleta y Cara o sello), la existencia de niveles Normal y Difícil con práctica previa, y el recargo opcional tanto porcentual (5 a 20%) como en monto fijo.
- **FR-019**: Todos los textos visibles MUST redactarse en español de Chile, con tuteo, mayúscula solo inicial, sin emojis ni signos de exclamación.

### Key Entities *(include if feature involves data)*

- **GameRound**: Ronda de minijuego asociada a una salida; añade el atributo `difficulty` (`normal` | `dificil`, por defecto `normal`), inmutable una vez creada la ronda, además de `id` (usado como semilla determinista), `game`, `castigo_kind`, `castigo_pct`, `castigo_amount`, `target_user_id`, `coin_choice`, `coin_result` y `player_ids`.
- **GameScore**: Puntaje individual guardado una sola vez por ronda y jugador (`score_ms`), validado contra los rangos `min`/`max` correspondientes al par `(game, difficulty)` de la ronda.
- **LobbyDraft**: Configuración temporal sincronizada en vivo en la sala de espera (`game`, `difficulty`, `kind`, `pct`, `amount`, `target`, `ts`), usada para que todos los jugadores vean el juego, el nivel y el recargo antes de partir.
- **SeededRoundConfig**: Configuración determinista derivada de `(seed, game, difficulty)` sin estado compartido ni red, que produce el mismo tablero, secuencia, objetivo o calendario de tiempos en cualquier dispositivo.
- **PracticeAttempt**: Estado efímero local de un intento único de práctica por `(billId, readyKey, game, difficulty)`, que nunca se envía al servidor.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Dos ejecuciones independientes del generador con la misma semilla de ronda producen tableros, objetivos y secuencias 100% idénticos en los 8 minijuegos clásicos, tanto en Normal como en Difícil, verificado por pruebas automatizadas.
- **SC-002**: El 100% de las reglas de puntaje y límites `min`/`max` por `(game, difficulty)` coinciden entre la validación del cliente y la migración SQL, y están cubiertos por pruebas unitarias dedicadas.
- **SC-003**: Un anfitrión puede elegir un juego clásico y su nivel Difícil mediante la transición dentro de la misma tarjeta en menos de 4 interacciones, y un invitado conectado ve el nivel actualizado en su sala antes de confirmar listo.
- **SC-004**: Todos los tableros en Normal y Difícil (incluidos 4×4 de Orden/Memoria y 6×6 de El distinto) y el carrusel de dificultad renderizan sin desborde horizontal ni vertical en vistas móviles desde 320 px de ancho.
- **SC-005**: Un jugador puede completar una práctica de un juego clásico antes de la ronda sin crear registros de puntaje en el servidor y queda impedido de repetirla para el mismo juego y nivel hasta cambiar de configuración o iniciar una nueva ronda.
- **SC-006**: La suite completa de verificación (`npm run check`) y las pruebas de extremo a extremo (`npm run test:e2e`), incluyendo pruebas específicas de dificultad, semillas, práctica y landing actualizada, pasan en verde al 100%.

## Assumptions

- **Semilla determinista**: Usar `round.id` (UUID generado por Postgres al crear la ronda) combinado con `game` y `difficulty` mediante un PRNG determinista de 32 bits puro en TypeScript (sin dependencias externas) es suficiente y uniforme para generar los tableros sin almacenar blobs extra en la base de datos.
- **Pulso Difícil**: Elegir objetivos deterministas entre 4,0 s y 9,0 s en pasos de 0,5 s (11 valores posibles: `4,0` a `9,0 s`) da variedad clara y fácil de leer para los jugadores.
- **Latido grupal Difícil**: Mantener 8 toques totales, con los primeros 4 pulsos a 600 ms y los últimos 4 acelerados a 420 ms, apagando el pulso visual en los últimos 3 toques (toques 6, 7 y 8), ofrece una aceleración clara y evaluable con precisión.
- **Reflejos Difícil (señal falsa)**: Con probabilidad determinista del 65% por intento se incluye una señal falsa entre 700 ms y el momento real (dejando al menos 900 ms antes de la señal verde real), visible durante 650 ms con color índigo `#4b4cf0`, ícono de equis y texto «Señal falsa».
- **Práctica «una vez»**: El límite de una práctica por persona se acota a cada combinación de `(salida, ronda pendiente, juego, nivel)` en almacenamiento de sesión del navegador: si el anfitrión cambia de juego o de nivel, o tras jugarse una ronda, cada integrante dispone nuevamente de un intento de práctica para el nuevo desafío.
- **Límite de peticiones**: Incorporar una acción `'game'` (60 intentos por minuto por sujeto) en `take_guest_rate_limit` aplicada a `create_game_round`, `submit_game_score` y `flip_round_coin` protege los endpoints de escritura de minijuegos sin interferir con partidas normales ni pruebas E2E.
