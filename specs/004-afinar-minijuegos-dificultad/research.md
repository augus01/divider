# Technical Research: Afinar minijuegos y nivel Difícil

## 1. PRNG determinista a partir del identificador de ronda

- **Decision**: Implementar un generador determinista puro en `src/features/minijuegos/domain/seed.ts` combinando hash FNV-1a de 32 bits (sobre la cadena `${seed}:${salt}`) con el generador `mulberry32`.
- **Rationale**: Es 100% determinista en todos los navegadores y motores JS (usa aritmética entera de 32 bits con `Math.imul` y `>>> 0`), ocupa menos de 30 líneas, no requiere dependencias externas y garantiza que dos teléfonos con el mismo `round.id` produzcan exactamente la misma secuencia de números pseudoaleatorios.
- **Alternatives considered**:
  - Guardar el tablero serializado en JSON dentro de `public.game_rounds`: rechazada porque inflaría la base de datos, acoplaría la migración SQL a cada minijuego y obligaría a cambiar el esquema por cada ajuste visual.
  - `crypto.subtle` / WebCrypto: rechazada porque es asíncrono y complicaría pruebas síncronas puras en `domain/`.

## 2. Transición en la misma tarjeta hacia el carrusel de dificultad

- **Decision**: Convertir `GameConfig.tsx` en un componente de 2 pasos dentro de la misma `ModalSheet` (`step: "game" | "difficulty"`), aceptando un paso inicial opcional (`initialStep`) para que el botón de **Nivel** junto al recargo en el lobby pueda abrir directamente el carrusel de dificultad sin perder el botón de volver. Ambos pasos usan el mismo componente `CoverFlow` de `@/components/CoverFlow`, con una pista deslizante horizontal/fade CSS en la misma tarjeta que se vuelve instantánea bajo `@media (prefers-reduced-motion: reduce)`.
- **Rationale**: Reutiliza exactamente el mismo gesto táctil, flechas de teclado y perspectiva visual del carrusel de juegos que ya conocen los usuarios, cumple al pie de la letra el requerimiento «en la misma card con una transición para llevar a la elección de la dificultad en un carrusel igual que la selección de los juegos» y evita duplicar código de gestos.
- **Alternatives considered**:
  - Un modal separado para dificultad tipo radio-buttons como `RecargoPicker`: rechazada porque contradice el requisito explícito del carrusel en la misma tarjeta.

## 3. Reutilización del motor jugable para Práctica única

- **Decision**: Extraer el motor de juego interactivo de `Reflejos.tsx` a `SkillGame.tsx`, parametrizado por `mode: "round" | "practice"`, `seed`, `game`, `difficulty`, `onComplete` y `onExit`. En `Ronda.tsx`, el botón «Practicar» monta `SkillGame` en modo `"practice"` con una semilla efímera (`practice:${billId}:${readyKey}:${game}:${difficulty}:${Date.now()}`) y registra el uso en `sessionStorage` al iniciar el intento. Si llega una nueva ronda real (`launching`), `Ronda.tsx` desmonta inmediatamente la práctica para mostrar `Countdown`.
- **Rationale**: Garantiza 100% de paridad mecánica entre práctica y ronda real, evita filtrar el tablero de la ronda futura (aún no existe `round.id`) y nunca invoca `submitScore`.
- **Alternatives considered**:
  - Ruta separada `#/b/:id/practica`: rechazada porque complicaría el seguimiento en vivo del lobby (`useRound`) y la interrupción inmediata cuando el anfitrión lanza la ronda real.

## 4. Accesibilidad: daltonismo y movimiento reducido

- **Decision**:
  - **Colores**: mantener 4 tintas sin verde (`Azul #4d8dff`, `Amarillo #ffd23f`, `Rojo #ff5e3a`, `Blanco #ffffff`) con contraste WCAG AA+ sobre `#16161a` y texto `#0a0a0b` sobre cada botón, además de etiqueta textual en todos los botones.
  - **Reflejos señal falsa**: usar fondo índigo `#4b4cf0` con texto blanco `#ffffff`, símbolo de equis (`✕` SVG) y título «Señal falsa» + subtítulo «No toques», contrastando por tono, luminosidad, forma y texto frente al verde `#2ee59d` + rayo + «Toca.».
  - **Memoria**: 8 formas geométricas inconfundibles (círculo, cuadrado, triángulo, estrella, corazón, luna, rombo, cruz) con colores diferenciados.
  - **El distinto**: variación pura de luminosidad sobre un mismo tono violeta (`hsl(hue 85% 55%)` vs `hsl(hue 85% (55 + delta)%)`), perceptible incluso con acromatopsia.
  - **Movimiento reducido**: hook `useReducedMotion()` escuchando `window.matchMedia("(prefers-reduced-motion: reduce)")` para detener el desplazamiento de los últimos 3 blancos en Puntería Difícil, y reglas CSS `@media (prefers-reduced-motion: reduce)` que desactivan la transición del selector juego→dificultad y reemplazan el escalado de Latido por cambio de borde/opacidad sin desplazamiento.
- **Rationale**: Cumple criterios de accesibilidad real sin degradar la jugabilidad ni depender exclusivamente del color o del movimiento.

## 5. Rangos de puntaje por nivel y alineación TS / SQL

- **Decision**: Definir `bounds: Record<GameDifficulty, { min: number; max: number }>` en `GAMES` (`src/features/minijuegos/domain/games.ts`), ampliar el `CHECK` de `public.game_scores.score_ms` a `0..9000` y validar los rangos exactos por `(r.game, r.difficulty)` dentro de `public.submit_game_score`. Añadir una prueba unitaria en `games.test.ts` que lee la migración SQL y verifica que todos los rangos `min`/`max` coinciden con `GAMES`.
- **Rationale**: Sigue el patrón probado de `src/shared/retention.test.ts` (ADR 04): cualquier desfase futuro entre TypeScript y PostgreSQL falla inmediatamente en `npm test`.

## 6. Seguridad y límite de peticiones

- **Decision**: Añadir la acción `'game'` (60 peticiones/minuto por sujeto) en `private.guest_rate_limits` y `public.take_guest_rate_limit`, registrar `flip_round_coin` en `procedures` de `server/data.ts` (faltante en `main`), y aplicar `consumeRateLimit(config, "game", rateSubject(req))` a `rpc/create_game_round`, `rpc/submit_game_score` y `rpc/flip_round_coin`. Mantener intactas las políticas RLS de `game_rounds`, `game_scores` y `lobby_presence` y revocar/otorgar permisos exactos en la firma actualizada de `create_game_round`.
- **Rationale**: Protege todos los endpoints de escritura de minijuegos contra abuso con el mismo mecanismo ya validado en `join`, `demo` y `claim`, sin limitar el polling de lectura ni las partidas normales.
