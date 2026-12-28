# ADR 04: Una corrección termina en una regla automática

**Estado:** aceptada (2026-12-27) · **Origen:** zam-backend `docs/development/reglas-automaticas.md`

Cuando un error se repite, se corrige con una API que lo impida, una regla de Oxlint o dependency-cruiser, o una prueba en `test/`, en ese orden. El mensaje de la regla dice cómo corregirlo.

`npm run check` corre lint, tipos, capas y pruebas. El hook `.githooks/pre-push` lo ejecuta antes de cada push y se activa con `npm install`.

Las excepciones de lint están en `.oxlintrc.json`, limitadas al archivo que las necesita salvo cinco reglas apagadas en todo el proyecto: `react/set-state-in-effect`, `react/refs`, `jsx-a11y/prefer-tag-over-role`, `jsx-a11y/no-autofocus` y `jsx-a11y/autocomplete-valid`. El código anterior no las cumple y corregirlo cambia comportamiento.
