import type { CSSProperties, ReactNode } from "react";
import { useLocale } from "@/shared/useLocale";
import type { GameDifficulty, GameKind } from "../domain/games";

/** `ink` es el color de los textos sobre `bg`, dentro del juego. */
type Cover = { bg: string; ink: string; art: ReactNode };

/** Trazos que toman el color del texto cuando el juego invierte sus colores. */
const LINE = { fill: "var(--fg, #0a0a0b)" };

const spot = (x: number, y: number, r: number, fill: string) => <circle key={`${x}-${y}-${r}`} cx={x} cy={y} r={r} fill={fill} />;

function ColorCoverArt() {
  const locale = useLocale();
  return (
    <>
      <text x="60" y="58" textAnchor="middle" fontFamily="Outfit, Geist, sans-serif" fontWeight="700" fontSize="36" letterSpacing="-1" fill="#4d8dff">
        {locale === "en" ? "Red" : "Rojo"}
      </text>
      {["#4d8dff", "#ffd23f", "#ff5e3a", "#ffffff"].map((c, i) => spot(24 + i * 24, 86, 9, c))}
    </>
  );
}
const tile = (i: number, fill: string) =>
  <rect key={i} x={20 + (i % 3) * 28} y={20 + Math.floor(i / 3) * 28} width="24" height="24" rx="5" fill={fill} />;

/** Portada de cada juego: un color de fondo y un dibujo plano que muestra qué se hace. */
export const COVERS: Record<GameKind, Cover> = {
  reflejos: {
    bg: "#2ee59d",
    ink: "#0a0a0b",
    art: <path d="M68 12 30 66h24l-8 42 44-60H64z" style={LINE} />,
  },
  pulso: {
    bg: "#ff5a1f",
    ink: "#0a0a0b",
    art: (
      <>
        <rect x="53" y="14" width="14" height="12" rx="3" style={LINE} />
        <circle cx="60" cy="66" r="40" style={LINE} />
        {spot(60, 66, 32, "#fff0e8")}
        <path d="M60 66V34a32 32 0 0 1 0 64z" fill="#ffb81c" />
        <path d="M60 66v26" stroke="#0a0a0b" strokeWidth="6" strokeLinecap="round" />
        {spot(60, 66, 5, "#0a0a0b")}
      </>
    ),
  },
  latido: {
    bg: "#ff9ec4",
    ink: "#4a0620",
    art: (
      <>
        <path d="M60 102C22 76 14 56 20 40c7-18 30-19 40 0 10-19 33-18 40 0 6 16-2 36-40 62z" fill="#d81e5b" />
        <path d="M12 62h28l8-16 12 32 10-22 5 6h33" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
  },
  punteria: {
    bg: "#4b4cf0",
    ink: "#ffffff",
    art: <>{[[44, "#fff"], [33, "#ff5a1f"], [22, "#fff"], [11, "#ff5a1f"]].map(([r, fill]) => spot(60, 60, Number(r), String(fill)))}</>,
  },
  orden: {
    bg: "#ffd23f",
    ink: "#0a0a0b",
    art: (
      <>
        <path d="M30 86 60 60l30-28" stroke="#0a0a0b" strokeWidth="5" strokeDasharray="2 10" strokeLinecap="round" />
        {[[28, 88, 1], [60, 60, 2], [92, 32, 3]].map(([x, y, n]) => (
          <g key={n}>
            {spot(x, y, 19, "#0a0a0b")}
            <text x={x} y={y + 9} textAnchor="middle" fontFamily="Outfit, Geist, sans-serif" fontWeight="700" fontSize="26" fill="#ffd23f">{n}</text>
          </g>
        ))}
      </>
    ),
  },
  colores: {
    bg: "#16161a",
    ink: "#ffffff",
    art: <ColorCoverArt />,
  },
  memoria: {
    bg: "#0f7b6c",
    ink: "#ffffff",
    art: (
      <>
        <g transform="rotate(-10 40 62)">
          <rect x="18" y="32" width="44" height="60" rx="8" fill="#fff" />
          <path d="m40 46 5 10 11 2-8 8 2 11-10-5-10 5 2-11-8-8 11-2z" fill="#ff5a1f" />
        </g>
        <g transform="rotate(10 82 62)">
          <rect x="60" y="30" width="44" height="60" rx="8" fill="#b4f7c4" />
          <text x="82" y="71" textAnchor="middle" fontFamily="Outfit, Geist, sans-serif" fontWeight="700" fontSize="32" fill="#0f7b6c">?</text>
        </g>
      </>
    ),
  },
  distinto: {
    bg: "#e9e2ff",
    ink: "#2a1373",
    art: <>{Array.from({ length: 9 }, (_, i) => tile(i, i === 5 ? "#b79bff" : "#6b3df5"))}</>,
  },
  ruleta: {
    bg: "#c81d4e",
    ink: "#ffffff",
    art: (
      <>
        <circle cx="60" cy="64" r="40" fill="#18181b" />
        <path d="M60 64V26a38 38 0 0 1 38 38z" fill="#ffd23f" />
        <path d="M60 64h38a38 38 0 0 1-38 38z" fill="#2ee59d" />
        <path d="M60 64v38a38 38 0 0 1-38-38z" fill="#ff5a1f" />
        <path d="M60 64H22a38 38 0 0 1 38-38z" fill="#4b4cf0" />
        {spot(60, 64, 11, "#ffffff")}
        {spot(60, 64, 5, "#18181b")}
        <path d="M52 14h16l-8 14z" fill="#ffffff" />
      </>
    ),
  },
  moneda: {
    bg: "#0b6bcb",
    ink: "#ffffff",
    art: (
      <>
        {spot(60, 60, 38, "#f59e0b")}
        {spot(60, 60, 30, "#ffd23f")}
        <circle cx="60" cy="60" r="24" fill="none" stroke="#b45309" strokeWidth="3" strokeDasharray="5 5" />
        <path d="m60 44 4.5 9.5 10.5 1.5-7.5 7.3 1.8 10.4L60 67.8l-9.3 4.9 1.8-10.4-7.5-7.3 10.5-1.5z" fill="#b45309" />
      </>
    ),
  },
};

export const DIFFICULTY_COVERS: Record<GameDifficulty, { bg: string; art: ReactNode }> = {
  normal: {
    bg: "#2ee59d",
    art: (
      <>
        <circle cx="60" cy="60" r="38" fill="#0a0a0b" />
        <path d="M44 62 55 73 78 48" fill="none" stroke="#2ee59d" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
  },
  dificil: {
    bg: "#ff5a1f",
    art: (
      <>
        <circle cx="60" cy="60" r="40" fill="#18181b" />
        <path d="M66 26 42 62h16l-6 32 28-40H62z" fill="#ffd23f" />
        <circle cx="30" cy="30" r="7" fill="#fff" />
        <circle cx="90" cy="90" r="7" fill="#fff" />
      </>
    ),
  },
};

/** Colores de la portada como variables, para vestir las pantallas del juego. */
export const gameColors = (game: GameKind) => ({ "--tint": COVERS[game].bg, "--tint-ink": COVERS[game].ink }) as CSSProperties;

/** El dibujo de la portada sin su fondo, para ponerlo sobre una pantalla del mismo color. */
export function GameArt({ game, beat, reducedMotion = false }: { game: GameKind; beat?: number; reducedMotion?: boolean }) {
  const pulseOn = beat != null && beat % 2 === 0;
  const style: CSSProperties | undefined = beat == null
    ? undefined
    : reducedMotion
      ? { opacity: pulseOn ? 1 : 0.45 }
      : { transform: `scale(${pulseOn ? 1.14 : 1})` };
  return (
    <svg viewBox="8 8 104 104" className="game-art" aria-hidden="true" style={style}>
      {COVERS[game].art}
    </svg>
  );
}

/** Símbolo de señal falsa en Reflejos Difícil (forma + color alto contraste, apto para daltonismo). */
export function DecoyArt() {
  return (
    <svg viewBox="8 8 104 104" className="game-art" aria-hidden="true">
      <circle cx="60" cy="60" r="42" fill="none" stroke="#ffffff" strokeWidth="8" strokeDasharray="10 8" />
      <path d="M40 40 80 80M80 40 40 80" stroke="#ffffff" strokeWidth="10" strokeLinecap="round" />
    </svg>
  );
}

export function GameCover({ game }: { game: GameKind }) {
  const { bg, art } = COVERS[game];
  return (
    <svg viewBox="0 0 120 120" className="game-cover" aria-hidden="true">
      <rect width="120" height="120" fill={bg} />
      {art}
    </svg>
  );
}

export function DifficultyCover({ difficulty }: { difficulty: GameDifficulty }) {
  const { bg, art } = DIFFICULTY_COVERS[difficulty];
  return (
    <svg viewBox="0 0 120 120" className="game-cover" aria-hidden="true">
      <rect width="120" height="120" fill={bg} />
      {art}
    </svg>
  );
}
