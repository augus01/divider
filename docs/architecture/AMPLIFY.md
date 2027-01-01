# Arquitectura de Divider en Amplify Gen 3

El proyecto usa la app existente **divider**. [`amplify.jsonc`](../../amplify.jsonc) configura el frontend y el backend en Amplify Gen 3, sin archivos ni CLI de Gen 2.

La infraestructura, el esquema y la API se prepararon primero. Después se cambiaron las pantallas y pruebas para usar la API del mismo origen. Las migraciones crean el esquema, pero no transfieren datos históricos.

## Componentes

| Componente | Responsabilidad |
| --- | --- |
| Amplify Gen 3 Hosting | Sirve la SPA de React/Vite compilada en `dist/`. El adaptador Node empaqueta la SPA y enruta `/api/*` al servidor del mismo origen. `npm run build:amplify` agrega al manifiesto un rewrite SPA (`^/[^.]*$` → `/index.html`) antes del catch-all estático, porque el manifiesto del adaptador no aplica por sí solo `spa_fallback`; así las rutas limpias como `/demo/salidas` o `/b/:id/resumen` cargan la SPA y los archivos con extensión siguen saliendo del hosting estático. |
| Amplify Gen 3 Auth | El servidor crea una identidad invitada al iniciar o unirse a una salida, sin registro visible. El navegador recibe una cookie de sesión `HttpOnly`, `SameSite=Lax`, `Secure` en HTTPS y persistente con el `Max-Age` que entrega Amplify; el token para datos no sale del servidor. Una visita que solo consulta la sesión no crea una identidad. |
| Postgres administrado y Data API | [`migrations/`](../../migrations/) crea el esquema, los permisos explícitos y las políticas RLS. Las operaciones de negocio usan la identidad de la sesión, incluidas las que invocan procedimientos de la base. La identidad de servicio solo provisiona invitados y registra los intentos en un límite atómico de creación y unión. |
| Datos bancarios | `payout_details` guarda los datos de transferencia de quien pagó una boleta. Los lee solo la salida y se borran al marcar el último pago pendiente de esa persona. RLS los oculta al vencer el plazo de 7 días tras el cierre; la purga elimina las filas que queden. |
| S3 | Guarda fotos en un bucket privado. El servidor verifica que quien sube una foto sea el anfitrión y construye la llave del objeto. La foto con la que se leyó una boleta queda en `receipts.photo_path` y la puede ver cualquier integrante de la salida; quien solo mira una salida cerrada con su código, no. No se expone el bucket directamente al navegador. |
| Bedrock | Converse transcribe la imagen con Amazon Nova Pro. El servidor normaliza el resultado con el mismo código que el frontend y lo guarda por el procedimiento `replace_receipt`, que mantiene sus controles de autorización y concurrencia. |
| Sincronización | La salida consulta datos y pagos cada 5 s y los juegos cada 4 s. El lobby envía un heartbeat cada 3 s y al cambiar de estado; la presencia caduca en 15 s y solo se muestra a miembros. Se aplican solo los cambios detectados, las consultas se cancelan al salir y el polling aumenta la espera si falla, respetando `Retry-After` cuando recibe un 429. Los cambios locales se refrescan sin esperar el próximo ciclo. Para las lecturas, cada instancia del servidor comparte las solicitudes de token de una misma sesión y lo reutiliza hasta 30 s, sin superar su vencimiento. |

El navegador solo necesita el origen de la aplicación. Las rutas viven en el pathname, sin `#` (`go` usa `history.pushState` y escucha `popstate`); los enlaces antiguos con `#/` se redirigen a su ruta limpia. Las rutas con cambios comprueban el origen y la cookie no se guarda en `localStorage`. No se captura una contraseña del invitado ni se crea sesión al visitar la portada. Si se pierde la cookie no se recupera automáticamente la identidad anterior.

## Trazabilidad del cambio

1. La [skill oficial de AWS](../AMPLIFY_SKILL_PROOF.md) guio la configuración de Hosting y el empaquetado de Vite y Node en `amplify.jsonc`.
2. `migrations/` trasladó el esquema anterior a Postgres administrado y añadió el heartbeat del lobby y los límites de intentos. `server/auth/` emite y comprueba la sesión invitada, y `server/amplify-manifest.ts` inyecta el fallback SPA en el manifiesto empaquetado.
3. `src/infrastructure/http.ts` conecta la SPA a `/api` sin exponer credenciales de AWS. `server/receipts/services.ts` concentra el acceso a S3 y Bedrock y ofrece un modo local sin AWS.

## Qué se puede hacer sin conectar una cuenta AWS

Se puede escribir y compilar el frontend y la API, probar rutas con dobles y levantar el backend de Gen 3 en Docker. No hace falta entregar credenciales ni crear otro proyecto en AWS para eso. El arranque local necesita acceso al registro público donde AWS publica y firma su imagen.

1. Usa Node 24, Docker y una versión de AWS CLI v2 con `aws amplifygen3`.
2. Ejecuta `npm ci` y `DIVIDER_LOCAL_RECEIPTS=1 aws amplifygen3 local run` desde la raíz. La CLI prepara Postgres y Auth locales, aplica las migraciones e inyecta el endpoint y la clave pública en el servidor de Vite.
3. Abre la URL de Vite que imprime la CLI. Vite ejecuta las mismas rutas `/api` que se empaquetan en Hosting. El modo local guarda fotos bajo `.secrets/local-receipts/` y devuelve una transcripción de prueba; no llama a S3 ni Bedrock.
4. Ejecuta `npm run check` y `npm run build`. Para empaquetar Hosting sin desplegar, ejecuta `npm run build:amplify`. Con el stack local activo, ejecuta `aws amplifygen3 local db lint --level error --fail-on error` y `npm run test:e2e`. El stack local de AWS depende de poder descargar la imagen pública; si el registro responde `HTTP 429`, los tests unitarios y el empaquetado siguen disponibles, pero no reemplazan una prueba contra Auth y Data API.

## Configuración en la cuenta para desplegar

No hay que crear otra app Amplify. En **divider**, la integración `divider-receipts` ya se asoció a `preview` y `production` según la configuración reportada. Esta es la referencia para revisar esa conexión desde **Integrations** o repetirla una sola vez si creas otro entorno:

1. **S3:** selecciona el bucket privado y cifrado `divider-receipts` y acota el permiso a las fotos de Divider. Amplify inyecta `BUCKET_NAME` y `BUCKET_REGION` sin prefijo personalizado. La API no fija el bucket ni la región en el código.
2. **Bedrock:** Divider llama a Converse con el perfil de Amazon Nova Pro para EE. UU. (`us.amazon.nova-pro-v1:0`) por defecto. Una integración Custom puede entregar un ARN de Bedrock en `RESOURCE_ARN`: la API lo usa si falta `BEDROCK_MODEL_ID` o si este contiene el ID base de Nova Pro y el ARN identifica un perfil de inferencia. Si falta `BEDROCK_REGION`, la API toma la región del ARN. Si la integración no provee un modelo, `AI_MODEL_ID` permite cambiar el predeterminado. En regiones de EE. UU., la API convierte los IDs base de Nova Pro y Nova Lite al perfil correspondiente para EE. UU.; para otra geografía, configura un perfil compatible con esa región. Sin integración, el SDK de AWS usa la clave de `AWS_BEARER_TOKEN_BEDROCK`. Si el primer uso requiere activar acceso al modelo en la consola de Bedrock, hazlo antes de probar la app.
   La API registra los errores inesperados como `api.unhandled` y los errores al descargar una foto como `receipt.get`. Los registros incluyen la plantilla de ruta, el nombre del error y, si AWS los entrega, el estado y el ID de la solicitud. Para las denegaciones de acceso y los rechazos de validación de Bedrock, el registro agrega el motivo saneado, el modelo y su región. Ese mensaje extendido es solo para el registro; `preview` y `preview-*` conservan el diagnóstico filtrado en `detail`, y producción devuelve un 502 genérico.
3. Verifica una boleta real y el flujo con dos invitados en `preview` antes de promover. Las claves nunca van en el repo ni en variables de Vite.

El nombre de una integración no cambia los nombres de sus variables; solo lo hace un prefijo configurado explícitamente. Si tienes dudas, verifica los nombres efectivos con `aws amplifygen3 integration get --name divider-receipts` desde tu cuenta. Las pruebas locales sustituyen AWS y no confirman los permisos ni la primera invocación del modelo en esa cuenta.

Consulta [la evidencia de la skill y su versión fijada](../AMPLIFY_SKILL_PROOF.md) para rastrear las decisiones a la documentación de AWS.
