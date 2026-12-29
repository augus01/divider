# Divider: guía para quien cambia el código

Las decisiones y sus motivos están en [`docs/architecture/decisions/`](docs/architecture/decisions/README.md). Si algo aquí las contradice, manda el ADR.

- El código nuevo va en `src/features/<dominio>/`. De otro feature se importa solo `@/features/<dominio>`.
- La API del mismo origen se llama solo desde `features/<dominio>/api/`.
- Los cálculos van en `domain/`, sin React ni red, con pruebas.
- `src/components/` recibe todo por props.
- Exporta con nombre, sin `export default`. Usa `type`, no `interface`; evita `any` y `!`.
- Un archivo tiene 300 líneas como máximo, sin contar comentarios ni líneas en blanco.
- Los textos van en español de Chile, con tuteo y mayúscula solo inicial, sin emojis ni exclamaciones.
- Una pantalla que carga datos muestra un error con «Reintentar» si fallan.
- Las dependencias llevan versión exacta.

Antes de subir un cambio corre `npm run check`. Si toca un flujo, corre también `npm run test:e2e` (ver [README](README.md#verificaciones)).
