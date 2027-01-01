# Decisiones de arquitectura

| ADR | Decisión |
|---|---|
| [01](01-estructura-por-dominio.md) | Estructura por dominio |
| [02](02-datos-solo-en-api.md) | Solo `api/` habla con el servidor |
| [03](03-calculos-puros-en-domain.md) | Los cálculos viven en `domain/` |
| [04](04-reglas-automaticas.md) | Una corrección termina en una regla automática |

## Reglas de Zam que no se adoptaron

| Regla | Motivo |
|---|---|
| Next.js, App Router y renderizado en servidor | Divider es una SPA con Vite |
| Tailwind, shadcn/ui y Base UI | Obliga a rehacer la interfaz |
| TanStack Query, TanStack Table, React Hook Form y Zod | Divider no tiene tablas ni formularios que lo justifiquen |
| Cliente generado desde OpenAPI | El cliente HTTP compartido usa la API del mismo origen (ADR 02) |
| NestJS, Prisma, Firebase y multi-tenant por negocio | La API de Divider corre en Node sobre Amplify Gen 3; las políticas RLS de Postgres aíslan los datos por salida |
| pnpm y Node 22 | El proyecto ya usa npm y Node 24 |
| `noUncheckedIndexedAccess` | Exige revisar gran parte de los cálculos y sus pruebas |
| OpenSpec y Spec Kit | Demasiado proceso para el tamaño del proyecto |
