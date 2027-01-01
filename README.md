# Divider

**La boleta es de todos.** Divider sirve para dividir los gastos de una salida de amigos, familia o compañeros de trabajo: fotografía la boleta, comparte el link y cada uno toca lo que consumió.

## Cómo funciona
1. El anfitrión fotografía la boleta. El navegador comprime la foto y la API la guarda en un bucket S3 privado.
2. La API pide a Amazon Nova Pro en Bedrock que la transcriba con Converse. El modelo **solo transcribe**.
3. El código normaliza los montos y valida que ítems − descuentos = total. Si no cuadra, se ajusta a mano.
4. Los datos viven en Postgres con RLS: solo los miembros de la cuenta pueden leerla.
5. Una salida puede tener varias boletas, cada una por ítem o en partes iguales. Todas suman a un solo monto por persona. El anfitrión marca quién pagó cada una y la salida calcula quién le transfiere a quién.
6. Cada boleta tiene su propia propina: 10% si la boleta la sugiere aparte, 0% si no la menciona o ya viene en el total. El anfitrión puede cambiarla.
7. Quien pagó pega el texto con sus datos de transferencia, como se lo da su banco, y el código lo separa. Al cerrar la cuenta, cada uno los copia o comparte desde el resumen y marca «Ya pagué»; quien recibe ve en vivo quién falta. Los datos se borran cuando todos le pagan o a los 7 días del cierre.

## Stack
Vite · React · TypeScript · Amplify Gen 3 (Hosting, Node, Auth, Postgres y Data API) · Amazon S3 · Amazon Bedrock

## Estructura

El código de la SPA se organiza por dominio en `src/features/`. Las rutas de la API están en `server/` y el esquema de Amplify en `migrations/`. Consulta la [arquitectura de Amplify](docs/architecture/AMPLIFY.md), [las reglas del repo](AGENTS.md) y [sus motivos](docs/architecture/decisions/README.md).

## Desarrollo

Requisitos: Node.js 24, npm, Docker y una AWS CLI v2 que incluya `aws amplifygen3`. El backend local no requiere credenciales de una cuenta AWS.

```bash
npm ci
DIVIDER_LOCAL_RECEIPTS=1 aws amplifygen3 local run
```

Abre la URL de Vite que muestra la CLI. Amplify le pasa al servidor local la URL y la clave pública del backend; no se incluyen en el bundle de la SPA. El modo local guarda fotos en disco y usa una transcripción de prueba.

## Verificaciones

```bash
npm run check                # lint, tipos, capas y pruebas; también corre antes de cada push
npm run build                # comprueba tipos y genera dist/
npm run build:amplify        # genera el paquete de Hosting en .amplify/
aws amplifygen3 local db lint --level error --fail-on error
npx playwright install chromium
npm run test:e2e
aws amplifygen3 local stop
```

Ejecuta el lint de base y Playwright con el stack local activo. Playwright sirve su propia compilación y usa el endpoint local en `amplify.local.json` (o `AMPLIFY_BACKEND_URL` si lo indicas). Las pruebas usan Auth y Postgres locales; el guardado de fotos en disco y el OCR de prueba no llaman a AWS.

## Despliegue

Usa la app de Amplify Gen 3 existente, **divider**. La [guía de consola](docs/architecture/AMPLIFY.md#configuración-en-la-cuenta-para-desplegar) explica cómo revisar el bucket privado `divider-receipts` y el acceso de Bedrock a Amazon Nova Pro. Prueba una boleta real y el flujo con dos invitados en `preview` antes de promover a producción. Las migraciones no transfieren salidas, identidades ni fotos históricas de Supabase.

## Hackathon

Divider postula en la categoría Daily life enhancement (`#daily-life-enhancement`) del hackathon [Amplify your ideas](docs/HACKATHON.md) de AWS Builder Center. Las reglas, requisitos, criterios de juicio, fechas y premios están guardados en [docs/HACKATHON.md](docs/HACKATHON.md).

## Licencia

El proyecto se distribuye bajo la [licencia MIT](LICENSE). La skill copiada en `.agents/skills/aws-amplify/` conserva su [licencia Apache 2.0 de AWS](.agents/skills/aws-amplify/LICENSE).
