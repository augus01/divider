# Research: Grupos recurrentes, resumen para compartir, observabilidad, juegos en demo y soltar unidades

**Date**: 2026-12-30 | **Spec**: [spec.md](./spec.md)

## 1. Grupos recurrentes sin cuentas y saldo acumulado

- **Decision**: Crear un nuevo dominio `src/features/grupos/` respaldado por tablas `public.groups`, `public.group_members` y la columna `public.bills.group_id` (`on delete set null`). Toda lectura de tablas se protege con RLS usando `private.is_group_member(group_id)` y toda escritura pasa por RPCs `security definer` (`create_group`, `join_group`, `create_group_bill`) con límite de frecuencia `group` en `take_guest_rate_limit`.
- **Rationale**: Reutiliza exactamente la misma sesión de invitado (`auth.uid()`), el patrón de código corto de 6 caracteres (`upper(substr(md5(gen_random_uuid()::text), 1, 6))`) y los patrones de RLS/RPC existentes en Divider sin introducir cuentas ni contraseñas. Al crear una salida desde un grupo, `create_group_bill` inserta a todos los integrantes del grupo en `bill_members` en la misma transacción, de modo que la salida aparece en «Mis salidas» de cada integrante sin escanear otro QR.
- **Saldo acumulado**: Un RPC de solo lectura `get_group_ledger(p_group_id)` verifica `private.is_group_member(p_group_id)` y entrega las salidas cerradas del grupo (con `bill_members`, `receipts` y `transfer_payments`). El cálculo puro `computeGroupBalances` en `src/features/grupos/domain/balance.ts` usa `settleUp` de `@/features/cuenta` para calcular las transferencias de cada salida cerrada, descuenta las ya marcadas como pagadas y netea los saldos mutuos entre pares.
- **Retención de 90 días**: Se agrega `GROUP_INACTIVE_DAYS = 90` en `src/shared/retention.ts`, `when 'group' then return interval '90 days';` en `private.retention(kind text)` y `delete from public.groups where last_activity_at + private.retention('group') <= now()` en `private.purge_expired()`. Un trigger `after insert or update of status on public.bills` actualiza `groups.last_activity_at = now()` automáticamente.
- **Alternatives considered**: Calcular el saldo acumulado en SQL duplicando `settleUp` (rechazado por duplicar lógica de negocio que según ADR 03 vive en `domain/` con pruebas); exigir login/correo para grupos (rechazado por el requisito explícito de mantener sesión de invitado).

## 2. Resumen para enviar por WhatsApp con Nova Pro y validación numérica

- **Decision**: Exponer `POST /api/bills/:billId/summary` en `server/summary.ts` protegido por sesión, membresía en la salida cerrada (vía `userData` + RLS) y rate limit `summary` (20/min). El módulo puro `src/shared/summary.ts` calcula los montos exactos (total, cuánto pone cada uno, transferencias) desde los datos cerrados de la salida, arma la plantilla fija determinista (`buildFixedSummary`) y valida estrictamente todos los montos presentes en la redacción de Nova Pro (`verifySummaryNumbers`).
- **Rationale**: Garantiza cero alucinaciones numéricas (el código calcula y valida; Bedrock solo redacta en tono chileno cercano). Si Bedrock falla, tarda más de 12 s, no está configurado (modo local) o altera/omite/inventa cualquier monto, el servidor devuelve automáticamente la plantilla fija. Los datos bancarios nunca se envían a Bedrock: en el cliente (`ShareSummarySheet.tsx`), una casilla desmarcada por defecto («Incluir datos para transferir») anexa los datos bancarios vigentes de manera determinista al texto final.
- **Alternatives considered**: Enviar datos bancarios a Bedrock para que los incorpore al texto (rechazado por privacidad y riesgo de alterar números de cuenta o RUT); redactar únicamente en el cliente sin servidor (rechazado porque Bedrock requiere credenciales de servidor y validación centralizada).

## 3. CloudWatch EMF y `docs/OBSERVABILIDAD.md`

- **Decision**: Crear `server/metrics.ts` que escribe líneas JSON conformes al estándar CloudWatch Embedded Metric Format (EMF) directamente a `process.stdout.write(JSON.stringify(payload) + "\n")`. En Amplify Gen 3, según `.agents/skills/aws-amplify/references/logs.md`, los logs `runtime` (stdout/stderr) nunca tienen sampling (100%) y llegan a CloudWatch Logs, donde CloudWatch extrae automáticamente las métricas EMF.
- **Métricas propias (6 métricas <= tope de 10)**:
  Namespace `Divider/App`, dimensión única fija `[["Environment"]]`:
  1. `ReceiptsParsed` (`Count`)
  2. `ReceiptParseSeconds` (`Seconds`)
  3. `ReceiptsBalancedWithoutEdit` (`Count`)
  4. `BedrockInputTokens` (`Count`)
  5. `BedrockOutputTokens` (`Count`)
  6. `BillsClosed` (`Count`)
- **Rationale**: Con 6 métricas y 1 valor de dimensión (`Environment`) por entorno desplegado, se garantiza quedar bajo el tope de 10 métricas propias de la capa gratuita de CloudWatch. Usar `process.stdout.write` evita conflictos con la regla `no-console` de oxlint y garantiza una sola línea JSON limpia por evento. Para `docs/OBSERVABILIDAD.md`, el dashboard combina `Divider/App` con las métricas nativas de `AWS/AmplifyGen3` documentadas en `metrics.md` (`WebRequests`, `Web5xxErrors`, `BackendRequests`, `Backend5xxErrors`, `WebLatency`, `BackendLatency`), y la alarma 5xx usa `TreatMissingData: "notBreaching"` exactamente como recomienda `metrics.md`.
- **Alternatives considered**: Usar `PutMetricData` SDK directo (rechazado por latencia en request path, costo de llamadas API y permisos IAM adicionales; EMF es asíncrono vía stdout).

## 4. Juegos en la salida demo (Cata, Benja y Sofi)

- **Decision**: Ajustar `game_scores` para referenciar `public.bill_members(bill_id, user_id)` en lugar de `auth."user"(id)` y proteger `game_rounds.target_user_id` mediante trigger de validación contra `bill_members` + restricción `is_demo = true` para `demo:*`. Agregar `flip_round_coin` a la lista blanca `procedures` en `server/data.ts` (corrección necesaria para Cara o sello) y agregar tres RPCs exclusivos de demo (`demo_lobby_ready`, `demo_submit_score`, `demo_flip_coin`) con rate limit `demo`, verificación de `host_id = auth.uid()` e `is_demo = true`.
- **Rationale**: Mantiene la garantía en base de datos de que los usuarios simulados (`demo:cata`, `demo:benja`, `demo:sofi`) jamás pueden existir en salidas reales. En el cliente, el dominio puro `src/features/minijuegos/domain/demoGames.ts` genera puntajes humanos creíbles dentro de rangos normales para cada uno de los 8 juegos cronometrados/tablero y elecciones aleatorias para Cara o sello; el hook `useDemoGames` coordina la entrada/listo en el lobby y el envío escalonado de resultados durante la ronda (incluidos Ruleta y Cara o sello), reutilizando íntegramente `computeLeaderboard` y `computeRoundSurcharge` para que el recargo funcione igual que en una salida real.
- **Alternatives considered**: Simular resultados solo en memoria del navegador (rechazado porque no persistiría en `game_scores`/`game_rounds`, no sobreviviría recargas ni se reflejaría en el cierre y el recargo en `close_bill`).

## 5. UX para soltar unidades en ítems con cantidad

- **Decision**: En `src/features/salida/components/ItemList.tsx`, para ítems con `qty > 1`:
  - Cuando `myShares > 0 && remaining === 0` (todas las unidades ya están tomadas): reemplazar el stepper `− N +` (donde `+` salía deshabilitado) por un botón limpio **`Soltar`** (si `myShares === 1`) o **`Soltar 1`** (si `myShares > 1`).
  - Cuando `myShares > 0 && remaining > 0`: mantener el stepper `− N +` ya que ambos botones están activos y permiten ajustar unidades.
  - Cuando `multiUnit && owners.length > 1`: mover el botón **`Editar división`** del anfitrión desde la fila superior hacia el bloque expandido de participantes (`Entre N personas`), eliminando el ruido visual en la fila superior sin quitar capacidad al anfitrión.
- **Rationale**: Atiende directamente el problema observado en producción (en `Limonada ×2` con 2 unidades ya tomadas aparecían `+` deshabilitado y `Editar división` compitiendo en la fila principal). Soltar queda en un toque, claro y sin controles inútiles.
- **Alternatives considered**: Quitar por completo `Editar división` en ítems con unidades (rechazado porque el anfitrión puede necesitar repartir igualmente un ítem multi-unidad entre todos, ej. 3 personas compartiendo 2 pizzas).
