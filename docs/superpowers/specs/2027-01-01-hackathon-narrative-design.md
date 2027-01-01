# Diseño narrativo general de Divider para el hackathon

Fecha: 2027-01-01
Estado: propuesto para aprobación

Este documento define la historia y los mensajes con los que presentamos Divider. No entra en el guion escena por escena, los tiempos ni las herramientas de producción: eso se resuelve en el plan de trabajo.

## 1. Idea central

**La cuenta no debería ser el centro de la salida.**

La salida pertenece a quienes la viven: la conversación, la sobremesa, el grupo. La cuenta es un trámite que a veces se come ese espacio. Divider convierte la memoria dispersa de una salida en una cuenta clara y compartida para que la cuenta vuelva a ser un detalle y la salida vuelva a ser de las personas.

Sirve para dividir los gastos de una salida de amigos, familia o compañeros de trabajo: cada persona marca lo que consumió, ve cuánto debe y a quién transferir, y el grupo cierra el tema sin que la cuenta interrumpa la conversación.

La salida se pierde de dos formas. Una, en la mesa: alguien saca la cuenta a mitad de la conversación y la vibra se corta. Otra, al día siguiente: en WhatsApp hay que reconstruir qué consumió cada persona en cada pago. En ambos casos hay algo más profundo: **siempre es la misma persona la que termina llevando las cuentas del grupo**. Divider le quita ese rol a medias y lo reparte entre todos.

La frase de marca, ya presente en el producto, es la que ordena todo: **«La boleta es de todos»**.

## 2. La historia real que originó Divider

El equipo vivió una salida con amigos en la que hubo varios pagos durante la noche. Al día siguiente, en WhatsApp, el grupo dedicó casi una hora a levantar qué había consumido cada persona en cada pago. El problema no era la aritmética: se había perdido el registro compartido de la noche y había que reconstruirlo entre todos.

Esa es la escena real que originó el producto y el punto de partida de la narrativa. La escena es de una noche, pero el problema no es solo nocturno: se repite en un almuerzo, un asado, un viaje, un regalo grupal o la casa compartida. Se complementa con los otros dos roces que cualquier grupo reconoce: la conversación que se corta en la mesa para sacar cuentas y la carga que cae siempre sobre la misma persona, la que organiza, calcula y cobra. Divider no nace para hacer sumas más rápido, sino para que nadie tenga que hacer de contador del grupo.

El origen de los juegos es igual de concreto. En las salidas del grupo faltaba algo para jugar y algo que perder más allá de los castigos clásicos de una salida. De ahí nace la idea de entregar juegos divertidos con una apuesta real y justa: un recargo que se reparte dentro de la misma cuenta, sin cambiar el total. Los juegos no son un adorno ni una app aparte; son la sazón que el grupo ya estaba buscando.

## 3. Arco narrativo general

La presentación de la app sigue tres actos, en este orden:

1. **La salida interrumpida.** Dos escenas que conviven: en la mesa, alguien tiene que parar la conversación para dividir lo que va de la salida; después, en WhatsApp, reconstruir cada pago se lleva casi una hora. Y en las dos escenas aparece la misma persona: la que siempre lleva la cuenta del grupo. Se muestra el costo real: tiempo, fricción y una conversación que no debería ser el final de la salida.
2. **Divider entra en escena.** La app toma el relevo: una salida con varias boletas y varios pagadores, cada persona marca lo suyo, el total queda claro, la propina y las transferencias se ordenan, el resumen se comparte y la salida se cierra. El anfitrión solo fotografía y comparte; nadie tiene que ser el contador ni perseguir a los demás. Después de que la cuenta está clara, el grupo puede jugar una ronda para repartir un recargo real sin cambiar el total: la sobremesa también forma parte del diseño.
3. **La salida recuperada.** La salida termina como debía terminar: conversando y jugando, con las cuentas cerradas y sin deudas confusas. La persona que siempre hacía las cuentas también puede disfrutar. Divider hizo su trabajo y se aparta: el protagonista vuelve a ser el grupo. Cierre con «La boleta es de todos».

Todo lo que mostramos de Divider debe poder ubicarse dentro de este arco. Si un dato o una función no aporta a alguno de los tres actos, no va en la presentación principal.

## 4. Cómo presentamos la app

### El mensaje en una frase

Divider divide los gastos de una salida de amigos, familia o pega: todos marcan lo suyo, ven cuánto deben y a quién transferir, y la salida no se pierde ni en la mesa ni en una hora de WhatsApp al día siguiente.

### Para quién y cuándo

- Grupos que salen seguido: amigos, familia, compañeros de trabajo.
- Salidas con varios pagos o boletas: comidas, asados, viajes, regalos grupales, panoramas, la casa compartida o la pega.
- Especialmente, la persona que siempre termina organizando la cuenta y cobrando: esa persona también debería poder disfrutar la salida.
- El contexto chileno importa en lo cotidiano: propina sugerida, descuentos sobre el subtotal y transferencias con datos bancarios que llegan por mensaje.

### Qué prometemos

- Recuperar la salida: que la conversación no se corte en la mesa y que no haya que reconstruir las cuentas al día siguiente.
- Sacarle de encima la carga de llevar las cuentas a quien siempre termina haciéndolo.
- Sacar la cuenta del centro de la salida: Divider hace su trabajo y se aparta.
- Claridad y justicia sin registro ni contraseñas.
- Confianza en los montos y privacidad en los datos.

### Qué no es Divider

- No es un banco ni procesa pagos.
- No es una app de gastos para empresas.
- No es solo una calculadora: el problema de fondo es el registro compartido de lo que consumió cada persona en cada pago.
- No es el centro de la salida: es una ayuda que se usa y se olvida para que la salida siga siendo de las personas.
- No es solo una app de juegos: los juegos son la sazón de la salida, no el propósito principal.

## 5. Papel narrativo de cada parte de la app

Cada función existe para resolver un momento de la historia. Así la presentamos:

| Parte de la app | Qué significa en la historia | Cómo se presenta |
|---|---|---|
| Foto de la boleta y lectura con Bedrock | Pasar del papel a un registro compartido sin transcribir a mano | Se muestra una boleta real; el modelo **solo transcribe** y el código valida que ítems − descuentos = total; si algo no calza, se revisa y se ajusta a mano |
| Varias boletas y varios pagadores en una salida | La salida tuvo varios pagos; todos deben mirar la misma cuenta consolidada | Se muestran dos o más pagos en la misma salida, cada uno con quién pagó, sumando a un solo monto por persona |
| Ítems por persona, unidades y división en partes iguales | Justicia y memoria: cada uno se hace cargo de lo suyo y lo compartido se reparte parejo | Los invitados entran con QR o código, sin registrarse, y los montos se actualizan en vivo |
| El anfitrión y el reparto de la carga | Quien siempre organiza no tiene que calcular ni perseguir a nadie | El anfitrión solo fotografía la boleta y comparte el link; cada uno marca lo suyo y la app suma, reparte y arma el resumen |
| Propina y descuentos | La boleta chilena real no siempre es aritmética limpia | Se explica con naturalidad como parte de la revisión de la boleta |
| Cierre, transferencias, datos bancarios y resumen para WhatsApp | Es el reemplazo directo de la hora perdida en WhatsApp | Se muestra el resumen compartible, el dato bancario opcional y la marca de «Ya pagué» en vivo |
| Grupos recurrentes | El problema se repite en cada salida del mismo grupo | Se menciona como continuidad del hábito; no es el gancho principal |
| Minijuegos | La sazón de la salida: el grupo ya quería jugar y tener algo que perder; cuando la cuenta está clara, el juego convierte la decisión de quién paga el extra en un ritual divertido | Se muestran después del flujo de cuentas; el dinero se mueve entre integrantes y el total se conserva. Se distinguen las dos familias: los clásicos con recargo (porcentaje o monto fijo, desafío determinista por semilla y puntajes válidos solo para quienes estaban en la salida al iniciar la ronda; Latido grupal es cooperativo y sin recargo) y los juegos de azar sin ranking (Ruleta deja a una persona sorteada sin pagar su parte y el resto la absorbe; Cara o sello deja libre a quien acierta o le hace pagar doble si falla) |
| Privacidad y retención | Cuidar los datos es parte de la confianza que pide el grupo | Se menciona que no hay registro, que los datos bancarios se borran cuando todos marcan que pagaron o a los 7 días del cierre, que las fotos se borran a los 7 días y la salida a los 30 días |
| Modo demo e interfaz ES/EN | Probar sin fricción y entender la app sin barrera de idioma | Se muestra «Probar sin boleta» como la forma más rápida de recorrer el flujo; la UI en español aporta autenticidad y el toggle ES/EN muestra el alcance |
| Amplify Gen 3, S3, Bedrock, Postgres con RLS, CloudWatch EMF y la skill de Amplify en el AWS Agent Toolkit | La razón por la que la app es confiable, segura y barata de operar | Se presenta como respaldo de ingeniería y prueba de requisitos, no como apertura de la historia |

## 6. Momentos que sostienen la historia

- **El «aha» principal:** «No éramos malos para las cuentas; habíamos perdido el registro de quién consumió qué en cada pago, y encima la cuenta siempre terminaba cayendo en la misma persona». El problema es de memoria, coordinación y carga compartida, no de matemática.
- **El «aha» técnico:** «El modelo solo transcribe y el código valida; la persona revisa». Bedrock lee la boleta, pero las cuentas se deciden en código testeable y la última palabra la tiene quien paga.
- **La honestidad sobre la boleta real:** el OCR no siempre acierta. Eso no se esconde: se cuenta como la razón por la que existe un paso de revisión y edición.
- **El giro de los juegos:** nace de una carencia del grupo: en las salidas faltaba algo para jugar y algo que perder más allá de los castigos clásicos. Divider lo resuelve con juegos divertidos y una apuesta real y justa en la misma cuenta: cuando la cuenta ya está clara, el grupo juega una ronda y reparte un recargo sin cambiar el total. Es la sobremesa y la sazón convertidas en parte del producto, no una app aparte.
- **El cierre:** la salida original, ahora con el tiempo libre y las cuentas cerradas; el protagonismo vuelve al grupo y la app se aparta. «La boleta es de todos».
- **El alivio de quien siempre lleva la cuenta:** esa persona deja de ser la calculadora y la cobradora del grupo; la app y cada integrante comparten el trabajo.

## 7. Cómo se adapta a cada pieza de entrega

| Pieza | Qué parte del arco muestra | Tono |
|---|---|---|
| Video demo (menos de 3 minutos) | El arco completo: historia de la hora perdida, cómo funciona la app con los juegos como sobremesa y sazón, el respaldo técnico y el cierre emotivo | Visual, cercano, con la interfaz real como protagonista y la URL en vivo al final |
| Artículo (500+ palabras) | La misma historia con más profundidad y las secciones que exige el hackathon: problema, por qué importa, qué construimos, los juegos como sobremesa y sazón, momento «aha», recurso de comunidad, aprendizajes y costo real de mantenerlo | Primera persona, honesto y concreto |
| Ficha de Builder Center y README | La frase de apertura, la promesa en dos líneas, el enlace a la app y al repo, y la prueba de la skill de Amplify | Breve y directo |
| Landing y modo demo | Ya comparten el mensaje «La boleta es de todos»; la presentación mantiene el mismo vocabulario y las mismas promesas | Consistente con el producto |

## 8. Tono y reglas de honestidad

- Cercano, honesto y concreto. Español de Chile en las notas internas; para las piezas del hackathon se propone inglés por el jurado global, manteniendo la interfaz en español donde aporte autenticidad.
- Frases cortas y escenas reconocibles; nada de superlativos vacíos ni humor forzado.
- La carga de quien siempre lleva la cuenta se cuenta con humor y empatía, sin culpar al grupo ni convertir a esa persona en héroe o víctima: Divider le devuelve el rato de sobremesa.
- El protagonista es el grupo y su salida: la app aparece como una ayuda que se aparta, nunca como la heroína de la historia.
- No inventar cifras, usuarios ni resultados. La única cifra de la historia es la «casi una hora» que pasó el equipo; cualquier tiempo o costo adicional se mide antes de publicarse.
- No usar nombres, boletas, chats ni datos bancarios reales.
- Los juegos no se mezclan: los clásicos con recargo usan la mecánica de último lugar y reparto entre los demás; Ruleta y Cara o sello usan la mecánica de una persona libre o castigada. El total siempre se conserva.
- El respaldo técnico aparece después de que el problema y la solución están claros; no abre la historia.

## 9. Qué evita este diseño

- Que la historia se lea como «otra app que divide cuentas».
- Reducir el problema a una hora de WhatsApp: también está la interrupción en la mesa y la carga de quien siempre lleva la cuenta.
- Darle el protagonismo de la salida a la cuenta o a Divider: el centro son las personas y lo que hacen con su tiempo.
- Abrir con una lista de funciones o con los minijuegos.
- Tratar los juegos como un anexo desconectado de la cuenta, o esconderlos por miedo a que parezcan un adorno.
- Esconder los fallos del OCR en lugar de usarlos como razón de diseño.
- Convertir una salida de amigos en una metáfora genérica sin personas ni escena.

## 10. Decisiones tomadas y pendientes

- **Tomadas:** la cuenta no es el centro de la salida y la app se aparta para que el centro sea el grupo; abrir con la historia real y los dos momentos de fricción (en la mesa y después en WhatsApp) junto con la carga de quien siempre lleva la cuenta; mostrar el funcionamiento con los juegos integrados como sobremesa y sazón, con la apuesta real que el grupo ya buscaba; cerrar de forma emotiva; usar el modo demo o nombres genéricos; no inventar cifras; no exponer datos reales; trabajo original confirmado con el primer commit dentro del periodo de la competencia (`d60d46a`, 2026-12-10).
- **Pendientes para el plan de trabajo:** confirmar el idioma de las piezas; reunir las capturas del flujo en vivo, el costo medido en CloudWatch y la evidencia directa de la skill en el AWS Agent Toolkit; definir el guion, los tiempos y el formato de escenas para `brag`.
