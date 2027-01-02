export type LobbyPresence = { uid: string; readyFor?: string | null };
export type LobbyState = "ready" | "present" | "away";
export type LobbyRow = { uid: string; name: string; isHost: boolean; state: LobbyState };

/** Para qué partida vale un «listo»: la que sigue a la última ronda jugada. Al partir una ronda, los listos anteriores caducan. */
export const lobbyKey = (latestRoundId: string | null | undefined) => latestRoundId ?? "primera";

/** Quién está listo, quién está conectado sin confirmar y quién falta, sobre todos los integrantes de la salida. */
export function lobbyStatus(
  members: { user_id: string; name: string }[],
  presences: LobbyPresence[],
  hostId: string,
  key: string,
  presenceLoaded = true,
) {
  const byUid = new Map(presences.map((p) => [p.uid, p]));
  const rows: LobbyRow[] = members.map((m) => {
    const p = byUid.get(m.user_id);
    return {
      uid: m.user_id,
      name: m.name,
      isHost: m.user_id === hostId,
      state: !p ? "away" : p.readyFor === key ? "ready" : "present",
    };
  });
  // Solo cuenta quien está en la sala: quien no ha entrado o se desconectó no frena la partida.
  const inRoom = rows.filter((r) => r.state !== "away");
  const readyCount = inRoom.filter((r) => r.state === "ready").length;
  return {
    rows,
    readyCount,
    total: inRoom.length,
    allReady: presenceLoaded && inRoom.length > 0 && readyCount === inRoom.length,
    waiting: inRoom.filter((r) => r.state !== "ready").map((r) => r.name),
  };
}
