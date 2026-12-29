# Evidencia de uso de la skill de AWS Amplify

Criterio del hackathon: **“Proof that you used the Amplify skill in the AWS Agent Toolkit”**.

- Fuente oficial: [`aws/agent-toolkit-for-aws`](https://github.com/aws/agent-toolkit-for-aws).
- Commit fijado: [`bb7730cef8b40e62e23a09333a738825964460ec`](https://github.com/aws/agent-toolkit-for-aws/commit/bb7730cef8b40e62e23a09333a738825964460ec).
- Ruta original: [`skills/core-skills/aws-amplify/`](https://github.com/aws/agent-toolkit-for-aws/tree/bb7730cef8b40e62e23a09333a738825964460ec/skills/core-skills/aws-amplify). La [copia local](../.agents/skills/aws-amplify/SKILL.md) conserva los archivos de la skill, con la licencia y el aviso de AWS.

## Paso 1: base de Amplify Gen 3

La [guía de configuración local](../.agents/skills/aws-amplify/references/backend-local-setup.md) identifica `local init` como la opción que no crea recursos en AWS. Se usó AWS CLI v2.44.9 desde la raíz del repo:

```bash
AWS_AMPLIFY_TELEMETRY=0 aws amplifygen3 local init --type frontend-only --app divider-builderday --skip-install
```

La CLI devolvió `"ok": true`, `"type": "frontend-only"` y `"config": "amplify.jsonc (created)"`. Se mantuvo la configuración generada para Vite: `npm ci`, `npm run build` y salida en `dist/`; [la tabla de adaptadores](../.agents/skills/aws-amplify/references/getting-started.md#framework-adapters) confirma que Vite no necesita uno. Se añadió `spa_fallback: "/index.html"` según la [guía de rutas](../.agents/skills/aws-amplify/references/core-routes.md), sin un comodín que intercepte los archivos estáticos.

El archivo [`amplify.jsonc`](../amplify.jsonc) es la base de Gen 3. No se usa `amplify.yml`, `amplify/backend.ts` ni la CLI `ampx` de Gen 2. El paso no instala dependencias nuevas, no habilita el backend ni cambia la app, las sesiones de Supabase o el hosting actual. No se crearon recursos en AWS ni se desplegó nada.

## Orden de la migración

1. **Base y evidencia (este PR).** Incorporar la skill y preparar la configuración local, manteniendo los chequeos del repo.
2. **Auth.** Probar el backend Gen 3 con `aws amplifygen3 local backend add --skip-install` en una rama de trabajo. Validar el acceso de invitados por código o QR y su vínculo con los datos antes de reemplazar Auth de Supabase. Elegir y probar el modo de sesión en local y en `preview`: según la [guía del SDK](../.agents/skills/aws-amplify/references/backend-sdk-auth.md), la cookie del backend en el mismo host es `HttpOnly`, pero con el backend desplegado en otro host el SDK usa tokens por defecto. No cambiar a `sessionStore: 'cookie'` suponiendo que protege del acceso por JavaScript: esa cookie no es `HttpOnly`. Si se opta por una cookie de sesión emitida por un servidor del mismo origen, usar `HttpOnly`, `Secure` y `SameSite` y verificar protección contra CSRF, expiración y cierre de sesión. No se introducen cookies en el paso 1.
3. **Data.** Migrar el esquema y probar grants y políticas RLS con usuarios distintos en Postgres. Validar sincronización entre dispositivos: [Gen 3 no ofrece suscripciones en tiempo real administradas](../.agents/skills/aws-amplify/references/backend-available.md#not-available); probar una alternativa antes de retirar Supabase Realtime.
4. **Storage y lectura de boletas.** Evaluar la [integración con un bucket S3 existente](../.agents/skills/aws-amplify/references/integration-aws.md) desde código de servidor. Comprobar el acceso privado a las imágenes y la paridad del flujo de OCR con Bedrock antes de retirar Supabase Storage y su Edge Function.
5. **Hosting y corte.** Validar credenciales con `aws amplifygen3 app list` y, con autorización, probar primero en `preview`. Si el preview todavía usa Supabase, configurar `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` para la compilación; nunca incluir secretos en variables `VITE_*`. Probar el flujo completo en dos dispositivos, definir cómo volver atrás y pedir confirmación antes de desplegar a producción.

## Base fullstack y servidor

Después del paso 1 se habilitó el backend con `aws amplifygen3 local backend add --skip-install` y se apuntó la configuración a la app existente `divider`. El adaptador Node se eligió según [la tabla de adaptadores](../.agents/skills/aws-amplify/references/getting-started.md#framework-adapters) para conservar la SPA de Vite y servir la API bajo el mismo origen.

- [Las reglas de migración y permisos](../.agents/skills/aws-amplify/references/backend-migrations-create.md) guiaron el uso de `migrations/`, las concesiones explícitas, RLS y los identificadores de Auth de tipo `text`.
- [La guía de inicio de sesión en servidor](../.agents/skills/aws-amplify/references/backend-sdk-server.md) guió la emisión de la cookie sin exponerla al JavaScript del navegador.
- [Las integraciones de AWS](../.agents/skills/aws-amplify/references/integration-aws.md) guiaron S3 y Bedrock con el rol del entorno, sin copiar credenciales al repositorio.

La [arquitectura de Amplify y AWS](architecture/AMPLIFY.md) explica los componentes, la ejecución local sin cuenta y los pasos que solo se deben hacer al desplegar.
