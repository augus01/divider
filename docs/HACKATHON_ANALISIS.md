# Análisis actualizado: qué necesitamos para ganar «Amplify your ideas»

Actualizado: 2027-01-01
Categoría: Daily life enhancement (`#daily-life-enhancement`)
Entrega: 15 de enero. Al 1 de enero quedan 14 días.

## 1. Resumen ejecutivo

Divider ya tiene lo más difícil: un producto completo, desplegado, con una historia real que lo originó, una narrativa definida y una base técnica poco común para un hackathon. El trabajo original quedó confirmado con el primer commit (`d60d46a`, 2026-12-10), dentro del periodo iniciado el 7 de diciembre. El despliegue está listo según el equipo.

Para ganar no falta producto: faltan **evidencia, foco y entrega**. El jurado puntúa cuatro criterios de 25 % cada uno y avanza por tres gates: top 100, top 50 y 10 ganadores (dos por categoría). En Daily life enhancement hay que superar a muchas apps de consumo, así que la diferencia la hacen la historia («una hora de WhatsApp»), el giro de los juegos como sobremesa y una demo en vivo que no falle.

Lo que queda se resume en cinco frentes: cumplir los requisitos formales, asegurar la demo real, medir costo y tiempo, producir video y artículo con el arco narrativo ya aprobado, y entregar temprano con la app viva durante todo el juicio.

## 2. Contexto nuevo que cambia el análisis

- **Trabajo original:** resuelto. El primer commit es del 10 de diciembre, dentro del periodo de la competencia.
- **Despliegue:** listo según el equipo. Falta registrar la URL en el README y hacer la prueba de humo contra producción.
- **Boleta real:** funciona con algunos fallos. En vez de esconderlos, la narrativa los usa como razón de diseño: el modelo solo transcribe, el código valida y la persona revisa y ajusta.
- **Historia de origen:** una salida con amigos con varios pagos en la noche y casi una hora en WhatsApp, al día siguiente, reconstruyendo qué consumió cada uno en cada pago. La escena es de una noche, pero el problema no es solo nocturno: se repite en cualquier salida. La motivación se amplía con dos roces cotidianos: la conversación que se corta en la mesa para dividir cuentas y la carga que siempre recae en la misma persona, la que termina llevando la cuenta del grupo.
- **Narrativa:** aprobada como diseño general en `docs/superpowers/specs/2027-01-01-hackathon-narrative-design.md`. Idea central: la cuenta no es el centro de la salida y la app se aparta para que el centro sea el grupo. Arco: la salida interrumpida (en la mesa y en WhatsApp, con la carga de quien siempre lleva la cuenta) → Divider entra en escena (con los juegos como sobremesa) → la salida recuperada, el protagonismo vuelve al grupo y «La boleta es de todos».
- **Juegos:** nacen de una necesidad del grupo: en las salidas faltaba algo para jugar y algo que perder más allá de los castigos clásicos, así que Divider aporta juegos divertidos con una apuesta real y justa que añade sazón sin cambiar el total. Los clásicos con recargo usan la mecánica de último lugar (el último paga el extra y el resto lo recibe como descuento); Ruleta y Cara o sello usan una mecánica distinta (una persona libre o castigada). En todos los casos el total del grupo no cambia y la narrativa ya separa ambas familias.
- **Pendiente de decisión:** idioma principal de las piezas del hackathon (se propone inglés, con la interfaz en español donde aporte autenticidad).

## 3. Dónde estamos por criterio de juicio

| Criterio (25 %) | Lo que tenemos | Lo que falta para ganar | Prioridad |
|---|---|---|---|
| Innovación técnica y originalidad | OCR con Bedrock donde el modelo solo transcribe y el código valida; varias boletas y varios pagadores; ítems por unidad; juegos con dinero real y total conservado; semilla determinista y elegibilidad de puntajes en los clásicos; CloudWatch EMF con 6 métricas; Amplify Gen 3 con RLS, Auth de invitado y polling con caché | Que esto se **vea y se entienda** en el video y el artículo, no solo en el repo. Mostrar una decisión técnica concreta como momento «aha» y los juegos como parte del mismo modelo de cuentas | P1 |
| Calidad y ejecución | 347 pruebas unitarias en 47 archivos, pruebas de capas, lint, tipos y build verificados; suite E2E; manejo de errores con «Reintentar»; carga diferida; README y documentación de arquitectura | Prueba de humo en producción con boleta real y dos invitados; correr E2E con el stack local activo; arreglar solo fallos que afecten la demo; mantener la app viva y monitoreada hasta el anuncio de ganadores | P0 |
| Utilidad e impacto | Resuelve un problema real con una escena de origen auténtica; le quita la carga a quien siempre lleva la cuenta y devuelve la sobremesa; funciona para amigos, familia y pega; sin registro; propinas y descuentos chilenos; resumen para WhatsApp; grupos recurrentes con saldo | Convertir la historia en dos pruebas concretas: la hora perdida versus el tiempo medido de una salida real con la app, y el costo real por salida medido con CloudWatch | P0 |
| Creatividad y narrativa | Historia real potente con dos momentos de fricción (mesa y WhatsApp) y la carga de quien siempre lleva la cuenta; arco en tres actos; «La boleta es de todos»; modo demo; juegos como sobremesa y sazón, nacidos de lo que faltaba en las salidas del grupo; honestidad sobre el OCR | Producir el video de menos de 3 minutos y el artículo de 500+ palabras. Pasar del diseño a piezas terminadas, con assets reales, sin cifras inventadas y con consistencia entre video, artículo, README y Builder Center | P0 |

## 4. Requisitos eliminatorios: estado y siguiente acción

| Requisito | Estado | Siguiente acción |
|---|---|---|
| Prueba de la skill de Amplify en el AWS Agent Toolkit | Parcial: existe `.agents/skills/aws-amplify` con commit fijado y `docs/AMPLIFY_SKILL_PROOF.md` | Grabar o capturar evidencia directa de la instalación y el uso en el AWS Agent Toolkit; enlazarla desde el README y mencionarla en el video y el artículo |
| App desplegada en Amplify sobre capa gratuita | Lista según el equipo | Verificar la URL en vivo, las integraciones S3 y Bedrock, el acceso al modelo y que el uso de demo no salga de la capa gratuita |
| App en vivo con URL pública durante el juicio | Pendiente registrar la URL | Dejar la URL en README y Builder Center; probar en incógnito y en móvil; mantenerla viva y monitoreada hasta la semana del 22 de febrero |
| Repositorio en GitHub con README | Repo público y README técnico | Agregar URL en vivo, recorrido de demo en 3 pasos, enlace a la prueba de la skill, resumen de la historia y notas de arquitectura y costo |
| Video demo de menos de 3 minutos | Pendiente | Convertir el arco narrativo en guion de escenas, generar/armar el video con `brag`, verificar duración y que se reproduzca sin login |
| Artículo de 500+ palabras | Pendiente | Escribir 700 a 900 palabras con las seis secciones exigidas, incluyendo el costo real medido y los juegos como sobremesa |
| Etiqueta de categoría | Definida para el equipo, pendiente en Builder Center | Marcar una sola etiqueta: `#daily-life-enhancement` |
| Trabajo original | Resuelto con el primer commit del 10 de diciembre | Conservar la evidencia en la entrega y no presentar como nuevo nada anterior al evento |

## 5. Lo que necesitamos para ganar

### P0 · Sin esto no hay entrega válida

1. **Evidencia del AWS Agent Toolkit.** No basta con el documento en el repo: grabar una captura o un clip corto donde se vea la skill instalada y en uso. Enlazarla en README y Builder Center, y mencionarla en el artículo.
2. **Prueba de humo real en producción.** Una boleta real, dos invitados por QR o código, ítems reclamados, una ronda de juego, cierre de salida, resumen para WhatsApp, dato bancario y marca de pago. En escritorio y en móvil. Con eso se define qué se graba y qué fallo hay que arreglar.
3. **URL en vivo registrada y monitoreada.** README y Builder Center con la URL; alarma de 5xx y presupuesto activos; revisión periódica hasta el anuncio de ganadores. Las apps que no están en vivo no pasan a juicio.
4. **E2E y verificaciones antes de congelar.** `npm run check` y `npm run test:e2e` con el stack local activo; revisar que no haya secretos ni datos personales en repo, capturas o video.
5. **Video de menos de 3 minutos.** Arco completo: la hora perdida, el flujo real con los juegos como sobremesa, el respaldo técnico y el cierre emotivo. Con la URL en pantalla y reproducción pública sin login.
6. **Artículo de 500+ palabras.** En inglés (a confirmar), con las secciones que pide el hackathon: visión general y problema, por qué importa, momento «aha», tip o recurso de la comunidad, aprendizajes y qué harías distinto, y costo de mantener la app. Con cifras reales, no estimaciones vagas.
7. **Etiqueta `#daily-life-enhancement` y enlaces completos en Builder Center.** Revisar el formulario completo antes de enviar.

### P0 · Evidencia que alimenta el artículo y la narrativa

- **Medir el costo real.** Hacer tres o cuatro lecturas reales, leer `BedrockInputTokens`, `BedrockOutputTokens`, `ReceiptParseSeconds` y `BillsClosed` con los comandos de `docs/OBSERVABILIDAD.md`, aplicar el precio vigente de Amazon Nova Pro y verificar en facturación que el resto va dentro de la capa gratuita. Anotar también la retención de logs.
- **Medir el tiempo con la app.** Cronometrar una salida real desde la foto hasta el cierre y el resumen, y compararla con la hora perdida de la historia. Publicar solo la medición real.
- **Capturar assets anonimizados:** landing, creación de salida, foto y revisión, varias boletas y pagadores, invitados reclamando en vivo, un clásico con recargo que mueva montos sin cambiar el total, cierre, resumen, pago y el momento del juego. Sin datos personales reales.

### P1 · Lo que más mueve el puntaje y la historia

- **Ejecutar el arco aprobado:** abrir con la historia real y los dos momentos de fricción (en la mesa y en WhatsApp) más la carga de quien siempre lleva la cuenta; mostrar funcionamiento con los juegos integrados como sobremesa y sazón, contando que nacieron de lo que faltaba en las salidas del grupo; cerrar con «La boleta es de todos». No abrir con una lista de funciones ni con los juegos.
- **Cuidar la precisión de los juegos:** en video y artículo, no mezclar la mecánica de los clásicos con la de Ruleta y Cara o sello; mostrar que el total se conserva y por qué es justo.
- **Convertir los fallos del OCR en confianza:** mostrar la revisión y edición como parte del flujo, no como disculpa. Para la toma principal, elegir una boleta que salga bien; si se muestra un fallo, que sea corrección, no bloqueo.
- **Demostrar el «aha»:** «no éramos malos para las cuentas; habíamos perdido el registro compartido» y «el modelo solo transcribe y el código valida».
- **Cerrar la decisión de idioma** y hacer una pasada de edición en inglés para video, artículo y ficha, manteniendo la interfaz en español donde aporte autenticidad.
- **Revisar consistencia:** misma promesa, mismos nombres, mismas cifras y mismos enlaces en video, artículo, README y Builder Center.

### P2 · Solo si sobra tiempo y no pone en riesgo la entrega

- Pulir visualmente el landing o las pantallas que se muestran en el video.
- Agregar una sección breve de screenshots o GIF en el README.
- Mejorar la redacción de errores visibles del OCR sin cambiar el flujo.
- No agregar funcionalidades nuevas después del 3 de enero: el riesgo de romper la demo supera el beneficio.

## 6. Calendario de los 14 días

| Días | Foco | Entregables |
|---|---|---|
| 1 y 2 de enero | Cumplimiento y evidencia | Evidencia del AWS Agent Toolkit; URL en vivo en README; confirmar idioma; presupuesto y alarma de 5xx; revisar campos de Builder Center |
| 3 y 4 de enero | Demo real y costo | Prueba de humo completa en producción con boleta real y dos invitados; E2E local; medición de costo y tiempo; captura de assets anonimizados |
| 5 al 7 de enero | Piezas principales | Guion de escenas para `brag` y render del video; primer borrador del artículo con las cifras medidas; copy de Builder Center y README |
| 8 al 10 de enero | Revisión y cierre | Video final bajo 3:00 con subtítulos y URL final; artículo final de 500+ palabras con todas las secciones; prueba de la skill mencionada en las tres piezas |
| 11 y 12 de enero | Ensayo de entrega | Enlaces públicos, prueba en incógnito y móvil, conteo de palabras, duración, etiqueta de categoría, repo sin secretos, E2E y build finales; congelar código |
| 13 y 14 de enero | Entrega y resguardo | Enviar temprano; confirmar que la app sigue en vivo; monitorear hasta el anuncio de ganadores |
| Semana del 22 de febrero | Resultados | Mantener la app viva y preparar la lista de mejoras para la semana de revisión de finalistas (semana del 1 de febrero) |

## 7. Riesgos actualizados

| Riesgo | Impacto | Mitigación |
|---|---|---|
| El video o el artículo quedan para el final | Alto: es el 25 % de narrativa y requisito obligatorio | Guion y borrador en la primera semana; entregar el 14 de enero con un día de colchón |
| Un fallo del OCR arruina la demo ante el jurado | Alto: afecta utilidad y ejecución | Probar antes con boletas reales, elegir tomas que funcionan, mostrar revisión y edición con naturalidad y no depender de una sola boleta |
| La app en vivo se cae durante el juicio | Alto: requisito eliminatorio | Monitoreo, alarma de 5xx, revisión periódica y modo demo como respaldo de capturas |
| Prueba de la skill en el Agent Toolkit poco convincente | Alto: requisito obligatorio | Clip o captura directa de la instalación y el uso, además del documento y el commit fijado |
| Costo del artículo ausente o inventado | Medio-alto: sección obligatoria y credibilidad | Medir con CloudWatch antes de escribir; si falta una cifra, obtenerla, no estimarla |
| E2E o build roto tras los cambios recientes | Medio | Correr las verificaciones antes de congelar; no tocar código después del 12 de enero salvo bloqueo de demo |
| La categoría Daily life enhancement está saturada | Medio | Historia específica y original; foco en la hora perdida, los varios pagos y los juegos como sobremesa; evitar el cliché de «Splitwise pero…» |
| Se va el tiempo en funciones nuevas | Medio-alto | Congelar alcance: el producto ya está; lo que falta es evidencia y piezas terminadas |
| Logs o métricas fuera de la capa gratuita | Bajo-medio | Presupuesto con alerta, tope de 10 métricas ya respetado, revisar retención de logs de CloudWatch |

## 8. Lista de verificación «listo para ganar»

- [ ] Evidencia directa de la skill de Amplify en el AWS Agent Toolkit, enlazada en README y mencionada en video y artículo.
- [ ] URL en vivo en README y Builder Center; app probada en incógnito y móvil; viva y monitoreada.
- [ ] Prueba de humo completa en producción con boleta real, dos invitados, juego, cierre, resumen y pago.
- [ ] Costo real medido con CloudWatch y precio vigente de Bedrock; capa gratuita verificada.
- [ ] Tiempo real de una salida medido y comparado con la hora perdida de la historia.
- [ ] `npm run check` y `npm run test:e2e` en verde antes de congelar el código.
- [ ] Video de menos de 3 minutos, público, con el arco completo y la URL al final.
- [ ] Artículo de 500+ palabras con las seis secciones exigidas y los juegos bien explicados.
- [ ] Etiqueta única `#daily-life-enhancement` y resto de campos de Builder Center completos.
- [ ] Repo, README, video, artículo y capturas sin secretos ni datos personales reales.
- [ ] Entrega enviada el 14 de enero; app viva hasta la semana del 22 de febrero.
