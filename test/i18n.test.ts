import { expect, it } from "vitest";
import { BOLETAS_COPY } from "../src/features/boletas/domain/copy.ts";
import { GRUPOS_COPY } from "../src/features/grupos/domain/copy.ts";
import { HOME_COPY } from "../src/features/inicio/domain/copy.ts";
import { SALIDA_COPY } from "../src/features/salida/domain/copy.ts";
import { SALIDA_DETAIL_COPY } from "../src/features/salida/domain/copyDetail.ts";
import { GAME_TEXT } from "../src/features/minijuegos/domain/gameCopy.ts";
import { MINIGAMES_UI } from "../src/features/minijuegos/domain/uiCopy.ts";
import { PAGOS_COPY } from "../src/features/pagos/domain/copy.ts";
import { PRIVACY_COPY } from "../src/features/privacidad/domain/copy.ts";
import { SALIDAS_COPY } from "../src/features/salidas/domain/copy.ts";
import { SHARED_COPY } from "../src/shared/i18n.ts";

const catalogs = { SHARED_COPY, HOME_COPY, PRIVACY_COPY, SALIDAS_COPY, BOLETAS_COPY, SALIDA_COPY, SALIDA_DETAIL_COPY, PAGOS_COPY, GRUPOS_COPY, MINIGAMES_UI, GAME_TEXT };

/** Todos los textos fijos (no funciones) de un catálogo, con su ruta. */
function strings(value: unknown, path = ""): [string, string][] {
  if (typeof value === "string") return [[path, value]];
  if (Array.isArray(value)) return value.flatMap((v, i) => strings(v, `${path}[${i}]`));
  if (value && typeof value === "object") return Object.entries(value).flatMap(([k, v]) => strings(v, `${path}.${k}`));
  return [];
}

for (const [name, catalog] of Object.entries(catalogs)) {
  const { es, en } = catalog as unknown as Record<"es" | "en", unknown>;

  it(`${name}: español e inglés tienen las mismas claves`, () => {
    expect(strings(en).map(([p]) => p)).toEqual(strings(es).map(([p]) => p));
  });

  it(`${name}: sin emojis ni signos de exclamación`, () => {
    for (const [path, text] of [...strings(es), ...strings(en)]) {
      expect(text, path).not.toMatch(/!|\p{Extended_Pictographic}/u);
    }
  });
}
