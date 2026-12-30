import { expect, test, type Response } from "@playwright/test";

test("la landing carga al instante sin spinner y todas sus capturas (01 a 04) se muestran sin quedar en blanco", async ({ page }) => {
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 1280, height: 800 },
  ]) {
    await page.setViewportSize(viewport);
    const imageResponses = new Map<string, { status: number; contentType: string | null }>();
    const onResponse = (response: Response) => {
      const url = response.url();
      if (url.includes("/pantallas/")) {
        imageResponses.set(new URL(url).pathname, {
          status: response.status(),
          contentType: response.headers()["content-type"] ?? null,
        });
      }
    };
    page.on("response", onResponse);

    try {
      await page.goto("/");
      await expect(page.locator(".logo-loader")).toHaveCount(0);
      await expect(page.getByRole("heading", { name: /La boleta es de todos/ })).toBeVisible();

      const images = page.locator("#pantallas img");
      await expect(images).toHaveCount(4);

      const states = await images.evaluateAll(async (elements) => {
        return Promise.all(elements.map(async (node) => {
          const img = node as HTMLImageElement;
          if (!img.complete) {
            await new Promise<void>((resolve) => {
              img.addEventListener("load", () => resolve(), { once: true });
              img.addEventListener("error", () => resolve(), { once: true });
            });
          }
          const rect = img.getBoundingClientRect();
          // Verifica que la imagen decodificada no sea un lienzo blanco uniforme.
          let nonWhitePixels = 0;
          if (img.naturalWidth > 0 && img.naturalHeight > 0) {
            const canvas = document.createElement("canvas");
            canvas.width = 64;
            canvas.height = 128;
            const ctx = canvas.getContext("2d");
            if (ctx) {
              ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
              const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
              for (let i = 0; i < data.length; i += 4) {
                if (data[i] < 245 || data[i + 1] < 245 || data[i + 2] < 245) nonWhitePixels++;
              }
            }
          }
          return {
            src: img.getAttribute("src"),
            loading: img.getAttribute("loading"),
            complete: img.complete,
            naturalWidth: img.naturalWidth,
            naturalHeight: img.naturalHeight,
            width: rect.width,
            height: rect.height,
            nonWhitePixels,
          };
        }));
      });

      expect(states.map((s) => s.src)).toEqual([
        "/pantallas/salidas.png",
        "/pantallas/foto.png",
        "/pantallas/verificar.png",
        "/pantallas/qr.png",
      ]);

      for (const state of states) {
        expect(state.loading, `${state.src} no debe tener carga diferida`).not.toBe("lazy");
        expect(state.complete, `${state.src} debe terminar de cargar`).toBe(true);
        expect(state.naturalWidth, `${state.src} debe tener ancho real`).toBeGreaterThan(0);
        expect(state.naturalHeight, `${state.src} debe tener alto real`).toBeGreaterThan(0);
        expect(state.width, `${state.src} debe ocupar ancho visible`).toBeGreaterThan(0);
        expect(state.height, `${state.src} debe ocupar alto visible`).toBeGreaterThan(0);
        expect(state.nonWhitePixels, `${state.src} no puede salir en blanco`).toBeGreaterThan(100);
        const res = imageResponses.get(state.src!);
        if (res) {
          expect([200, 304], `${state.src} debe responder 200 o 304`).toContain(res.status);
          if (res.status === 200) {
            expect(res.contentType ?? "", `${state.src} debe servirse como imagen`).toContain("image/");
          }
        }
      }

      // #/como-funciona sigue funcionando igual que /.
      await page.goto("/#/como-funciona");
      await expect(page.getByRole("heading", { name: /La boleta es de todos/ })).toBeVisible();
      await expect(page.locator("#pantallas img")).toHaveCount(4);
    } finally {
      page.off("response", onResponse);
    }
  }
});
