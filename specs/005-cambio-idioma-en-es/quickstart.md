# Quickstart: Validación de selector de idioma ES / EN y traducción completa

## Prerrequisitos

- Node 24 y dependencias instaladas (`npm install`).
- Para `npm run test:e2e`, pila local de Amplify Gen 3 corriendo (como describe `README.md`).

## 1. Validación estática, capas y pruebas unitarias

```powershell
npm run check
```

Valida:
- `oxlint` (incluyendo límite de 300 líneas efectivas, sin `export default`, `type`, sin `any`/`!`).
- `tsc -b` (paridad de claves `es`/`en` en todos los catálogos tipados).
- `depcruise` (fronteras ADR 01–04).
- `vitest run src server test` (incluye `locale.test.ts`, pruebas de paridad/estilo de traducciones, `summary.test.ts` en inglés y `server/summary.test.ts`).

## 2. Validación de extremo a extremo

```powershell
npm run test:e2e
```

Valida:
- Todas las suites existentes en español por defecto (cero regresiones).
- `e2e/language-toggle.spec.ts`:
  - Presencia del selector `ES / EN` en portada, Mis salidas, salida (320 px, 390 px, 1280 px sin desborde horizontal), pasos de boleta, grupos, minijuegos y privacidad.
  - Cambio inmediato a inglés y vuelta a español sin perder la sesión ni la ruta.
  - Persistencia tras recargar la página y actualización de `<html lang="en">`.
  - Inicio directo en inglés con `/?lang=en`.
  - Recorrido completo de una salida demo, boletas, resumen, compartir resumen, grupos y minijuegos en inglés.

## 3. Prueba manual rápida (perspectiva jurado AWS)

1. Abrir `/?lang=en` o hacer clic en `EN` en la barra superior de la portada.
2. Confirmar que toda la landing, botones y sección de juegos aparecen en inglés.
3. Hacer clic en **Try without a receipt** (`Probar sin boleta`), recorrer **Receipts**, **Summary**, **Games** (abrir carrusel de juegos/dificultad y practicar), **QR** y **My outings** / **Groups**.
4. Alternar `ES` ↔ `EN` desde la barra superior de cualquier pantalla y confirmar actualización instantánea.
