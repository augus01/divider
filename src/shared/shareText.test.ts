import { afterEach, expect, it, vi } from "vitest";
import { copyText, shareText } from "./shareText";

afterEach(() => vi.unstubAllGlobals());

it("comparte solo el texto con el menú del teléfono", async () => {
  const share = vi.fn().mockResolvedValue(undefined);
  const writeText = vi.fn();
  vi.stubGlobal("navigator", { share, clipboard: { writeText } });
  expect(await shareText("datos")).toBeNull();
  expect(share).toHaveBeenCalledWith({ text: "datos" });
  expect(writeText).not.toHaveBeenCalled();
});

it("no copia si la persona cierra el menú", async () => {
  const writeText = vi.fn();
  vi.stubGlobal("navigator", { share: vi.fn().mockRejectedValue(new DOMException("", "AbortError")), clipboard: { writeText } });
  expect(await shareText("datos")).toBeNull();
  expect(writeText).not.toHaveBeenCalled();
});

it("copia si no hay menú para compartir y avisa si no pudo", async () => {
  const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("denied"));
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  expect(await shareText("datos")).toBe("Datos copiados");
  expect(writeText).toHaveBeenCalledWith("datos");
  expect(await copyText("datos")).toBe("No pudimos copiar los datos.");
});
