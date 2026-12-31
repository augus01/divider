import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DOCUMENT_META,
  getLocale,
  initLocale,
  LOCALE_STORAGE_KEY,
  parseLocale,
  resolveInitialLocale,
  setLocale,
  subscribeLocale,
} from "./locale";

describe("locale", () => {
  beforeEach(() => {
    setLocale("es");
  });

  it("normaliza valores soportados y rechaza idiomas desconocidos", () => {
    expect(parseLocale("es")).toBe("es");
    expect(parseLocale("EN")).toBe("en");
    expect(parseLocale(" en ")).toBe("en");
    expect(parseLocale("fr")).toBeNull();
    expect(parseLocale("")).toBeNull();
    expect(parseLocale(null)).toBeNull();
  });

  it("resuelve precedencia entre parámetro ?lang=, valor guardado y español por defecto", () => {
    expect(resolveInitialLocale("", null)).toBe("es");
    expect(resolveInitialLocale("", "en")).toBe("en");
    expect(resolveInitialLocale("?lang=en", "es")).toBe("en");
    expect(resolveInitialLocale("?lang=es", "en")).toBe("es");
    expect(resolveInitialLocale("?lang=fr", "en")).toBe("en");
    expect(resolveInitialLocale("?lang=fr", "pt")).toBe("es");
  });

  it("notifica a suscriptores solo cuando cambia y resiste errores de localStorage", () => {
    const listener = vi.fn();
    const unsub = subscribeLocale(listener);
    const fakeStorage = {
      getItem: vi.fn(() => { throw new Error("blocked"); }),
      setItem: vi.fn(() => { throw new Error("blocked"); }),
    };
    vi.stubGlobal("localStorage", fakeStorage);
    try {
      setLocale("en");
      expect(getLocale()).toBe("en");
      expect(listener).toHaveBeenCalledTimes(1);

      setLocale("en");
      expect(listener).toHaveBeenCalledTimes(1);

      setLocale("es");
      expect(getLocale()).toBe("es");
      expect(listener).toHaveBeenCalledTimes(2);
    } finally {
      unsub();
      vi.unstubAllGlobals();
    }
  });

  it("lee ?lang=en en initLocale, persiste en localStorage y actualiza el documento", () => {
    const store = new Map<string, string>();
    const metaDesc = { setAttribute: vi.fn() };
    const doc = {
      documentElement: { lang: "es" },
      title: "",
      querySelector: vi.fn(() => metaDesc),
    };
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
    });
    vi.stubGlobal("location", { search: "?lang=en" });
    vi.stubGlobal("document", doc);
    try {
      expect(initLocale()).toBe("en");
      expect(store.get(LOCALE_STORAGE_KEY)).toBe("en");
      expect(doc.documentElement.lang).toBe("en");
      expect(doc.title).toBe(DOCUMENT_META.en.title);
      expect(metaDesc.setAttribute).toHaveBeenCalledWith("content", DOCUMENT_META.en.description);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
