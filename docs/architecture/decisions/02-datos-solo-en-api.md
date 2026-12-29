# ADR 02: Solo `api/` habla con el servidor

**Estado:** aceptada (2026-12-27) · **Origen:** zam-frontend ADR 01

Las sesiones, las consultas (incluyendo polling), las RPC y las operaciones de boletas se llaman desde `features/<dominio>/api/`. Las pantallas y los hooks usan esas funciones; solo el cliente compartido en `src/infrastructure/http.ts` hace `fetch` en el navegador.

La frontera del navegador es `/api/*` del mismo origen. El servidor traduce la cookie de sesión a la identidad que usa Postgres con RLS y RPC; S3 y Bedrock quedan del lado del servidor.
