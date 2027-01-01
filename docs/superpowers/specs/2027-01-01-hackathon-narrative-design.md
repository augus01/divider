# Diseño narrativo para el hackathon «Amplify your ideas»

Fecha: 2027-01-01
Estado: propuesto para aprobación (pendiente confirmar idioma y acceso a `brag`)

## 1. Intención y por qué

El criterio de creatividad y narrativa vale 25 % del puntaje y se evalúa con el artículo de 500+ palabras y el video demo de menos de 3 minutos. Divider ya tiene un producto amplio, desplegado, con la skill de Amplify documentada y una boleta real que funciona con algunos fallos. El objetivo no es agregar funciones: es lograr que el jurado recuerde una historia concreta y entienda por qué Divider importa en Daily life enhancement.

La historia real que origina el producto: una salida con amigos terminó con varios pagos durante la noche y, al día siguiente, el grupo dedicó casi una hora en WhatsApp a levantar qué consumió cada persona en cada pago. El problema no era la aritmética: se había perdido el registro compartido de la noche.

La estructura elegida por el equipo es: **abrir con esa historia → mostrar cómo funciona Divider, incluidos los juegos como parte de la sobremesa → cerrar con una vuelta emotiva a la salida**.

## 2. Objetivos

- Un solo spine narrativo para video, artículo y textos de entrega: «la noche no debería terminar en una hora de WhatsApp».
- Guion de video de 2:40 a 2:50, en escenas con duración, texto en pantalla, voz en off, visual requerido y assets, listo para producirse con el repo `brag`.
- Artículo de 700 a 900 palabras con todas las secciones exigidas: visión general y problema, por qué importa, momento «aha» honesto, tip o recurso de la comunidad, qué aprendimos y qué haríamos distinto, y cuánto cuesta mantener la app.
- Copy corto para Builder Center y README que abra con la misma historia y apunte a la URL en vivo, el repo y la prueba de la skill.
- Integrar los minijuegos con un rol narrativo claro: el ritual con el que el grupo reparte un recargo real sin cambiar el total, no un anexo decorativo.
- Coherencia con las reglas: no inventar cifras, no prometer OCR perfecto y no exponer datos personales reales.

## 3. No objetivos

- No modificar código de producto, infraestructura ni despliegues.
- No crear funcionalidades nuevas para la narrativa.
- No estimar el costo con números inventados: el artículo usa cifras medidas con las métricas reales antes de cerrar el texto.
- No producir aquí el video renderizado: se entrega el guion y la especificación de escenas; la generación se hace con `brag`.

## 4. Anti-objetivos

- Que la historia se lea como «otra app que divide cuentas».
- Abrir con una lista de funciones o con los minijuegos.
- Tratar los juegos como un anexo desconectado de la cuenta, o esconderlos por miedo a que parezcan un adorno.
- Esconder los fallos del OCR en lugar de usarlos como razón de diseño.
- Superar los 3 minutos o las 500 palabras por debajo del mínimo.
- Usar nombres, boletas o chats reales sin anonimizar.

## 5. Restricciones

- Reglas del hackathon: video menor a 3 minutos; artículo de 500+ palabras con los seis temas pedidos; una etiqueta de categoría (`#daily-life-enhancement`); app en vivo; repo con README; prueba de la skill de Amplify en el AWS Agent Toolkit.
- El video se genera con el repo `brag`. Su formato de entrada aún no se conoce: el primer paso de la planificación es inspeccionarlo y adaptar el guion a sus escenas y capacidades.
- La app es bilingüe ES/EN; la UI puede mostrarse en español cuando aporte autenticidad chilena.
- Las métricas de costo salen de `Divider/App` (`docs/OBSERVABILIDAD.md`); la retención ya implementada es 7 días para fotos y datos de transferencia, 30 días para la salida.
- Los juegos no son todos iguales: los ocho clásicos tienen desafío determinista por semilla de la ronda y ranking; siete de ellos aceptan recargo en porcentaje o monto fijo (el último paga el extra y el resto lo recibe como descuento), mientras Latido grupal es cooperativo y no tiene recargo. Ruleta y Cara o sello son juegos de azar sin semilla ni ranking: en Ruleta una persona sorteada no paga su parte y el resto la absorbe; en Cara o sello una persona retadora no paga si acierta o paga doble si falla. En todos los casos el total del grupo no cambia.
- Trabajo original: el equipo confirmó que el trabajo partió con el primer commit del repositorio (`d60d46a`, 2026-12-10), dentro del periodo de la competencia iniciado el 7 de diciembre. La narrativa presenta a Divider como construido durante la competencia y no vuelve a abrir esa discusión.
- La evidencia de la URL en vivo, las mediciones de costo en CloudWatch y la prueba directa de la skill en el AWS Agent Toolkit son insumos de ejecución; si alguno falta al cerrar el artículo, no se publican cifras inventadas ni afirmaciones sin respaldo.

## 6. Enfoques considerados

1. **«La hora que se perdió en WhatsApp»** (elegido): abre con la anécdota real, muestra el flujo completo de Divider como respuesta y cierra con la salida recuperada y la frase «La boleta es de todos». Es auténtico, emocional y justifica las funciones más fuertes: varias boletas, varios pagadores, ítems por persona, resumen para WhatsApp y los juegos como sobremesa del cierre.
2. **«La IA que no hace las cuentas»**: centro técnico en Bedrock transcribiendo y el código validando la aritmética. Se conserva como momento «aha» dentro del enfoque elegido, no como columna vertebral.
3. **«La sobremesa no se cobra»**: pieza de marca más emotiva. Se conserva como tono del cierre emotivo, no como estructura.

Motivo para descartar 2 y 3 como centro: la categoría es Daily life enhancement y la historia personal es más memorable que una explicación de arquitectura; la prueba técnica se muestra igual en el acto de cierre del video.

## 7. Decisiones tomadas

- **Idioma principal:** inglés para artículo, voz en off y textos en pantalla del video, porque las reglas y el jurado son globales. La interfaz puede aparecer en español en tomas de la boleta chilena y el toggle ES/EN puede mostrarse; no se hará una versión completa en español dentro de este alcance. (Decisión del equipo a confirmar al revisar este documento.)
- **Acceso a `brag`:** el repo no está en el workspace; hay que indicar su ruta o enlace para adaptar la especificación de escenas a su formato real. Mientras tanto, el guion se mantiene en un formato de escenas neutro con texto, duración, visual y asset.
- **Formato de video:** 16:9, 1920x1080, objetivo de 2:45, con subtítulos quemados en inglés.
- **Escena de apertura:** chat estilizado tipo WhatsApp con mensajes anonimizados y la frase «casi una hora». Los nombres son los del modo demo (Cata, Benja, Sofi) o etiquetas genéricas; no se usan nombres reales.
- **Integridad de cifras:** la única cifra de la historia es «casi una hora» de la experiencia real. Cualquier otro número (costo, tiempo con la app) debe medirse o no se publica.
- **Boleta real:** se muestra el flujo de revisión y edición como parte del diseño; los fallos no se ocultan, se explican.
- **Momentos «aha»:** principal: «no éramos malos para las cuentas; habíamos perdido el registro de quién consumió qué en cada pago»; secundario: «el modelo solo transcribe y el código valida». El artículo puede desarrollar ambos.
- **Minijuegos:** son la sobremesa del producto, no un anexo. Aparecen después de mostrar que la cuenta se resuelve, como un ritual del grupo que mueve dinero real entre integrantes sin cambiar el total. La escena principal usa un clásico con recargo fijo (por ejemplo Puntería), donde el último paga el extra y el resto lo recibe como descuento; si sobra tiempo, un corte breve de Ruleta o Cara o sello muestra la otra familia de juegos sin mezclar sus mecánicas. El artículo separa con claridad los clásicos con desafío determinista por semilla y puntajes válidos solo para quienes estaban en la salida al iniciar la ronda, de los juegos de azar sin ranking; nunca afirma que los diez compartan la misma mecánica.
- **Llamado a la acción final:** URL en vivo, repo y recordatorio de que la app es para salidas de amigos, familia o pega.

## 8. Estructura del video (2:45)

| Escena | Tiempo | Contenido | Función |
|---|---|---|---|
| 1. La historia | 0:00–0:15 | Chat de WhatsApp reconstruyendo la noche; «Casi una hora después, el grupo seguía cuadrando qué pidió cada uno en cada pago» | Hook con el problema real |
| 2. La promesa | 0:15–0:30 | Marca Divider y «La boleta es de todos»; salida de ejemplo con varios pagos | Promesa clara |
| 3. Cómo funciona: la boleta | 0:30–0:58 | Foto de boleta real, extracción con Bedrock, revisión y validación «ítems − descuentos = total»; ajuste manual si algo no calza | Demostrar magia y confianza |
| 4. Cómo funciona: la salida | 0:58–1:28 | Segunda boleta y segundo pagador; invitados entran sin registrarse con QR o código; cada uno marca sus ítems y unidades; montos en vivo | Probar el valor colaborativo y los varios pagos |
| 5. La sobremesa: los juegos | 1:28–2:00 | Un clásico con recargo fijo (por ejemplo Puntería): el último paga el extra y el resto lo recibe como descuento; los montos se mueven, el total no cambia; todos los teléfonos ven el mismo desafío de la ronda. Corte breve opcional de Ruleta o Cara o sello para mostrar que también hay juegos de azar | Convertir un anexo en parte de la historia y mostrar el giro distintivo sin frenar el flujo de pago |
| 6. El cierre de la noche | 2:00–2:24 | Propinas, quién pagó cada boleta, cerrar salida, transferencias, datos bancarios opcionales, resumen para WhatsApp y pago en vivo | Llegar al resultado que reemplaza la hora de WhatsApp |
| 7. Bajo el capó | 2:24–2:38 | Arquitectura simple: Amplify Gen 3, Postgres con RLS, S3 privado, Bedrock, métricas en CloudWatch y uso de la skill en el AWS Agent Toolkit; el «aha» del modelo que solo transcribe | Innovación técnica y prueba de requisitos |
| 8. Cierre emotivo | 2:38–2:50 | Grupo de amigos conversando y jugando la última ronda; teléfono con la salida cerrada; vuelta a la frase «La boleta es de todos»; URL y repo | Cierre memorable y accionable |

La especificación final de cada escena para `brag` debe incluir: texto exacto en pantalla, narración, duración, visual (captura real, mockup de teléfono, chat estilizado o diagrama), transición y asset necesario.

## 9. Estructura del artículo (700–900 palabras)

1. **Título y gancho:** la noche y la hora perdida en WhatsApp.
2. **Visión general y problema:** la salida, los varios pagos y el levantamiento posterior; por qué no es solo matemática, es memoria y coordinación del grupo.
3. **Por qué importa:** amigos, familia y compañeros de trabajo; el contexto chileno (propina sugerida, descuentos, transferencias) y la repetición de la escena en cada salida.
4. **Qué construimos:** recorrido breve de la solución y decisión de usar la skill de Amplify del AWS Agent Toolkit; mencionar las funciones que responden al problema (varias boletas, varios pagadores, ítems por unidad, propinas, resumen para WhatsApp, grupos recurrentes).
5. **Los juegos como sobremesa:** explicar por qué están dentro de la misma cuenta y no como una app aparte, distinguiendo las dos familias. En los clásicos con recargo (porcentaje o monto fijo), el último paga el extra y el resto lo recibe como descuento; el desafío se genera con la misma semilla en todos los teléfonos y solo puntúan quienes estaban en la salida al iniciar la ronda. Latido grupal es cooperativo y no reparte recargo. En Ruleta y Cara o sello el mecanismo es distinto: una persona sorteada o retadora queda libre de pagar su parte, o paga doble si falla en Cara o sello, y el resto absorbe la diferencia. En todos los casos el total del grupo se conserva. Mencionar la variedad (ocho clásicos con nivel y práctica, más Ruleta y Cara o sello) sin listar los diez.
6. **Momento «aha»:** pérdida del registro compartido y el hallazgo de que el modelo debe transcribir mientras el código valida y la persona revisa.
7. **Tip o recurso de la comunidad:** la skill `aws-amplify` del AWS Agent Toolkit, el commit fijado y `docs/AMPLIFY_SKILL_PROOF.md`.
8. **Qué aprendimos y qué haríamos distinto:** separar transcripción de aritmética; diseñar el error y la revisión desde el inicio; probar con usuarios reales y medir antes; desplegar y medir el costo en la primera semana.
9. **Cuánto cuesta mantenerlo:** cifras medidas con CloudWatch y precio vigente de Bedrock; explicar la capa gratuita y los costos variables; no inventar montos.
10. **Cierre:** volver a la salida original, ahora con la noche libre; enlaces a app, repo, video y prueba de skill.

## 10. Tono y guía de estilo

- Cercano, honesto y concreto; español de Chile en las notas internas, inglés claro en el artículo y el video.
- Frases cortas, escenas visuales y verbos de acción.
- Nada de humor forzado, superlativos vacíos ni dos puntos y seguido interminables.
- La interfaz es la protagonista: mostrar la app real antes que diagramas.
- Los juegos se sienten como parte del mismo flujo de plata, no como una demo aparte: primero se muestran los montos, después la ronda que los mueve y el total que se conserva.
- Los fallos se cuentan con tranquilidad: «si el OCR no calza, se revisa y se ajusta», no como disculpa.

## 11. Lo que queda para quien construya

- Inspeccionar el repo `brag` y convertir la estructura de la sección 8 en su formato de escenas/entrada.
- Grabar o capturar los assets reales de la app: landing, creación de salida, foto y revisión, invitados, un clásico con recargo fijo que mueva montos sin cambiar el total (y, si se incluye, un corte de Ruleta o Cara o sello sin narrarlo con la mecánica de los clásicos), cierre, resumen, pago; anonimizar cualquier dato personal.
- Conseguir una boleta real limpia (o dos) para la toma; si el OCR falla, mostrar la corrección con naturalidad. La URL en vivo y el flujo deben estar disponibles para capturas.
- Medir costo y tiempo reales antes de cerrar el artículo; reemplazar cualquier marcador con cifras verificadas.
- Escribir el artículo final en inglés y verificar el conteo de 500+ palabras.
- Escribir el guion final línea por línea y verificar que la suma de escenas quede por debajo de 3:00.
- Actualizar README/Builder Center con la URL en vivo, el resumen de la historia y los enlaces de la entrega.
