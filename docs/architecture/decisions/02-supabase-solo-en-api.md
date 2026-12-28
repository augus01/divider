# ADR 02: Solo `api/` habla con Supabase

**Estado:** aceptada (2026-12-27) · **Origen:** zam-frontend ADR 01

Las tablas, RPC, Storage, Realtime y Edge Functions se usan solo desde `features/<dominio>/api/`. Las pantallas y los hooks llaman a esas funciones, y `fetch` directo está prohibido.

Zam genera su cliente desde OpenAPI. Divider no tiene esa API: su frontera es Supabase, con RLS y RPC en Postgres.
