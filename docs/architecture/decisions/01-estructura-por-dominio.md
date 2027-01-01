# ADR 01: Estructura por dominio

**Estado:** aceptada (2026-12-27) · **Origen:** zam-frontend ADR 14, zam-backend D9 y D21

El código se agrupa por lo que hace el producto, no por tipo de archivo.

```
src/
  app/              rutas y estilos globales
  features/<dominio>/
    api/            llamadas a la API del mismo origen
    domain/         tipos y cálculos puros
    hooks/  components/  screens/  lib/
    index.ts        lo único que otro feature puede importar
  components/       interfaz reutilizable, recibe todo por props
  infrastructure/   cliente HTTP compartido
  shared/           utilidades sin dominio
```

- Dominios: `cuenta`, `boletas`, `salida`, `pagos`, `minijuegos`, `salidas` e `inicio`. Las carpetas técnicas van en inglés y las de dominio, en español.
- Las pantallas no se exportan en `index.ts`: `app/` las carga por separado para no agrandar el paquete inicial.
- `npm run deps:check` verifica las direcciones y `test/capas.test.ts` comprueba que cada regla rechaza su caso.
