import { expect, it } from "vitest";
import { browserCookie, demoBrowserCookie } from "./session.ts";

const token = "amplifygen3.session_token=abc123";

it("conserva el Max-Age para que la cookie sobreviva al cierre del navegador", () => {
  const lines = ["otra=cosa; Path=/", `${token}; Max-Age=34560000; Path=/; HttpOnly; SameSite=Lax`];
  expect(browserCookie(lines, true)).toBe(
    `${token}; Path=/; Max-Age=34560000; HttpOnly; SameSite=Lax; Secure`,
  );
});

it("ignora un Max-Age inválido y descarta la cookie con prefijo seguro en HTTP", () => {
  expect(browserCookie([`${token}; Max-Age=0; Path=/`], false)).toBe(
    `${token}; Path=/; HttpOnly; SameSite=Lax`,
  );
  expect(browserCookie([`${token}; Max-Age=-5; Path=/`], true)).toBe(
    `${token}; Path=/; HttpOnly; SameSite=Lax; Secure`,
  );
  expect(browserCookie(["__Host-amplifygen3.session_token=abc123; Max-Age=60"], false)).toBeNull();
});

it("crea una cookie demo de sesión, sin Max-Age y con el par codificado", () => {
  const encoded = Buffer.from(token, "utf8").toString("base64url");
  expect(demoBrowserCookie([`${token}; Max-Age=34560000; Path=/`], false)).toBe(
    `divider_demo_session=${encoded}; Path=/; HttpOnly; SameSite=Lax`,
  );
  expect(demoBrowserCookie([`${token}; Max-Age=60; Path=/`], true)).toBe(
    `divider_demo_session=${encoded}; Path=/; HttpOnly; SameSite=Lax; Secure`,
  );
  expect(demoBrowserCookie(["__Host-amplifygen3.session_token=abc123; Max-Age=60"], false)).toBeNull();
});
