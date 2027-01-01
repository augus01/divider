# Feature Specification: Mejora de lectura OCR de boletas chilenas

**Feature Branch**: `001-mejorar-ocr-boletas`  
**Created**: 2026-12-30  
**Status**: Draft  
**Input**: User description: "Mejorar el OCR para boletas chilenas: lectura correcta de subtotales y totales con y sin IVA, propina en boletas de restaurante y cantidad de unidades por ítem, tomando como referencia un conjunto de 15 boletas reales que se leyeron mal."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Lectura exacta de subtotales, totales e IVA en boletas chilenas (Priority: P1)

Cuando una persona fotografía una boleta chilena (de restaurante, comida rápida, cafetería o supermercado) para dividir la cuenta, el sistema lee correctamente el subtotal de consumo, los descuentos y el total a pagar sin propina, sin confundirlos con el monto neto, el monto afecto, el monto exento ni el IVA del 19% que las boletas chilenas imprimen como desglose tributario. Tampoco incluye líneas de medio de pago ni puntos de fidelización como ítems, descuentos ni totales.

**Why this priority**: Si el total impreso o los descuentos quedan mal leídos, la boleta no cuadra en la pantalla de revisión y quien organiza la salida debe corregir montos a mano antes de poder compartir la cuenta.

**Independent Test**: Se puede verificar subiendo fotos de boletas chilenas con desglose tributario (neto, afecto, exento e IVA 19%), descuentos por ítem con y sin línea resumen, y líneas de pago con tarjeta o efectivo; la lectura resultante debe cuadrar con el consumo real sin sumar el IVA ni duplicar descuentos.

**Acceptance Scenarios**:

1. **Given** una boleta chilena con precios IVA incluido y un bloque tributario que muestra «Total afecto» o «Monto neto», «Total exento» e «IVA 19%» junto al «Total» final, **When** el sistema lee la boleta, **Then** toma el total final con IVA incluido como total de la boleta y no suma el IVA por separado ni usa el monto neto como subtotal ni como total.
2. **Given** una boleta con descuentos aplicados en líneas individuales (por ejemplo promociones por producto) y además una línea resumen de «Descuentos» o «Descuento de cliente» al pie, **When** el sistema lee la boleta, **Then** registra cada descuento una sola vez sin duplicar el monto descontado.
3. **Given** una boleta que muestra líneas negativas de pago (como tarjeta de crédito, débito, efectivo) y vuelto, o montos de acumulación de puntos de fidelización, **When** el sistema lee la boleta, **Then** ignora esas líneas y no las incorpora como ítems, descuentos ni total a pagar.
4. **Given** una boleta con un total por comensal impreso al pie (por ejemplo «Total/Comensal»), **When** el sistema lee la boleta, **Then** toma el total de la salida y no el total por comensal.

---

### User Story 2 - Detección y separación confiable de la propina en restaurantes (Priority: P1)

Cuando un grupo sube una pre-cuenta o boleta de restaurante en Chile, el sistema reconoce la propina sugerida o voluntaria sin importar cómo esté impresa, la separa del total de consumo para que no se cobre dos veces, y entrega el total de consumo y la propina listos para revisar.

**Why this priority**: En restaurantes chilenos es habitual que la cuenta muestre «Subtotal», «Propina sugerida (10%)» y «Total (propina incl.)». Si la propina no se detecta o no se separa del total impreso, la cuenta queda descuadrada o termina aplicando propina sobre propina.

**Independent Test**: Se puede verificar con pre-cuentas y boletas de restaurante que muestren propina como monto, como porcentaje (entero o con decimales), como ambos valores en la misma línea, al pie bajo el timbre tributario o con el total final oculto; el total de consumo y la propina sugerida deben quedar correctamente separados en todos los casos.

**Acceptance Scenarios**:

1. **Given** una cuenta de restaurante que muestra «Total (Impuestos Incl.)», «Propina Sugerida 10,00 %» con su monto en pesos, y «Total (Propina Incl.)», **When** el sistema lee la boleta, **Then** registra el total sin propina como total de la boleta y reconoce el 10% de propina sugerida sin duplicarla ni listarla como ítem.
2. **Given** una cuenta donde la propina sugerida está redondeada a la decena (por ejemplo $2.670) mientras el total con propina usa el cálculo exacto sin redondear (por ejemplo $29.337 frente a un subtotal de $26.670), **When** el sistema lee la boleta, **Then** detecta igualmente que el total impreso incluye la propina, deja $26.670 como total sin propina y registra la propina del 10%.
3. **Given** una cuenta donde la línea de propina muestra el porcentaje sin el signo «%» junto al monto (por ejemplo «PROPINA SUGERIDA 10 $1.699»), **When** el sistema lee la boleta, **Then** interpreta $1.699 como monto de propina (10%) y no concatena el 10 con el monto en pesos.
4. **Given** una boleta donde el total final con propina está cortado, en blanco o tapado por un dedo, pero el «SubTotal» de consumo y la «Propina Sugerida» sí son legibles, **When** el sistema lee la boleta, **Then** usa el subtotal legible como total sin propina y conserva la propina sugerida detectada.
5. **Given** una boleta que menciona la propina sugerida solo como porcentaje al pie del documento (incluso debajo del timbre tributario, por ejemplo «Propina Sugerida: 10%»), **When** el sistema lee la boleta, **Then** registra esa propina sugerida y mantiene el total de consumo intacto.
6. **Given** una boleta de restaurante con descuento donde la propina sugerida fue calculada sobre el subtotal previo al descuento (por ejemplo subtotal $53.400, descuento 40% -$21.360, propina sugerida $5.340 y total $37.380), **When** el sistema lee la boleta, **Then** separa correctamente el total de consumo con descuento ($32.040) y toma directamente el monto exacto de propina sugerida impreso en la boleta ($5.340), sin aproximarlo mediante un porcentaje artificial.

---

### User Story 3 - Lectura precisa de la cantidad de unidades por ítem (Priority: P1)

Cuando una boleta incluye ítems con más de una unidad, el sistema identifica correctamente la cantidad de cada línea junto con su precio total de línea (y precio unitario cuando aparece), diferenciando claramente cantidades reales de pesos por kilogramo o números que forman parte del nombre del producto.

**Why this priority**: En una salida grupal, saber cuántas unidades se pidieron de cada ítem (por ejemplo 3 schops, 2 bebidas o 3 pizzas) es clave para que cada integrante entienda qué está reclamando y pueda dividirlo con facilidad.

**Independent Test**: Se puede verificar con boletas que representen cantidades en columna izquierda (`Uds.`), columna central (`CANT`), prefijo multiplicador (`2X1.490`), línea superior (`2 X $1.000`), línea inferior (`3 pc @ 8.490`), notación en línea (`x 2 $5,580`, `1x3490c/u`), además de productos por peso (`0.825 KG`, `0,256 KG X $9.160`) y envases con números en el nombre (`330CC`, `3L`, `450`, `6 CERV`).

**Acceptance Scenarios**:

1. **Given** una cuenta con columna de unidades a la izquierda o al centro (como «Uds.» o «CANT») y productos cuya descripción ocupa más de una línea (por ejemplo sabor o preparación debajo del producto), **When** el sistema lee la boleta, **Then** asocia la cantidad correcta a cada ítem y mantiene el monto total de la línea sin desplazar valores entre filas.
2. **Given** una boleta que expresa la cantidad con multiplicador antes, encima, debajo o al lado del producto (por ejemplo `2X750`, `2 X $1.000`, `2 pc @ 5.490`, `x 2 $5,580` o `3` junto a precio unitario `6.490` y total `19.470`), **When** el sistema lee la boleta, **Then** registra la cantidad entera exacta (2 o 3) y el total de la línea correspondiente, nunca el precio unitario en lugar del total de línea.
3. **Given** un producto vendido por peso (por ejemplo `x 0.825 KG` o `0,256 KG X $9.160`), **When** el sistema lee la boleta, **Then** lo registra como cantidad `1` con su monto total de línea y no convierte los gramos o decimales de peso en cantidad de unidades.
4. **Given** un producto cuyo nombre contiene medidas o cantidades de empaque (como `6 CERV 5G 330CC`, `Q FRESCO 450`, `CREMA 200ML`, `COCA COLA 2L`, `TOLDO 3X3 BL`), **When** el sistema lee la boleta, **Then** mantiene cantidad `1` salvo que exista un indicador explícito de unidades compradas.
5. **Given** una cuenta donde un mismo producto aparece repetido en varias líneas individuales de cantidad `1` (por ejemplo cinco líneas separadas de «Coca Cola Original 35» a $2.700 cada una), **When** el sistema lee la boleta, **Then** conserva cada línea por separado tal como fue impresa para que cada persona pueda elegir su propia unidad.

---

### User Story 4 - Robustez frente a fotos reales de boletas (Priority: P2)

Cuando alguien sube una foto real sacada con el teléfono en un restaurante o tienda —incluyendo fotos giradas, con líneas de agregados en $0 o con otro comprobante visible en la salida—, el sistema lee la boleta con la misma precisión que una foto vertical limpia.

**Why this priority**: En el conjunto real de fallas, la mayoría de las boletas presentan fotos giradas, agregados en $0 intercalados entre productos y comprobantes de tarjeta visibles en el fondo; sin manejar estas condiciones reales, las mejoras de interpretación pierden efectividad en uso cotidiano.

**Independent Test**: Se puede verificar procesando fotos tomadas de lado o rotadas, boletas con múltiples modificadores en $0 (`+PAN BRIOCHE 0`, `KETCHUP 0`, `Michelada $0`) y fotos con un comprobante de tarjeta adicional en el fondo, comprobando que los ítems, cantidades, descuentos, propina y total se lean correctamente.

**Acceptance Scenarios**:

1. **Given** una foto de boleta capturada con orientación rotada o apaisada, **When** el sistema procesa la imagen, **Then** lee sus columnas, cantidades y montos alineados sin perder la correspondencia entre nombre, cantidad y precio.
2. **Given** una cuenta que intercala líneas de valor `$0` (como aderezos, tipo de pan, preparaciones o cortesías de cumpleaños), **When** el sistema lee la boleta, **Then** omite las líneas en `$0` como cobros sin perder ni desplazar los precios ni las cantidades de los ítems adyacentes.
3. **Given** una foto donde aparece la boleta de consumo junto a un comprobante de pago con tarjeta de crédito o débito en segundo plano, **When** el sistema lee la foto, **Then** ignora el comprobante de tarjeta y transcribe únicamente la boleta de consumo.
4. **Given** una foto donde aparecen dos boletas o pre-cuentas completas de consumo lado a lado, **When** el sistema procesa la foto, **Then** lee únicamente la boleta principal más prominente e ignora la boleta secundaria y cualquier comprobante de tarjeta.

---

### Edge Cases

- **Separadores numéricos variados**: Montos chilenos con punto de miles (`$12.990`), con coma de miles (`$5,580`), sin separador (`$3490`), con sufijo `.=` (`$29,337.=`) o seguidos de una marca fiscal de letra (`10.980 D`).
- **Dos líneas de «Subtotal» en una misma cuenta**: Sistemas gastronómicos (como Fudo) que imprimen «Subtotal» antes de la propina y un segundo «Subtotal» después de sumar la propina; el sistema debe identificar el subtotal previo a la propina como base de consumo.
- **Diferencias menores por redondeo de caja**: Boletas donde la suma de montos impresos por línea difiere en unos pocos pesos del total impreso (por ejemplo ajustes de 1 a 3 pesos por cálculo interno de IVA por línea o redondeo de propina a la decena); el sistema no debe romper la detección de propina ni marcar erróneamente el total con propina como si fuera sin propina.
- **Boletas de un solo ítem con múltiples unidades**: Por ejemplo 3 pizzas a $6.490 con total $19.470; no debe confundirse el precio unitario con el total de línea ni omitirse la cantidad `3`.
- **Ítems de valor simbólico**: Ítems promocionales de `$1` (por ejemplo «Palito Parmesano 1x1c/u $1») deben conservarse porque tienen monto distinto de cero y forman parte del total.
- **Texto duplicado o etiqueta «COPIA»**: Boletas marcadas como `** COPIA **` son boletas válidas y deben leerse normalmente.
- **Imágenes que no son boletas o son completamente ilegibles**: Deben seguir siendo rechazadas como no válidas sin inventar ítems ni montos.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sistema DEBE identificar como total de la boleta el monto final de consumo con IVA incluido y sin propina, ignorando como total o subtotal las líneas de desglose tributario chileno («Monto neto», «Neto», «Total afecto», «Total exento», «IVA», «IVA 19%», «Total IVA» y menciones al pie como «El IVA de esta boleta es $...»).
- **FR-002**: El sistema NUNCA DEBE agregar el IVA como un ítem ni sumarlo nuevamente al total en boletas donde los precios de los ítems ya incluyen impuestos (estándar de boletas de consumo en Chile).
- **FR-003**: El sistema DEBE distinguir entre subtotal previo a descuentos/propina, descuentos, propina y total final, evitando usar líneas de medio de pago («T. Crédito», «T. Débito», «Efectivo», «Vuelto», «Por pagar tarjeta», «Total pagos»), puntos de fidelización («Acumulación Mi Club», «Total acumulado») o «Total/Comensal» como ítems, descuentos o totales.
- **FR-004**: El sistema DEBE evitar la duplicación de descuentos cuando una boleta imprime tanto los descuentos detallados por producto como una línea resumen total de descuentos (por ejemplo «Descuentos $» o «Descuento de cliente»).
- **FR-005**: El sistema DEBE extraer la propina sugerida o voluntaria desde cualquiera de los formatos habituales en restaurantes chilenos: monto en pesos, porcentaje entero o decimal (con punto o coma, como `10,00 %`), combinación de porcentaje y monto (con o sin símbolo `%`), o nota al pie del documento bajo el timbre tributario.
- **FR-006**: Cuando el total impreso incluye la propina sugerida, el sistema DEBE descontar la propina para obtener el total de consumo sin propina, tolerando diferencias pequeñas de redondeo (como propinas redondeadas a la decena frente a totales exactos) para no cobrar la propina dos veces.
- **FR-007**: Cuando el total final impreso no es visible (está cortado, tapado o en blanco) pero el subtotal de consumo sí es legible, el sistema DEBE usar ese subtotal (ajustado por descuentos si corresponde) como total de consumo sin propina.
- **FR-008**: Cuando una boleta de restaurante imprime un monto explícito de propina sugerida (en especial en boletas con descuento donde la propina se calculó sobre el subtotal previo al descuento, o con redondeo propio del local), el sistema DEBE conservar y aplicar directamente ese monto exacto de propina sugerida sin distorsionarlo mediante un porcentaje aproximado; cuando la boleta solo indique un porcentaje de propina sin monto, DEBE conservar ese porcentaje.
- **FR-009**: El sistema DEBE extraer la cantidad entera de unidades de cada ítem a partir de todos los formatos comunes en boletas chilenas: columnas de unidades (`Uds.`, `CANT`), multiplicadores prefijos o en línea superior (`2X750`, `2 X $1.000`), líneas secundarias (`3 pc @ 8.490`), notación junto al precio (`x 2 $5,580`, `1x3490c/u`) y descripciones multilínea donde los modificadores aparecen debajo del producto principal.
- **FR-010**: El sistema DEBE registrar cantidad `1` para productos vendidos por peso o fracción (como `0.825 KG` o `0,256 KG X $9.160`) y no interpretar números que pertenecen al formato o tamaño del producto (como `330CC`, `2L`, `450`, `200ML`, `3X3`, `6 CERV`) como cantidad de unidades.
- **FR-011**: El sistema DEBE verificar y mantener coherencia entre cantidad, precio unitario (cuando existe) y monto total de línea, asegurando que el monto de cada ítem corresponda siempre al total de la línea y nunca solo al precio unitario cuando la cantidad es mayor que `1`.
- **FR-012**: El sistema DEBE interpretar correctamente todos los formatos numéricos presentes en boletas chilenas, incluyendo puntos o comas como separador de miles, ausencia de separador, sufijos como `.=` y letras de marca fiscal adyacentes al monto (como `D`).
- **FR-013**: El sistema DEBE preservar líneas separadas cuando un producto aparece impreso varias veces con cantidad `1`, y omitir líneas informativas de costo `$0` (agregados, aderezos o cortesías gratuitas) sin afectar las filas vecinas.
- **FR-014**: El sistema DEBE mantener la precisión de lectura en fotos tomadas en distintas orientaciones (verticales u horizontales/rotadas) y descartar comprobantes de pago con tarjeta visibles junto a la boleta.
- **FR-015**: Cuando una foto contiene dos boletas o pre-cuentas completas de consumo simultáneamente, el sistema DEBE leer únicamente la boleta principal más prominente e ignorar cualquier boleta secundaria o comprobante de pago con tarjeta visible en la misma imagen.

- **FR-016**: La etapa de lectura visual (OCR) DEBE limitarse estrictamente a la extracción literal de los campos impresos en la boleta (sin sumar, restar, multiplicar ni inferir montos); todas las reglas de negocio, sumas, filtros, deduplicación de descuentos, reconciliación de cantidades y separación de propina e IVA DEBEN garantizarse de forma determinista en el código de procesamiento.

### Key Entities

- **Boleta leída**: Resultado estructurado de la lectura de una fotografía de boleta o pre-cuenta; contiene comercio, moneda, lista de ítems consumidos, lista de descuentos, subtotal de consumo, total de consumo sin propina, propina sugerida y estado de cuadratura.
- **Ítem consumido**: Línea de consumo facturable con nombre descriptivo (integrando sus modificadores relevantes si ayudan a identificarlo), cantidad entera de unidades (`>= 1`), precio unitario opcional y monto total de la línea (siempre distinto de cero).
- **Descuento**: Rebaja o promoción aplicable a uno o más ítems o al total de la boleta, con descripción y monto negativo, representada sin duplicar líneas de resumen.
- **Propina sugerida**: Cargo voluntario típico de restaurantes chilenos, separado del total de consumo; puede conservarse como monto exacto en pesos (cuando la boleta imprime el monto sugerido) o como porcentaje (cuando solo se indica un porcentaje o cuando el usuario elige un porcentaje manualmente).
- **Desglose tributario informativo**: Valores de monto neto, afecto, exento e IVA 19% impresos por exigencia tributaria chilena que no alteran el total a pagar cuando los precios ya incluyen IVA.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Sobre el conjunto de referencia de las 15 boletas chilenas reales provistas, al menos 14 de 15 boletas (≥ 93%) entregan el total de consumo sin propina exacto (o dentro de una tolerancia ≤ $5 en boletas cuyo propio impreso tiene ajuste interno de redondeo de caja).
- **SC-002**: Sobre todas las boletas del conjunto de referencia que incluyen propina sugerida o voluntaria (7 de 15), el 100% detecta la propina sin dejarla sumada dentro del total de consumo ni listada como ítem o descuento.
- **SC-003**: Sobre todos los ítems con cantidad mayor a `1` y todos los ítems por peso presentes en el conjunto de referencia, al menos el 95% obtiene la cantidad exacta de unidades (`qty`) y el monto total de línea correcto (y 0% de ítems por peso se leen con cantidades erróneas derivadas de los gramos).
- **SC-004**: En el 100% de las boletas del conjunto de referencia que contienen bloque de IVA / Neto / Afecto, el IVA nunca se suma al total ni se incorpora como ítem, y ningún descuento resumido se contabiliza dos veces.
- **SC-005**: Ninguna imagen no válida o sin boleta legible produce ítems ni totales inventados (0% de falsos positivos en casos de rechazo).

## Assumptions

- El foco principal son boletas electrónicas, pre-cuentas y cuentas de restaurante emitidas en Chile en pesos chilenos (CLP), donde por normativa los precios al consumidor ya incluyen IVA (19%); se conserva la compatibilidad con otras monedas válidas que ya soporta el sistema.
- Cada foto subida corresponde habitualmente a una boleta; las boletas con el mismo producto impreso en múltiples líneas de cantidad `1` se mantienen como filas separadas porque en Divider cada integrante de la salida elige su propio consumo.
- La pantalla de revisión sigue siendo el paso de confirmación donde quien organiza la salida puede ajustar cualquier detalle antes de guardar, por lo que el objetivo es que la lectura inicial llegue cuadrada y con cantidades y propina listas en la gran mayoría de los casos.
- El conjunto de 15 fotografías provistas por el usuario se utilizará como conjunto de referencia y evaluación (y los casos estructurados derivados de ellas como casos de prueba automatizados sin necesidad de subir fotos personales al repositorio).
- Separación estricta de responsabilidades: el lector OCR actúa únicamente como extractor literal de texto impreso, mientras que toda validación, aritmética, suma y regla de interpretación se resuelve y verifica únicamente en código determinista.
