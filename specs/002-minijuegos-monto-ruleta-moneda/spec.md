# Feature Specification: Monto fijo de recargo, ruleta y cara o sello en minijuegos

**Feature Branch**: `feat/minijuegos-monto-ruleta-moneda`  
**Created**: 2026-12-30  
**Status**: Clarified  
**Input**: User description: "vamos a hacer el siguiente cambio a los minijuegos: podrías ponerle también que se pueda elegir monto fijo en lugar de porcentaje, una ruleta donde uno no paga, y un cara o sello donde no pagas o pagas doble"

## Clarifications

### Session 2026-12-30

- Q: En «Cara o sello» (no pagas o pagas doble), ¿qué mecánica prefieres para la ronda? → A: Un solo jugador se la juega contra el grupo (gana = paga `$0` y el resto cubre su parte; pierde = paga doble y el resto recibe el descuento), pero toda la sala igual debe dar «Estoy listo» para confirmar que está de acuerdo y todos observan el lanzamiento en vivo.
- Q: En «Ruleta» (uno no paga), ¿cómo se reparte la parte de quien ganó entre los demás? → A: En partes iguales entre los demás jugadores de la ronda, incluyendo consumo y propina para que quien gana quede en `$0`.
- Q: En el recargo con monto fijo, si dos o más personas empatan en el último lugar, ¿cómo se aplica? → A: Se dividen el monto fijo en partes iguales entre los empatados en el último lugar.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Recargo con monto fijo además de porcentaje (Priority: P1)

Cuando el anfitrión configura una ronda de un minijuego con ranking (Reflejos, Pulso, Puntería, Orden, Colores, Memoria o El distinto), puede elegir que el castigo al último lugar sea un **porcentaje** de su consumo (5%, 10%, 15% o 20%) o bien un **monto fijo** en la moneda de la salida (con atajos rápidos y opción de monto libre, por ejemplo `$2.000` o `$5.000`), y los demás jugadores se reparten ese recargo como descuento sin alterar nunca el total de la salida.

**Why this priority**: Amplía directamente la mecánica existente de todos los minijuegos competitivos con el menor riesgo y permite acuerdos rápidos en salida («el último pone $5.000») sin tener que calcular porcentajes.

**Independent Test**: Se puede verificar creando una salida con al menos dos integrantes, eligiendo un juego con ranking y configurando un recargo en monto fijo en el lobby; al completarse la ronda, el último lugar recibe exactamente ese recargo (o dividido si empatan varios en el último lugar, y topado a lo absorbible por los demás) y el resumen previo y posterior al cierre muestra el ajuste exacto conservando el total de la salida.

**Acceptance Scenarios**:

1. **Given** el anfitrión está en el lobby con un minijuego competitivo seleccionado, **When** abre el selector de recargo y elige recargo con monto fijo, **Then** puede seleccionar un monto sugerido o ingresar un monto entero positivo en la moneda de la salida y tanto el lobby del anfitrión como el de los invitados muestran ese monto fijo en vivo.
2. **Given** una ronda competitiva configurada con recargo de monto fijo (por ejemplo `$3.000`) que termina con un único último lugar y dos ganadores con saldo suficiente, **When** se calcula el resultado de la ronda y el resumen de la salida, **Then** el último lugar suma `$3.000`, los otros dos reciben `$1.500` de descuento cada uno y la suma total de la salida no cambia.
3. **Given** una ronda con recargo de monto fijo cuyo valor excede la suma de los montos a pagar (consumo más propina) de los demás jugadores, **When** se calcula el ajuste, **Then** ningún jugador queda con saldo negativo y el recargo efectivo cobrado al último se limita exactamente a lo que los demás pueden absorber como descuento.
4. **Given** una ronda con recargo de monto fijo (por ejemplo `$3.000`) donde dos jugadores empatan en el último lugar y hay al menos otro jugador por encima, **When** se calcula el ajuste, **Then** el monto fijo se divide en partes iguales entre quienes empataron en último lugar (`$1.500` cada uno, repartiendo pesos sobrantes de forma determinista si es impar) y el total recaudado se descuenta en partes iguales entre los demás jugadores.
5. **Given** el anfitrión cambia entre modo porcentaje, modo monto fijo o sin recargo, **When** inicia la ronda, **Then** la ronda persiste únicamente el modo elegido y las rondas anteriores mantienen su configuración original intacta.

---

### User Story 2 - Minijuego «Ruleta» donde uno no paga (Priority: P1)

Cuando un grupo de al menos dos personas en el lobby elige el minijuego **Ruleta**, todos confirman «Estoy listo» y ven la misma ruleta con los nombres de quienes participan en la ronda girar y detenerse en exactamente la misma persona ganadora. Esa persona no paga nada de su parte de la salida (`$0`, cubriendo consumo más propina) y ese monto se reparte en partes iguales entre los demás participantes de la ronda, conservando siempre el total de la salida.

**Why this priority**: Es una de las dinámicas más buscadas en salidas grupales y agrega el primer juego de azar grupal sincronizado entre todos los teléfonos.

**Independent Test**: Se puede verificar con dos o más integrantes en el lobby eligiendo «Ruleta» e iniciando la ronda: todos los teléfonos muestran la animación de la ruleta cayendo en el mismo ganador, el resultado queda guardado de forma persistente y el resumen/cierre de la salida refleja `$0` para el ganador y el aumento en partes iguales en los demás participantes sin cambiar el total.

**Acceptance Scenarios**:

1. **Given** el anfitrión está en el lobby con al menos dos personas conectadas y selecciona «Ruleta» en el selector de juegos, **When** todos están listos y el anfitrión inicia la ronda, **Then** el servidor determina de forma única, uniforme e inmutable a un participante ganador entre los jugadores de la ronda y todos los teléfonos ven la ruleta girar y detenerse en esa misma persona.
2. **Given** una ronda de «Ruleta» completada con tres participantes donde la persona ganadora debe `$11.000` (por ejemplo `$10.000` de consumo + `$1.000` de propina), **When** se muestran el resultado y el resumen de la salida, **Then** la persona ganadora pasa a pagar `$0` y los otros dos participantes suman `$5.500` cada uno, manteniendo intacto el total de la salida.
3. **Given** hay solo una persona conectada en el lobby y tiene «Ruleta» seleccionada, **When** intenta iniciar la ronda, **Then** el sistema indica que se necesitan al menos dos personas en la sala y deshabilita el botón de inicio.
4. **Given** un participante recarga la página o entra desde el ranking después de iniciada la ronda de «Ruleta», **When** vuelve a ver la ronda, **Then** ve exactamente el mismo ganador guardado sin volver a sortear.

---

### User Story 3 - Minijuego «Cara o sello» donde no pagas o pagas doble (Priority: P1)

Cuando un grupo de al menos dos personas en el lobby elige el minijuego **Cara o sello**, el anfitrión selecciona qué participante conectado en la sala se la juega contra el grupo y toda la sala ve esa elección en vivo antes de presionar «Estoy listo» en señal de acuerdo. Al iniciar la ronda, el jugador elegido escoge Cara o Sello y lanza la moneda mientras todos los demás observan en vivo: si acierta, no paga nada (`$0`, consumo más propina) y los demás se reparten su parte en partes iguales; si falla, paga el doble (`2×` su consumo más propina) y ese monto extra se reparte en partes iguales como descuento entre los demás (topado a lo que puedan absorber sin quedar negativos).

**Why this priority**: Completa la dupla de juegos de azar pedidos por el usuario con una mecánica social clara donde todo el grupo consiente en el lobby y observa la definición en vivo.

**Independent Test**: Se puede verificar con dos o más integrantes en el lobby eligiendo «Cara o sello» y designando al jugador que se la juega; todos marcan «Estoy listo», el jugador designado elige Cara o Sello mientras el resto observa en vivo, la moneda se resuelve de forma inmutable en el servidor y el resumen/cierre muestra `$0` (si ganó) o `2×` (si perdió, topado al saldo absorbible del resto) conservando el total exacto de la salida.

**Acceptance Scenarios**:

1. **Given** el anfitrión selecciona «Cara o sello» en el lobby con al menos dos personas conectadas, **When** elige qué participante en sala se la juega, **Then** todos los dispositivos en el lobby ven en vivo quién se la juega antes de confirmar «Estoy listo» para expresar su acuerdo.
2. **Given** todos los participantes presentes en la sala marcaron «Estoy listo» y el anfitrión inició la ronda de «Cara o sello», **When** se abre la pantalla del juego, **Then** únicamente el jugador designado ve los botones para elegir «Cara» o «Sello» y lanzar la moneda, mientras los demás participantes ven una vista de espera observando el lanzamiento en vivo.
3. **Given** el jugador designado elige «Cara» o «Sello» y lanza la moneda, **When** el servidor resuelve el lanzamiento y acierta, **Then** todos los dispositivos ven la moneda caer en el lado elegido, el resultado muestra que ese jugador no paga (`$0`, incluyendo consumo y propina) y su monto se reparte en partes iguales entre los demás jugadores de la ronda.
4. **Given** el jugador designado elige «Cara» o «Sello» y lanza la moneda, **When** el servidor resuelve el lanzamiento y falla, **Then** todos los dispositivos ven la moneda caer en el lado contrario, el jugador designado paga el doble de su consumo más propina (o hasta el máximo absorbible por los demás sin dejar a nadie en negativo) y ese extra se descuenta en partes iguales entre los demás jugadores de la ronda.
5. **Given** hay solo una persona conectada en el lobby y tiene «Cara o sello» seleccionada, **When** intenta iniciar la ronda, **Then** el sistema indica que se necesitan al menos dos personas en la sala y deshabilita el botón de inicio.
6. **Given** el jugador designado ya lanzó la moneda y alguien recarga la página o vuelve a abrir la ronda, **When** consulta la pantalla del juego o el ranking, **Then** el lanzamiento no se puede repetir y todos ven exactamente la misma elección, el mismo lado resultante y el mismo ajuste en la cuenta.

---

### User Story 4 - Integración coherente en historial, ranking, resumen y cierre (Priority: P2)

Todas las rondas —competitivas con recargo porcentual o monto fijo, cooperativas y las nuevas rondas de azar («Ruleta» y «Cara o sello»)— conviven en el historial de rondas, la vista de resultados, el desglose de cada persona en el Resumen, el diálogo de confirmación de cierre y la regla vigente de «solo aplica la última ronda terminada antes del cierre».

**Why this priority**: Si los nuevos juegos o el recargo fijo no se reflejan con claridad en el historial, resumen y cierre, los integrantes no pueden entender por qué cambió su monto a pagar.

**Independent Test**: Se puede verificar jugando una ronda competitiva con recargo fijo, luego una Ruleta y luego un Cara o sello en la misma salida: el historial muestra cada ronda con su resumen propio, solo la última ronda terminada mueve los montos en Resumen y el cierre guarda exactamente los mismos montos que todos veían antes de cerrar.

**Acceptance Scenarios**:

1. **Given** una salida con rondas mezcladas (competitivas con porcentaje o monto fijo, Ruleta y Cara o sello), **When** cualquier integrante abre el historial de rondas o la tabla general, **Then** cada ronda muestra su resultado en su propio formato (milisegundos en juegos de habilidad, ganador que no paga en Ruleta, retador y resultado de moneda en Cara o sello) sin mostrar «ms» falsos ni alterar promedios de milisegundos de juegos de habilidad.
2. **Given** una ronda terminada de recargo fijo, Ruleta o Cara o sello, **When** cualquier integrante revisa el Resumen o el diálogo de confirmación de cierre, **Then** el desglose por persona muestra consumo, propina y el recargo o descuento resultante del juego, y el cierre guarda exactamente esos mismos montos.
3. **Given** una ronda de «Cara o sello» iniciada donde el jugador designado aún no ha lanzado la moneda, **When** alguien consulta el Resumen antes de que se lance, **Then** esa ronda se considera en curso (no terminada) y no reemplaza el efecto de una ronda anterior ya completada hasta que se resuelva el lanzamiento.
4. **Given** la salida ya fue cerrada, **When** alguien consulta el ranking o el historial, **Then** las rondas posteriores al cierre no alteran los montos guardados y las rondas anteriores se muestran igual para integrantes y visitas con acceso de solo lectura.

---

### Edge Cases

- **Menos de 2 jugadores en sala para juegos de azar**: «Ruleta» y «Cara o sello» requieren al menos 2 jugadores presentes en la sala al iniciar; si alguien se desconecta antes de iniciar y queda solo el anfitrión, el botón de inicio se deshabilita con un mensaje claro.
- **Jugador elegido en «Cara o sello» sale de la sala antes de iniciar**: Si la persona seleccionada para jugársela se desconecta de la sala antes de pulsar iniciar, la selección vuelve automáticamente a un jugador presente en la sala (por ejemplo el anfitrión) y el servidor valida que el retador pertenezca a `player_ids` al crear la ronda.
- **Integrantes con monto `$0` (sin ítems reclamados aún)**: Si el ganador de Ruleta o el retador de Cara o sello tiene monto `$0`, el ajuste resultante es `$0` y no genera errores ni divisiones por cero; cuando esa persona reclama sus ítems después (con la salida aún abierta), el cálculo se actualiza automáticamente en Resumen antes del cierre.
- **Pesos sobrantes en repartos impares**: Cuando un monto fijo (dividido entre empatados o descontado al resto), la parte del ganador de Ruleta o el ajuste de Cara o sello no se divide exacto, los pesos sobrantes se reparten de forma determinista para que la suma de montos finales de todos los integrantes coincida al peso exacto con el total de la salida (consumo más propina).
- **Retador de «Cara o sello» pierde pero su consumo supera lo que deben todos los demás juntos**: Los demás quedan con `$0` (nunca negativos) y el retador paga exactamente su monto más la suma que los demás pudieron descontar (es decir, el total de la salida, sin sobrepasar el 100% de la cuenta ni dejar saldos negativos).
- **Última ronda terminada manda**: Igual que hoy, si se juega una ronda nueva y termina (por ejemplo una ronda sin recargo o un Latido grupal), reemplaza el efecto de la ronda anterior; una ronda nueva sin terminar (incluyendo un «Cara o sello» donde aún no se lanza la moneda) no anula la última terminada.
- **Monto fijo igual a `$0` o fuera de límite**: Un monto fijo debe ser un entero mayor que `0` y menor o igual a `MAX_AMOUNT` (`100.000.000`); valores vacíos o inválidos no permiten guardar/iniciar una ronda con recargo fijo.
- **Selector de recargo en juegos de azar**: Cuando el anfitrión elige «Ruleta» o «Cara o sello», el selector de recargo al último no aplica porque estos juegos ya definen su propio efecto en la cuenta; el lobby informa el efecto de forma clara («Uno no paga» / «[Nombre] no paga o paga doble»).
- **Doble envío o reconexión al lanzar la moneda**: El lanzamiento de moneda en «Cara o sello» es idempotente en el servidor: una vez resuelto para la ronda, cualquier reintento devuelve el mismo resultado guardado sin volver a lanzar.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sistema DEBE permitir al anfitrión configurar el recargo de cualquier juego competitivo (con ranking) en tres modos: sin recargo (`none`), recargo por porcentaje (`recargo`: 5%, 10%, 15% o 20% sobre el consumo del último) o recargo por monto fijo (`monto`: entero positivo en la moneda de la salida, con sugerencias rápidas y campo libre).
- **FR-002**: El sistema DEBE sincronizar en vivo en la sala de espera (lobby) el modo y valor de recargo elegido por el anfitrión (porcentaje o monto fijo), así como el jugador designado para «Cara o sello», para que todos los integrantes vean exactamente qué se juega antes de confirmar «Estoy listo».
- **FR-003**: El sistema DEBE persistir el modo y monto del recargo en cada ronda creada y validar en servidor y cliente que, cuando el modo es monto fijo (`monto`), el monto sea un entero entre `1` y `100.000.000`.
- **FR-004**: Al calcular un recargo por monto fijo (`monto`), el sistema DEBE limitar el recargo efectivo a la capacidad total de descuento (consumo más propina) de los demás jugadores de la ronda, dividir ese recargo en partes iguales entre quienes empaten en el último lugar (con reparto determinista de pesos sobrantes) y distribuirlo en partes iguales como descuento entre los demás jugadores sin dejar montos negativos ni cambiar el total de la salida.
- **FR-005**: El sistema DEBE incorporar el minijuego **Ruleta** (`ruleta`) dentro de una sección propia **«Para los más valientes»** en el carrusel de selección de juegos, con portada, paleta de colores, instrucciones y textos en español de Chile (tuteo, mayúscula solo inicial, sin emojis ni exclamaciones).
- **FR-006**: Al iniciar una ronda de **Ruleta**, el sistema DEBE exigir al menos 2 participantes presentes en la sala (`player_ids`) y sortear en el servidor de manera uniforme, persistente e inmutable exactamente a 1 participante ganador, de modo que todos los dispositivos reciban el mismo ganador.
- **FR-007**: La pantalla de juego de **Ruleta** DEBE mostrar una animación de ruleta con los participantes de la ronda que gira y se detiene en el ganador determinado para esa ronda, y luego permite pasar a ver el resultado y el resumen.
- **FR-008**: En una ronda de **Ruleta**, el sistema DEBE ajustar la cuenta para que el ganador pague `$0` (descontando su consumo más su propina) y ese monto se distribuya en partes iguales entre los demás participantes de la ronda (con reparto determinista de pesos sobrantes), conservando el total exacto de la salida.
- **FR-009**: El sistema DEBE incorporar el minijuego **Cara o sello** (`moneda`) junto a **Ruleta** dentro de la sección **«Para los más valientes»** del carrusel de selección de juegos, con portada, paleta de colores, instrucciones y textos en español de Chile.
- **FR-010**: Cuando el juego seleccionado en el lobby es **Cara o sello**, el anfitrión DEBE poder elegir qué participante conectado en la sala se la juega contra el grupo; todos los participantes conectados en sala siguen debiendo marcar «Estoy listo» para confirmar su acuerdo antes de que el anfitrión pueda iniciar, y el servidor DEBE exigir al menos 2 participantes y que el jugador elegido pertenezca a los participantes de la ronda.
- **FR-011**: En la pantalla de juego de **Cara o sello**, únicamente el jugador elegido DEBE poder escoger «Cara» o «Sello» y lanzar la moneda mediante una operación en servidor que determina el resultado de forma aleatoria, persistente e idempotente; los demás participantes ven en vivo la espera y luego la misma animación de moneda y resultado.
- **FR-012**: En una ronda resuelta de **Cara o sello**, el sistema DEBE ajustar la cuenta sobre el monto total de cada participante (consumo más propina): si el retador acierta, paga `$0` y su monto se reparte en partes iguales entre los demás participantes de la ronda; si falla, paga un recargo igual a su monto (total `2×`, topado a la suma de montos totales de los demás para evitar negativos) que se reparte en partes iguales como descuento entre los demás participantes, conservando siempre el total exacto de la salida.
- **FR-013**: El sistema DEBE deshabilitar el selector de recargo al último cuando el juego elegido sea «Latido grupal», «Ruleta» o «Cara o sello», mostrando en el lobby el efecto propio de cada juego de azar («Uno no paga» o «[Nombre] no paga o paga doble»).
- **FR-014**: El sistema DEBE mostrar correctamente las rondas con recargo fijo, «Ruleta» y «Cara o sello» en el historial de rondas, la vista de resultados/ranking, el desglose por integrante en el Resumen y el diálogo de confirmación de cierre, manteniendo la regla de que solo la última ronda completada antes del cierre afecta los montos finales y excluyendo las rondas de azar del promedio de milisegundos en la tabla general.
- **FR-015**: Todos los cálculos de ajustes por recargo porcentual, recargo fijo, «Ruleta» y «Cara o sello» DEBEN ser funciones puras en dominio verificadas con pruebas automatizadas, garantizando la invariante matemática: la suma de montos finales de todos los integrantes coincide al peso exacto con el total de consumo más propina de la salida y todo monto final es mayor o igual a `0`.

### Key Entities

- **Ronda de juego (`GameRound`)**: Partida asociada a una salida; registra el juego (`reflejos`, `pulso`, `latido`, `punteria`, `orden`, `colores`, `memoria`, `distinto`, `ruleta`, `moneda`), el tipo de castigo (`none`, `recargo`, `monto`), el porcentaje (`castigo_pct`), el monto fijo opcional (`castigo_amount`), la lista de participantes en sala al iniciar (`player_ids`) y los campos de resultado de azar (`target_user_id` para ganador de Ruleta o retador de Cara o sello, `coin_choice` y `coin_result` para Cara o sello).
- **Puntaje de ronda (`GameScore`)**: Registro inmutable del tiempo en milisegundos de un participante en juegos de habilidad o ritmo (no se usa para «Ruleta» ni «Cara o sello»).
- **Ajuste de cuenta por ronda (`RoundSurcharge` / ajuste de ronda)**: Resultado determinista calculado para una ronda completada que especifica cuánto recargo (`extra`) paga cada aportante y cuánto descuento (`discount`) recibe cada beneficiario, con suma de extras igual a suma de descuentos y sin dejar saldos negativos.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: En el 100% de las combinaciones válidas de montos, propinas, empates, participantes y rondas (recargo porcentual, recargo fijo, Ruleta y Cara o sello), la suma de los montos finales de todos los integrantes coincide al peso exacto con el total de consumo más propina de la salida y ningún integrante tiene monto negativo.
- **SC-002**: El anfitrión puede configurar un recargo en monto fijo o elegir quién se la juega en «Cara o sello» en menos de 10 segundos en el lobby, y todos los dispositivos conectados reflejan el cambio en vivo antes de confirmar «Estoy listo».
- **SC-003**: El 100% de los dispositivos conectados a una misma ronda de «Ruleta» o «Cara o sello» muestran exactamente el mismo ganador o resultado de moneda tras la animación y después de recargar la página.
- **SC-004**: Los dos nuevos juegos («Ruleta» y «Cara o sello») y el recargo por monto fijo cuentan con pruebas unitarias de dominio y pruebas end-to-end que validan el flujo completo desde el lobby hasta el cierre de la salida con montos idénticos en todos los dispositivos.

## Assumptions

- Las monedas y el formato monetario siguen las reglas ya existentes de la salida (enteros sin decimales con `money()` y límite `MAX_AMOUNT = 100.000.000`).
- Las rondas ya existentes en bases de datos previas siguen funcionando sin cambios (compatibilidad hacia atrás en `game_rounds`, `game_scores` y `lobby_presence`).
- Los nuevos juegos se incorporan al mismo carrusel (`CoverFlow`) del lobby, ampliando el catálogo de 8 a 10 minijuegos.
- Las rondas de «Ruleta» y «Cara o sello» respetan la regla existente de elegibilidad: participan solo quienes ya eran integrantes y estaban presentes en la sala (`player_ids`) al iniciarse la ronda.
- Una ronda de «Ruleta» nace ya resuelta en el servidor (su ganador queda fijado al iniciarla), mientras que una ronda de «Cara o sello» pasa a estar completada en el instante en que el jugador designado ejecuta su lanzamiento de moneda.
- En el cálculo de recargo porcentual (`castigo_kind = 'recargo'`), se mantiene exactamente el comportamiento actual (porcentaje sobre el consumo del último, y en empate cada empatado paga su porcentaje) para no romper expectativas ni pruebas existentes.
