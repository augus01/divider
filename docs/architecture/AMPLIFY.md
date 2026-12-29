# Arquitectura de Divider en Amplify Gen 3

El proyecto usa la app existente **divider**. [`amplify.jsonc`](../../amplify.jsonc) configura el frontend y el backend en Amplify Gen 3, sin archivos ni CLI de Gen 2.

La infraestructura, el esquema y la API se prepararon primero. Después se cambiaron las pantallas y pruebas para usar esa API, sin SDK de Supabase en la SPA. El cambio de código no hace un corte de producción ni transfiere datos históricos.

## Componentes

| Componente | Responsabilidad |
| --- | --- |
| Amplify Gen 3 Hosting | Sirve la SPA de React/Vite compilada en `dist/`. El adaptador Node empaqueta la SPA y enruta `/api/*` al servidor del mismo origen. |
| Amplify Gen 3 Auth | El servidor crea una identidad invitada al iniciar o unirse a una mesa, sin registro visible. El navegador recibe una cookie de sesión `HttpOnly`, `SameSite=Lax` y `Secure` en HTTPS; el token para datos no sale del servidor. Una visita que solo consulta la sesión no crea una identidad. |
| Postgres administrado y Data API | [`migrations/`](../../migrations/) crea el esquema, los permisos explícitos y las políticas RLS. Las operaciones de negocio usan la identidad de la sesión, incluidas las que invocan procedimientos de la base. La identidad de servicio solo provisiona invitados y registra los intentos en un límite atómico de creación y unión. |
| S3 | Guarda fotos en un bucket privado. El servidor verifica que quien sube o lee una foto sea el anfitrión y construye la llave del objeto. No se expone el bucket directamente al navegador. |
| Bedrock | Converse transcribe la imagen con un modelo de visión. El servidor normaliza el resultado con el mismo código que el frontend y lo guarda por el procedimiento `replace_receipt`, que mantiene sus controles de autorización y concurrencia. |
| Sincronización | La mesa y los juegos consultan datos por la API cada 1,5 s, aplican solo cambios detectados, reintentan con mayor espera si hay fallas y liberan las consultas al salir. Los cambios locales se refrescan sin esperar el próximo ciclo. El lobby envía un heartbeat cada 2 s y al cambiar de estado; la presencia caduca en 15 s y solo se muestra a miembros. |

El navegador solo necesita el origen de la aplicación. Las rutas con cambios comprueban el origen y la cookie no se guarda en `localStorage`. No se captura una contraseña del invitado ni se crea sesión al visitar la portada. Si se pierde la cookie no se recupera automáticamente la identidad anterior. No hay copia automática de mesas o fotos históricas de Supabase.

## Qué se puede hacer sin conectar una cuenta AWS

Se puede escribir y compilar el frontend y la API, probar rutas con dobles y levantar el backend de Gen 3 en Docker. No hace falta entregar credenciales ni crear otro proyecto en AWS para eso. El arranque local necesita acceso al registro público donde AWS publica y firma su imagen.

1. Usa Node 24, Docker y una versión de AWS CLI v2 con `aws amplifygen3`.
2. Ejecuta `npm ci` y `DIVIDER_LOCAL_RECEIPTS=1 aws amplifygen3 local run` desde la raíz. La CLI prepara Postgres y Auth locales, aplica las migraciones e inyecta el endpoint y la clave pública en el servidor de Vite.
3. Abre la URL de Vite que imprime la CLI. Vite ejecuta las mismas rutas `/api` que se empaquetan en Hosting. El modo local guarda fotos bajo `.secrets/local-receipts/` y devuelve una transcripción de prueba; no llama a S3 ni Bedrock.
4. Ejecuta `npm run check` y `npm run build`. Para empaquetar Hosting sin desplegar, ejecuta `npm run build:amplify`. Con el stack local activo, ejecuta `aws amplifygen3 local db lint --level error --fail-on error` y `npm run test:e2e`. El stack local de AWS depende de poder descargar la imagen pública; si el registro responde `HTTP 429`, los tests unitarios y el empaquetado siguen disponibles, pero no reemplazan una prueba contra Auth y Data API.

## Configuración en la cuenta para desplegar

No hay que crear otra app Amplify. En la app **divider** conectada al repositorio, prepara primero un entorno de prueba:

1. En la consola de Amplify Gen 3, selecciona la app **divider**, abre el entorno de prueba y en **Integrations** agrega **S3**. Selecciona un bucket existente, privado y cifrado, y acota el permiso a las fotos de Divider. La integración inyecta `BUCKET_NAME` y `BUCKET_REGION`.
2. En el mismo entorno, agrega **Bedrock** en **Integrations** y elige el ARN del modelo de visión o perfil de inferencia. Revisa que esté habilitado para la cuenta; el primer uso o la suscripción de un modelo puede requerir un paso en la consola de Bedrock. La integración aporta `BEDROCK_REGION` y, si se acotó al ARN del modelo o perfil, `BEDROCK_MODEL_ID`. Si no se acota, configura `AI_MODEL_ID`.
3. Verifica un flujo real de boleta y dos invitados en un despliegue de prueba. Mantén los permisos del rol acotados; la API usa la cadena de credenciales del runtime, no claves en el repo ni variables de Vite. Conecta las integraciones al entorno de producción antes de promoverlo.

Consulta [la evidencia de la skill y su versión fijada](../AMPLIFY_SKILL_PROOF.md) para rastrear las decisiones a la documentación de AWS.
