import { useEffect, useState } from "react";
import { LanguageToggle } from "@/components/LanguageToggle";
import { Mark } from "@/components/Logo";
import type { Member } from "@/features/cuenta";
import { setLocale } from "@/shared/locale";
import { go } from "@/shared/navigation";
import { useLocale } from "@/shared/useLocale";
import { gameTitle } from "../domain/gameCopy";
import { playsRound, type GameRound } from "../domain/games";
import { MINIGAMES_UI } from "../domain/uiCopy";
import { gameColors } from "./GameCover";

const SLICE_COLORS = ["#ffd23f", "#2ee59d", "#ff5a1f", "#4b4cf0", "#ff9ec4", "#38bdf8", "#a855f7", "#fb923c"];
const SPIN_MS = 4000;

function polar(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function slicePath(cx: number, cy: number, r: number, startDeg: number, endDeg: number) {
  const start = polar(cx, cy, r, startDeg);
  const end = polar(cx, cy, r, endDeg);
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)} Z`;
}

function shortName(name: string) {
  const clean = name.trim();
  return clean.length > 10 ? `${clean.slice(0, 9)}…` : clean;
}

/** Pantalla de juego de Ruleta: gira sincronizada hacia el ganador guardado en servidor. */
export function RuletaGame({ round, members, uid, billId }: {
  round: GameRound; members: Member[]; uid: string; billId: string;
}) {
  const locale = useLocale();
  const t = MINIGAMES_UI[locale];
  const players = members
    .filter((m) => playsRound(m.user_id, m.joined_at, round))
    .sort((a, b) => a.user_id.localeCompare(b.user_id));
  const winnerIndex = Math.max(0, players.findIndex((p) => p.user_id === round.target_user_id));
  const winner = players[winnerIndex];
  const sliceDeg = players.length > 0 ? 360 / players.length : 360;
  const targetAngle = 360 * 5 + (360 - (winnerIndex + 0.5) * sliceDeg);

  const [spinning, setSpinning] = useState(false);
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setSpinning(true);
      setSettled(true);
      return;
    }
    setSpinning(false);
    setSettled(false);
    const startTimer = window.setTimeout(() => setSpinning(true), 120);
    const endTimer = window.setTimeout(() => setSettled(true), SPIN_MS + 220);
    return () => {
      window.clearTimeout(startTimer);
      window.clearTimeout(endTimer);
    };
  }, [round.id]);

  const isWinner = winner?.user_id === uid;
  const headline = !settled ? t.spinning : isWinner ? t.youPayNothing : t.otherPaysNothing(winner?.name ?? t.winnerFallback);
  const sub = !settled ? t.rouletteWaitSub : isWinner ? t.rouletteWinSelf : t.rouletteWinOther;

  return (
    <div className="game done" style={gameColors("ruleta")}>
      <div className="topbar">
        <span className="brand" style={{ color: "inherit" }}><Mark /><span>Divider</span></span>
        <div className="row" style={{ gap: 8 }}>
          <span className="mono" style={{ fontSize: 13, fontWeight: 500, letterSpacing: ".04em" }}>{t.rouletteTag}</span>
          <LanguageToggle locale={locale} onChange={setLocale} tone="dark" />
        </div>
      </div>

      <div className="row" style={{ gap: 8, marginTop: 20 }}><span className="seg" /></div>
      <p className="mono" style={{ marginTop: 24, fontSize: 13, fontWeight: 500, letterSpacing: ".04em" }}>{gameTitle("ruleta", locale)}</p>

      <div className="chance-stage" aria-live="polite">
        <div className="wheel-wrap" aria-hidden="true">
          <div className="wheel-pointer" />
          <svg
            viewBox="0 0 220 220"
            className="wheel-svg"
            style={{ transform: `rotate(${spinning ? targetAngle : 0}deg)` }}
          >
            <circle cx="110" cy="110" r="106" fill="#18181b" />
            {players.map((player, i) => {
              const start = i * sliceDeg;
              const end = (i + 1) * sliceDeg;
              const mid = start + sliceDeg / 2;
              const pos = polar(110, 110, 64, mid);
              const fill = SLICE_COLORS[i % SLICE_COLORS.length];
              return (
                <g key={player.user_id}>
                  <path d={slicePath(110, 110, 100, start, end)} fill={fill} stroke="#18181b" strokeWidth="2.5" />
                  <text
                    x={pos.x}
                    y={pos.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    transform={`rotate(${mid} ${pos.x.toFixed(1)} ${pos.y.toFixed(1)})`}
                    fontFamily="Outfit, Geist, sans-serif"
                    fontWeight="700"
                    fontSize={players.length > 6 ? "11" : "13"}
                    fill="#0a0a0b"
                  >
                    {shortName(player.user_id === uid ? t.you : player.name)}
                  </text>
                </g>
              );
            })}
            <circle cx="110" cy="110" r="16" fill="#ffffff" stroke="#18181b" strokeWidth="3" />
            <circle cx="110" cy="110" r="6" fill="#18181b" />
          </svg>
        </div>

        <h1 className="big chance-title">{headline}</h1>
        <p className="chance-sub">{sub}</p>
      </div>

      <div className="stack" style={{ gap: 10 }}>
        {settled ? (
          <>
            <button type="button" className="btn btn-primary btn-block" onClick={() => go(`/b/${billId}/ranking`)}>
              {t.viewResult}
            </button>
            <button type="button" className="btn btn-ghost btn-block" onClick={() => go(`/b/${billId}/resumen`)}>
              {t.viewFinalSummary}
            </button>
          </>
        ) : (
          <p className="mono" style={{ textAlign: "center", fontSize: 13 }}>
            {t.participantsCount(players.length)}
          </p>
        )}
      </div>
    </div>
  );
}
