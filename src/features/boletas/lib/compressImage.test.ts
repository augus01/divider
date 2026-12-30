import { afterEach, describe, expect, it, vi } from "vitest";
import { compressImage } from "./compressImage";

afterEach(() => {
  vi.unstubAllGlobals();
});

function stubCanvas(bitmapWidth: number, bitmapHeight: number) {
  const drawImage = vi.fn();
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => ({ drawImage }),
    toBlob: (cb: (blob: Blob | null) => void, type: string, quality: number) => {
      cb(new Blob([`${type}:${quality}`], { type }));
    },
  };
  const createImageBitmapMock = vi.fn().mockResolvedValue({ width: bitmapWidth, height: bitmapHeight });
  vi.stubGlobal("createImageBitmap", createImageBitmapMock);
  vi.stubGlobal("document", { createElement: () => canvas });
  return { canvas, drawImage, createImageBitmapMock };
}

describe("compressImage", () => {
  it("escala fotos grandes hasta 2048px respetando orientación EXIF", async () => {
    const { canvas, drawImage, createImageBitmapMock } = stubCanvas(3024, 4032);
    const result = await compressImage(new Blob(["img"], { type: "image/jpeg" }));
    expect(createImageBitmapMock).toHaveBeenCalledWith(expect.any(Blob), { imageOrientation: "from-image" });
    expect(canvas.width).toBe(1536);
    expect(canvas.height).toBe(2048);
    expect(drawImage).toHaveBeenCalledWith({ width: 3024, height: 4032 }, 0, 0, 1536, 2048);
    expect(result.type).toBe("image/jpeg");
  });

  it("hace fallback si createImageBitmap rechaza el parámetro de opciones", async () => {
    const { canvas, createImageBitmapMock } = stubCanvas(1200, 1600);
    createImageBitmapMock
      .mockRejectedValueOnce(new TypeError("unsupported options"))
      .mockResolvedValueOnce({ width: 1200, height: 1600 });
    await compressImage(new Blob(["img"], { type: "image/jpeg" }));
    expect(createImageBitmapMock).toHaveBeenCalledTimes(2);
    expect(canvas.width).toBe(1200);
    expect(canvas.height).toBe(1600);
  });
});
