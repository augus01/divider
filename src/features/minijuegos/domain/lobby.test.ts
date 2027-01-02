import { describe, expect, it } from "vitest";
import { lobbyKey, lobbyStatus } from "./lobby";

const members = [
  { user_id: "a", name: "Augusto" },
  { user_id: "c", name: "Camila" },
  { user_id: "d", name: "Diego" },
];

describe("lobbyStatus", () => {
  it("cuenta listo solo a quien confirmó para esta partida", () => {
    const key = lobbyKey("r1");
    const s = lobbyStatus(members, [{ uid: "a", readyFor: key }, { uid: "c", readyFor: lobbyKey(null) }], "a", key);
    expect(s.rows.map((r) => r.state)).toEqual(["ready", "present", "away"]);
    expect(s.rows[0].isHost).toBe(true);
    expect(s).toMatchObject({ readyCount: 1, total: 2, allReady: false, waiting: ["Camila"] });
  });

  it("habilita el inicio cuando todos los integrantes están listos", () => {
    const key = lobbyKey(null);
    const s = lobbyStatus(members, members.map((m) => ({ uid: m.user_id, readyFor: key })), "a", key);
    expect(s).toMatchObject({ readyCount: 3, allReady: true, waiting: [] });
  });

  it("ignora a quien está conectado sin ser integrante y no deja partir una salida vacía", () => {
    const key = lobbyKey(null);
    expect(lobbyStatus([members[0]], [{ uid: "a", readyFor: key }, { uid: "x", readyFor: key }], "a", key))
      .toMatchObject({ readyCount: 1, total: 1, allReady: true });
    expect(lobbyStatus([], [], "a", key).allReady).toBe(false);
  });

  it("deja partir sin quien se desconectó y lo vuelve a contar cuando regresa", () => {
    const key = lobbyKey(null);
    const gone = lobbyStatus(members, [{ uid: "a", readyFor: key }, { uid: "c", readyFor: key }], "a", key);
    expect(gone.rows[2].state).toBe("away");
    expect(gone).toMatchObject({ readyCount: 2, total: 2, allReady: true, waiting: [] });
    const back = lobbyStatus(members, [{ uid: "a", readyFor: key }, { uid: "c", readyFor: key }, { uid: "d", readyFor: null }], "a", key);
    expect(back).toMatchObject({ readyCount: 2, total: 3, allReady: false, waiting: ["Diego"] });
  });

  it("no da la sala por lista antes de conocer la presencia de los integrantes", () => {
    const key = lobbyKey("r1");
    expect(lobbyStatus(members, [{ uid: "a", readyFor: key }], "a", key, false))
      .toMatchObject({ readyCount: 1, total: 1, allReady: false });
    expect(lobbyStatus(members, members.map((m) => ({ uid: m.user_id, readyFor: key })), "a", key, false).allReady).toBe(false);
    expect(lobbyStatus(members, members.map((m) => ({ uid: m.user_id, readyFor: key })), "a", key, true).allReady).toBe(true);
  });

  it("al partir una ronda los listos anteriores caducan", () => {
    const before = lobbyKey(null);
    const s = lobbyStatus(members, members.map((m) => ({ uid: m.user_id, readyFor: before })), "a", lobbyKey("r1"));
    expect(s.readyCount).toBe(0);
  });
});
