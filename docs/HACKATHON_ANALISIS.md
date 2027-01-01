# Análisis de oportunidad: Divider en el hackathon «Amplify your ideas»

Documento de trabajo para el equipo. Se basa en las [reglas guardadas](HACKATHON.md), en la evidencia del repositorio y en una estimación honesta del estado actual. Las reglas oficiales mandan sobre cualquier supuesto de este análisis.

## Resumen ejecutivo

Divider compite en **Daily life enhancement** (`#daily-life-enhancement`), una de las cinco categorías. Al 1 de enero quedan **14 días** para la entrega del 15 de enero.

**Fortalezas:** es un producto terminado y poco común para el tamaño del equipo. No es solo un divisor de cuentas: incluye OCR de boletas chilenas con validación aritmética, varias boletas por salida, ítems por unidad, propinas, quién pagó cada boleta, liquidación de transferencias, datos bancarios parseados, resumen para WhatsApp, grupos recurrentes con saldo acumulado, minijuegos con recargos, modo demo con amigos simulados, interfaz en español e inglés, pruebas automatizadas y observabilidad con métricas propias en CloudWatch. La ejecución técnica está por sobre el promedio de un hackathon.

**Debilidades y riesgos:** el despliegue está listo según el equipo, aunque falta registrar la URL pública y probar el flujo completo contra AWS real; la prueba de la skill en el AWS Agent Toolkit necesita una evidencia más directa; el video, el artículo y la etiqueta de categoría aún no existen; y la categoría Daily life enhancement suele estar muy disputada por apps de consumo. El trabajo original quedó aclarado: el primer commit del repositorio es del 10 de diciembre, dentro del periodo iniciado el 7 de diciembre.

**Veredicto cualitativo:** con todos los requisitos formales cumplidos y una app en vivo impecable, la probabilidad de pasar el Gate 1 (top 100) es alta y la de llegar a finalistas (top 50) es razonable. Llegar a los 10 ganadores (2 por categoría) exige además una narrativa memorable y una demo sin fallas. La buena noticia es que el producto ya tiene la materia prima; lo que falta es **desplegar, medir, contar la historia y entregar a tiempo**.

## 1. Evidencia a favor, por criterio de juicio

Los cuatro criterios valen 25 % cada uno.

| Criterio | Evidencia actual en el repositorio | Lectura |
|---|---|---|
| Innovación técnica y originalidad | Amplify Gen 3 con Hosting, adaptador Node del mismo origen, Auth de invitado con cookie `HttpOnly`, Postgres administrado con RLS, Data API y polling con caché; Amazon S3 privado con llave construida en el servidor; Amazon Bedrock con Amazon Nova Pro vía Converse, donde **el modelo solo transcribe y el código valida** que ítems − descuentos = total; métricas de negocio en CloudWatch EMF con tope de 10 métricas propias (`server/metrics.ts`, `docs/OBSERVABILIDAD.md`) | Mezcla inesperada de servicios y decisiones defendibles. El riesgo es que el jurado lo lea como «otro divisor de boletas» si no se destaca el OCR con validación determinista, el modo demo y el juego con plata real |
| Calidad y ejecución | 347 pruebas unitarias en 47 archivos, pruebas de capas por dominio, paridad de catálogos ES/EN, lint, tipos, `deploy` y build verificados; suite E2E con Playwright; manejo de errores con «Reintentar»; esqueletos de carga y carga paralela; límite de 300 líneas por archivo; README con pasos de ejecución; despliegue reproducible con `amplify.jsonc` | Muy fuerte en repositorio. El punto débil es que la ejecución contra AWS real (S3 + Bedrock + Hosting) todavía no está probada de punta a punta según `docs/AMPLIFY_SKILL_PROOF.md` |
| Utilidad e impacto | Resuelve un problema concreto de grupos que salen seguido: sin registro, cada persona elige lo suyo desde el celular, ve cuánto debe y a quién transferir; propina y descuentos incluidos; varias boletas y varios pagadores; resumen listo para WhatsApp; saldo entre salidas para grupos recurrentes; borrado automático de datos sensibles (7 días para datos de transferencia y fotos, 30 días para la salida) | Fuerte, si se ancla en una persona y una escena real. El landing ya tiene frases que sirven para el video y el artículo (`src/features/inicio/domain/copyEs.ts`) |
| Creatividad y narrativa | Buenos insumos: nombre y frase «La boleta es de todos», landing con ocasiones (asado, viaje, regalo, pega, matrimonio…), modo demo «Probar sin boleta» con Cata, Benja y Sofi, minijuegos como «sazón» para decidir recargos, documentación de decisiones | Es el criterio menos trabajado hoy: no hay video ni artículo. Es también donde más se puede subir el puntaje con poco riesgo |

## 2. Cómo se ve cada gate

### Gate 1: puntaje de IA y humanos (top 100)

Lo que más pesa acá es que la entrega esté completa, sea evaluable sin fricción y tenga evidencia clara de uso de Amplify y de la skill. Divider está bien parado si el README y la URL en vivo permiten que un evaluador escriba un caso en menos de dos minutos. El modo demo ayuda mucho: un jurado ocupado puede probar el flujo completo sin subir una boleta ni esperar a un amigo.

**Riesgo principal:** que falte un requisito formal (prueba de la skill, URL en vivo, video, artículo o etiqueta). Cualquier ausencia en esa lista pesa más que una funcionalidad extra.

### Gate 2: juicio humano (top 50)

Acá compite la experiencia real: que la URL cargue rápido, que el OCR responda con una boleta real, que dos invitados entren con el QR y marquen pagos en vivo, y que nada se caiga durante la revisión. El jurado valora una interfaz limpia, responsiva y con errores bien tratados. La app debe seguir en vivo durante todo el periodo de juicio (semanas del 18 y 25 de enero), no solo el día de la entrega.

### Gate 3: juicio humano (10 ganadores, 2 por categoría)

Para ganar en Daily life enhancement hay que demostrar impacto claro y una historia que se recuerde. Divider tiene una ventaja narrativa: no es solo «dividir la cuenta», es sacar la incomodidad de una salida que se repite todos los viernes. Los minijuegos son un giro único, pero conviene mostrarlos después de demostrar que el flujo de pagos funciona; si aparecen primero, el jurado puede leerlos como una distracción.

### Semana de revisión de finalistas (semana del 1 de febrero)

Si Divider queda entre los 50, esa semana vale oro. Conviene llegar con una lista corta de mejoras de bajo riesgo ya pensadas (copiar texto del resumen, pulir onboarding, mostrar costo medido, agregar una métrica visible) para responder al feedback del jurado sin romper lo que ya funciona.

## 3. Requisitos obligatorios: estado y siguiente acción

| Requisito | Estado hoy | Siguiente acción | Riesgo si falta |
|---|---|---|---|
| Prueba de la skill de Amplify en AWS Agent Toolkit | Existe la copia de la skill en `.agents/skills/aws-amplify/`, fijada a un commit, y `docs/AMPLIFY_SKILL_PROOF.md` describe el orden de la migración | Producir evidencia directa de la instalación y el uso en el AWS Agent Toolkit (captura o video breve del toolkit con la skill instalada, más el documento y el commit fijado), y enlazarla desde el README | Eliminación o puntaje muy bajo en requisito obligatorio |
| App desplegada en AWS Amplify sobre capa gratuita | `amplify.jsonc` listo; `docs/architecture/AMPLIFY.md` indica que la integración `divider-receipts` ya está asociada a `preview` y `production` según la configuración reportada, pero falta probar una boleta real y el flujo entre invitados | Desplegar, verificar integraciones S3 y Bedrock, activar acceso a Nova Pro, probar una boleta real y dos invitados, y confirmar que no se sale de la capa gratuita | No hay app que juzgar |
| App en vivo con URL pública durante el juicio | No hay URL registrada en el repositorio | Publicar URL en README y Builder Center; dejarla en vivo hasta el anuncio de ganadores (semana del 22 de febrero); monitorear 5xx con la alarma de `docs/OBSERVABILIDAD.md` | Las apps que no están en vivo no pasan a juicio |
| Repositorio en GitHub con README | Repo en `github.com/augus01/divider`, README técnico y claro | Agregar URL en vivo, recorrido de demo en 3 pasos, enlace a la prueba de la skill y una sección breve de arquitectura y costo | El jurado no puede ejecutar ni evaluar |
| Video demo de menos de 3 minutos | Pendiente | Grabar con el guion de la sección 5; subir a una plataforma pública o como archivo en el repo; verificar que se reproduzca sin iniciar sesión | Requisito obligatorio |
| Artículo de 500+ palabras | Pendiente | Escribir 700 a 900 palabras con el esquema de la sección 6, incluyendo costo real medido | Requisito obligatorio |
| Etiqueta de categoría | Definida en `docs/HACKATHON.md`: `#daily-life-enhancement` | Marcar una sola etiqueta en el proyecto en Builder Center | Asignación incorrecta de categoría |
| Trabajo original | El equipo confirmó que el trabajo partió con el primer commit (`d60d46a`, 2026-12-10), dentro del periodo de la competencia iniciado el 7 de diciembre; el despliegue está listo | Dejar la conclusión en la entrega y no presentar como nuevo nada anterior al evento | Resuelto según el equipo |

## 4. Plan de los próximos 14 días

Prioridad P0: sin esto no hay entrega válida. Prioridad P1: sube el puntaje de forma directa. Prioridad P2: pulido si sobra tiempo.

### Días 1 y 2 (1 y 2 de enero)

- [P0] Trabajo original: confirmado por el equipo (primer commit del 10 de diciembre, dentro del periodo); dejar la nota en la entrega.
- [P0] Verificar en la cuenta AWS el estado de la app `divider`, sus entornos `preview` y `production`, las integraciones `divider-receipts` y el acceso a modelo de Nova Pro.
- [P0] Grabar la evidencia del AWS Agent Toolkit: skill de Amplify instalada, uso en el proyecto y vínculo con el commit fijado.
- [P1] Configurar un presupuesto o alerta de costo en AWS para no llevarse sorpresas.

### Días 3 a 5 (3 a 5 de enero)

- [P0] Desplegar en `production` y probar de punta a punta con una boleta real: foto, OCR, revisión, guardado, unión de dos invitados por QR o código, selección de ítems, partida de juegos, cierre, resumen, datos de transferencia y marca de pago.
- [P0] Corregir cualquier falla de la prueba real y repetirla en un teléfono adicional.
- [P0] Ejecutar la suite E2E con el stack local activo antes de congelar el código.
- [P1] Configurar la alarma de 5xx y el dashboard de `docs/OBSERVABILIDAD.md`; revisar la retención de logs para no acumular costo.
- [P1] Agregar al README la URL en vivo, el recorrido de demo y la sección de arquitectura y costo.

### Días 6 a 8 (6 a 8 de enero)

- [P0] Hacer una o dos salidas reales con personas de confianza y recoger impresiones sobre fricción, tiempo y claridad.
- [P0] Medir el costo real con las métricas `BedrockInputTokens`, `BedrockOutputTokens`, `ReceiptParseSeconds` y `BillsClosed`: tokens por boleta, segundos de lectura y costo por salida.
- [P1] Grabar material en bruto para el video: pantalla de inicio, creación de salida, foto y revisión, invitados entrando, juego, cierre, resumen y pago.
- [P1] Escribir el primer borrador del artículo.

### Días 9 a 11 (9 a 11 de enero)

- [P0] Grabar y editar el video demo de menos de 3 minutos con el guion de la sección 5.
- [P0] Terminar el artículo de 500+ palabras con el esquema de la sección 6 y las cifras de costo medidas.
- [P1] Publicar el material y verificar que los enlaces abran sin permisos especiales.

### Días 12 y 13 (12 y 13 de enero)

- [P0] Hacer un ensayo completo de entrega: Builder Center, categoría, repo, URL en vivo, video, artículo y prueba de la skill.
- [P0] Probar la URL en incógnito, en móvil y en escritorio, y crear una salida de cero frente a un jurado imaginario.
- [P1] Revisar que no haya secretos, claves ni datos personales en el repositorio ni en el video.

### Día 14 (14 de enero)

- [P0] Congelar el código, enviar la entrega temprano y dejar la app monitoreada hasta el anuncio de resultados.
- No agregar funcionalidades nuevas después del 11 de enero salvo que la app en vivo falle.

## 5. Guion sugerido para el video demo (2:45)

El video tiene que abrir con el problema, mostrar la app funcionando en vivo y cerrar con impacto y aprendizaje. Nada de slides al inicio y nada de conversación de oficina.

| Tiempo | Qué se ve | Qué se dice o aparece en texto | Para qué sirve |
|---|---|---|---|
| 0:00 a 0:15 | Un chat de grupo lleno de mensajes tipo «te transfiero cuando pueda» y un resumen de cuentas hecho a mano | «Dividir la boleta de una salida no debería ser un trámite» | Enmarcar el problema con una escena reconocible |
| 0:15 a 0:40 | Crear una salida, sacar la foto de una boleta real y revisar los ítems leídos | «El modelo solo transcribe; el código valida que ítems − descuentos = total» | Mostrar magia real y confianza en los números |
| 0:40 a 1:10 | Una segunda persona entra con el QR o el código y marca sus ítems; los montos cambian en vivo | «Sin registrarte. Cada uno elige lo suyo y ve a quién transferir» | Demostrar valor colaborativo y uso real |
| 1:10 a 1:35 | Segunda boleta con distinto pagador, propina, y el juego que reparte un recargo | «Varias boletas, propinas chilenas y un juego para decidir quién paga el extra» | Mostrar amplitud y el giro distintivo |
| 1:35 a 2:05 | Cierre de la salida, resumen para WhatsApp, datos bancarios opcionales, marca de pago en vivo | «Al cerrar, todos tienen claro cuánto pagar y a quién; quien recibe ve en vivo quién falta» | Llegar al resultado final del usuario |
| 2:05 a 2:35 | Diagrama simple o pantalla con el stack: Amplify Gen 3, S3, Bedrock, Postgres con RLS, CloudWatch EMF; mostrar el momento «aha» | «Construido con la skill de Amplify en el AWS Agent Toolkit. Lo que aprendimos: el modelo transcribe y el cálculo se queda en código» | Cumplir con la prueba técnica y el momento «aha» |
| 2:35 a 2:45 | URL en vivo, nombre Divider y costo por salida medido | «Divider. La boleta es de todos. Divider en [URL]» | Cierre memorable y accionable |

Consejos de grabación: usar el modo demo si hay que ensayar todas las veces necesarias, pero incluir al menos una boleta real y una sesión con dos personas; grabar con letra legible y en vertical u horizontal de forma consistente; evitar música catedrática por sobre la voz; publicar en una plataforma que no pida login.

## 6. Esquema y puntos clave del artículo (700 a 900 palabras)

El artículo debe cubrir exactamente lo que piden las reglas. Este esquema ordena las secciones:

1. **Visión general y problema:** presentar a Cata, que organiza el asado del viernes con cinco amigos y termina cobrando por mensajes. Nombrar el dolor concreto: cuentas a mano, alguien que queda debiendo, la propina y los datos bancarios en mensajes separados.
2. **Por qué importa:** el problema se repite en comidas, viajes, regalos, la pega y salidas familiares; en Chile agrega propina sugerida, descuentos y transferencias con RUT. Divider saca la fricción social, no solo la matemática.
3. **Qué construimos:** resumir el recorrido de la boleta (OCR con Bedrock, validación determinista, S3 privado, Postgres con RLS, Amplify Gen 3) y las funciones que más resuelven el problema (múltiples boletas, unidades, propina, pagos en vivo, resumen para WhatsApp, grupos recurrentes). Mencionar la skill oficial de AWS y el AWS Agent Toolkit como guía del desarrollo.
4. **El momento «aha» honesto:** candidatos fuertes y verificables desde el repositorio: (a) darse cuenta de que el modelo no debía hacer cuentas y el cálculo tenía que vivir en código testeable; (b) descubrir que Amplify Gen 3 no ofrece suscripciones administradas y diseñar el polling con caché, cancelación y respeto de `Retry-After`; (c) usar amigos simulados para probar en solitario una app que es social. Elegir uno o dos y contar cómo cambió la decisión técnica.
5. **Tip o recurso de la comunidad:** recomendar la skill `aws-amplify` del Agent Toolkit (con el commit fijado) y la guía local sin credenciales; contar que permitió armar Hosting, Node, Auth, Postgres, RLS y las integraciones de S3 y Bedrock sin adivinar APIs.
6. **Qué aprendimos y qué haríamos distinto:** un ejemplo por punto. Qué aprendimos: separar transcripción de aritmética, medir desde el primer día con EMF y escribir reglas de arquitectura verificadas por pruebas. Qué haríamos distinto: desplegar y medir el costo en la primera semana, no al final, y diseñar la demo con datos reales antes de sumar funciones.
7. **Cuánto cuesta mantenerlo:** publicar el costo medido, no una estimación vaga. Plantilla para completar después de las pruebas reales: «En N boletas, el promedio fue X tokens de entrada y Y de salida por lectura, con Z segundos. Con el precio vigente de Amazon Nova Pro, eso da aproximadamente $A por boleta. Hosting, backend, base, S3 y las seis métricas propias de CloudWatch caben en la capa gratuita para el volumen de una salida demo. Los costos variables son Bedrock por token y el almacenamiento o los logs cuando se supera la capa gratuita. La retención borra datos de transferencia y fotos a los 7 días, y la salida a los 30 días, así que el almacenamiento no crece con el tiempo». Completar con las mediciones de `docs/OBSERVABILIDAD.md`.

No inventar cifras de costo: el jurado puede contrastarlas y la sección de costo es explícitamente obligatoria.

## 7. Posicionamiento y narrativa

- **Una frase:** «Divider convierte la foto de una boleta en cuentas claras para una salida de amigos, familia o pega. Cada uno elige lo suyo, ve a quién transferir y se cierra el tema sin momento incómodo. Sin registrarse.»
- **Persona:** grupos que salen seguido en Chile y coordinan por WhatsApp. No apuntar a empresas ni a contadores.
- **Diferenciadores que conviene nombrar:** sin registro, OCR pensado en boletas chilenas, ítems por unidad, varias boletas y varios pagadores, datos de transferencia parseados, resumen listo para WhatsApp, grupos con saldo acumulado y una capa de minijuegos que solo Divider tiene.
- **Qué evitar:** enumerar funciones sin un problema claro; arrancar el video con los minijuegos; mostrar tecnicismos exhaustivos antes de la demo; inventar usuarios, métricas o impacto; superar los 3 minutos.

## 8. Riesgos y mitigaciones

| Riesgo | Impacto | Mitigación |
|---|---|---|
| La URL en vivo no existe, no carga o se cae durante el juicio | Muy alto: requisito eliminatorio | Desplegar en `production`, mantener la app viva hasta la semana del 22 de febrero, revisar en incógnito a diario y tener la alarma de 5xx activa |
| Bedrock falla en la cuenta (permisos, región, acceso al modelo, cuota) | Muy alto: se cae el flujo principal | Verificar la integración y la activación del modelo en la cuenta antes de grabar; probar una boleta real; conservar el error con «Reintentar» |
| Regla de trabajo original no se cumple | Muy alto: descalificación | El equipo confirmó que el primer commit (`d60d46a`, 2026-12-10) cae dentro del periodo; conservar esa evidencia en la entrega |
| Prueba de la skill en el Agent Toolkit poco convincente | Alto: requisito obligatorio | Grabar la instalación y el uso, enlazar `docs/AMPLIFY_SKILL_PROOF.md` y el commit fijado desde el README y la entrega |
| Categoría saturada de apps de cuentas | Medio: en Gate 2 y 3 compite con muchas ideas parecidas | Diferenciar con demo en vivo, impacto concreto, giro de los juegos y costo medido; evitar el cliché de «Splitwise pero…» |
| Costos fuera de la capa gratuita | Medio | Presupuesto con alerta, tope de 10 métricas propias ya respetado, retención de datos ya implementada, revisar retención de logs |
| Video o artículo terminados a última hora | Medio: baja el puntaje de narrativa | Grabación de material el 6 a 8 de enero, video el 9 a 11, artículo en paralelo; entregar el 14 |
| Alguna prueba E2E falle tras los cambios recientes | Medio | Correr Playwright con el stack local activo antes de congelar y priorizar arreglos que afecten el flujo demo |
| Datos personales o secretos expuestos | Alto reputacional | Revisar repo, variables, capturas y video antes de publicar; usar datos de prueba y respetar la privacidad que ya promete la app |

## 9. Lista de verificación antes de enviar

- [x] Trabajo original confirmado con el equipo: primer commit del 10 de diciembre, dentro del periodo iniciado el 7 de diciembre.
- [ ] Prueba de la skill de Amplify en el AWS Agent Toolkit enlazada desde el README y la entrega.
- [ ] App desplegada en AWS Amplify, en plan o uso dentro de la capa gratuita, con URL pública en el README.
- [ ] Prueba real de boleta con OCR, dos invitados, cierre, resumen, datos de transferencia y marca de pago.
- [ ] Suite `npm run check` y Playwright ejecutadas con el stack local activo.
- [ ] Repositorio público con README actualizado, URL en vivo y recorrido de demo.
- [ ] Video demo de menos de 3 minutos, público y reproducible sin login.
- [ ] Artículo de 500+ palabras con todas las secciones pedidas y costo real medido.
- [ ] Etiqueta única `#daily-life-enhancement` seleccionada en Builder Center.
- [ ] Alarma de 5xx y presupuesto configurados; app monitoreada hasta el anuncio de ganadores.
- [ ] Sin secretos, claves ni datos personales en el repositorio, capturas o video.

## 10. Costo: cómo medirlo en una tarde

El artículo exige una cifra real. La app ya emite lo necesario en `Divider/App`:

1. Desplegar en `production` y hacer tres o cuatro lecturas reales con distintas boletas.
2. Leer las métricas y los logs con los comandos de `docs/OBSERVABILIDAD.md`:
   `aws amplifygen3 logs get -e production --since 3h --filter "Divider/App"`.
3. Promediar `BedrockInputTokens` y `BedrockOutputTokens` por boleta y multiplicar por el precio vigente de Amazon Nova Pro en la página de precios de Bedrock. Sumar el resumen para compartir, que también invoca el modelo.
4. Revisar `ReceiptParseSeconds` para reportar tiempo promedio de lectura y usar `BillsClosed` para estimar el volumen de una salida.
5. Verificar en la consola de facturación que Amplify, Postgres, Auth, Data API, S3 y CloudWatch estén dentro de la capa gratuita para el volumen de demo, y anotar cuáles son los únicos costos variables: tokens de Bedrock y consumo de logs o almacenamiento si se supera la capa gratuita.
6. Revisar la retención de logs de CloudWatch y, si es ilimitada, fijar una ventana corta para que el costo no crezca sin control.

Con eso, el artículo puede responder la pregunta «what your app costs to run» con números medidos y con una frase clara sobre el costo por salida y el techo de la capa gratuita.
