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

El archivo [`amplify.jsonc`](../amplify.jsonc) es la base de Gen 3. No se usa `amplify.yml`, `amplify/backend.ts` ni la CLI `ampx` de Gen 2. El primer paso no instaló dependencias, cambió sesiones ni habilitó el backend. No se crearon recursos en AWS ni se desplegó nada para preparar el cambio.

## Orden de la migración

1. **Base y evidencia.** Se incorporó la skill y se generó la configuración de Hosting sin credenciales.
2. **Backend y Auth.** Se habilitó Gen 3 y se añadieron las rutas Node del mismo origen. La [guía del SDK](../.agents/skills/aws-amplify/references/backend-sdk-auth.md) distingue una cookie `HttpOnly` de una cookie que guarda el SDK del navegador. Divider usa la cookie que emite el servidor: `HttpOnly`, `Secure` en HTTPS, `SameSite=Lax` y verificación de origen en escrituras.
3. **Cliente y datos.** Se portaron las migraciones a Postgres de Gen 3 y se cambió la SPA al cliente HTTP. Solo iniciar o unirse a una salida crea una sesión. El acceso a las tablas y RPC usa la identidad del invitado y RLS.
4. **Sincronización y boletas.** [Gen 3 no ofrece suscripciones administradas](../.agents/skills/aws-amplify/references/backend-available.md#not-available); la SPA consulta cambios y el lobby tiene un heartbeat que vence. Las fotos pasan por la API antes de llegar al bucket privado. Divider normaliza la transcripción devuelta por Bedrock.
5. **Paquete y corte.** Se preparó el artefacto de Hosting y se migraron las pruebas al servidor del mismo origen. Antes del corte, falta probar una foto real y el flujo entre invitados en `preview` con S3 y Bedrock asociados. El cambio no migra datos históricos ni requiere credenciales AWS para compilar.

## Base fullstack y servidor

Después del paso 1 se habilitó el backend con `aws amplifygen3 local backend add --skip-install` y se apuntó la configuración a la app existente `divider`. El adaptador Node se eligió según [la tabla de adaptadores](../.agents/skills/aws-amplify/references/getting-started.md#framework-adapters) para conservar la SPA de Vite y servir la API bajo el mismo origen.

- [Las reglas de migración y permisos](../.agents/skills/aws-amplify/references/backend-migrations-create.md) guiaron el uso de `migrations/`, las concesiones explícitas, RLS y los identificadores de Auth de tipo `text`.
- [La guía de inicio de sesión en servidor](../.agents/skills/aws-amplify/references/backend-sdk-server.md) guió la emisión de la cookie sin exponerla al JavaScript del navegador.
- [Las integraciones de AWS](../.agents/skills/aws-amplify/references/integration-aws.md) guiaron S3 y Bedrock con el rol del entorno, sin copiar credenciales al repositorio.

La [arquitectura de Amplify y AWS](architecture/AMPLIFY.md) explica los componentes y la ejecución local sin cuenta. La [lista de pasos de consola](architecture/AMPLIFY.md#configuración-en-la-cuenta-para-desplegar) indica cómo asociar una vez por entorno el bucket privado de S3 y el modelo de visión o perfil de inferencia de Bedrock a la app existente.
