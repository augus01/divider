import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { HomeCopy, OccasionId } from "../domain/copy";

const TINT: Record<OccasionId, { bg: string; ink: string }> = {
  comida: { bg: "#ffd23f", ink: "#0a0a0b" },
  asado: { bg: "#ff5a1f", ink: "#0a0a0b" },
  viaje: { bg: "#4b4cf0", ink: "#ffffff" },
  regalo: { bg: "#ff9ec4", ink: "#4a0620" },
  casa: { bg: "#2ee59d", ink: "#0a0a0b" },
  panorama: { bg: "#16161a", ink: "#ffffff" },
  cumple: { bg: "#b9a3ff", ink: "#1d0f4a" },
  pega: { bg: "#a8d5ff", ink: "#0b2a4a" },
  fiestas: { bg: "#d7263d", ink: "#ffffff" },
  futbol: { bg: "#9be58a", ink: "#0a0a0b" },
  matrimonio: { bg: "#f4e0ad", ink: "#463300" },
  mascotas: { bg: "#38bdb0", ink: "#042e2b" },
};

const TRACK_COPIES = ["first", "second"] as const;

const SCENES: Record<OccasionId, ReactNode> = {
  comida: (
    <>
      <circle cx="46" cy="48" r="25" fill="#ffffff" opacity=".94" />
      <circle cx="46" cy="48" r="16" fill="none" stroke="#0a0a0b" strokeWidth="2.5" opacity=".3" />
      <path d="M78 24h16l-4 38H82z" fill="#ffffff" opacity=".94" />
      <path d="M75 26h22M79 24v18M89 24v18" stroke="#0a0a0b" strokeWidth="3" strokeLinecap="round" opacity=".35" />
      <path d="M18 24v22M13 24v13M23 24v13" stroke="#ffffff" strokeWidth="3.5" strokeLinecap="round" />
    </>
  ),
  asado: (
    <>
      <path d="M32 42c0-9 8-9 8-17M50 42c0-9 8-9 8-17M68 42c0-9 8-9 8-17" fill="none" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" />
      <rect x="20" y="44" width="80" height="17" rx="8" fill="#ffffff" opacity=".94" />
      <circle cx="38" cy="52" r="4" fill="#ff5a1f" />
      <circle cx="58" cy="52" r="4" fill="#ff5a1f" />
      <circle cx="78" cy="52" r="4" fill="#ff5a1f" />
      <path d="M34 64v9M86 64v9" stroke="#0a0a0b" strokeWidth="4" strokeLinecap="round" opacity=".5" />
    </>
  ),
  viaje: (
    <>
      <path d="M8 68 36 32l22 26" fill="#ffffff" opacity=".22" />
      <path d="M46 68 72 38l22 30" fill="#ffffff" opacity=".16" />
      <rect x="24" y="52" width="58" height="19" rx="8" fill="#ffffff" opacity=".95" />
      <path d="M37 52 45 39h26l8 13" fill="#ffffff" opacity=".95" />
      <circle cx="40" cy="73" r="8" fill="#ffffff" />
      <circle cx="68" cy="73" r="8" fill="#ffffff" />
      <circle cx="40" cy="73" r="3" fill="#4b4cf0" />
      <circle cx="68" cy="73" r="3" fill="#4b4cf0" />
    </>
  ),
  regalo: (
    <>
      <rect x="30" y="42" width="60" height="36" rx="6" fill="#ffffff" opacity=".95" />
      <rect x="24" y="32" width="72" height="16" rx="5" fill="#ffffff" opacity=".95" />
      <rect x="55" y="32" width="10" height="46" fill="#c81d4e" />
      <path d="M60 32c-6-12-22-10-18 0M60 32c6-12 22-10 18 0" fill="none" stroke="#c81d4e" strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  casa: (
    <>
      <path d="M22 46 60 18l38 28v34H22z" fill="#ffffff" opacity=".95" />
      <rect x="52" y="58" width="16" height="22" fill="#0f7b6c" opacity=".8" />
      <rect x="34" y="50" width="12" height="12" rx="2" fill="#0f7b6c" opacity=".55" />
      <rect x="74" y="50" width="12" height="12" rx="2" fill="#0f7b6c" opacity=".55" />
    </>
  ),
  panorama: (
    <>
      <rect x="24" y="30" width="46" height="34" rx="6" fill="#ffffff" opacity=".95" transform="rotate(-8 47 47)" />
      <rect x="48" y="36" width="46" height="34" rx="6" fill="#ffd23f" transform="rotate(7 71 53)" />
      <path d="M62 48v12l10-6z" fill="#0a0a0b" />
      <path d="M32 42h22M32 50h16" stroke="#0a0a0b" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  cumple: (
    <>
      <path d="M20 68V56M100 64V52" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity=".55" />
      <circle cx="20" cy="44" r="12" fill="#ffffff" opacity=".95" />
      <circle cx="100" cy="40" r="12" fill="#ffd23f" opacity=".95" />
      <rect x="34" y="54" width="52" height="24" rx="6" fill="#ffffff" opacity=".95" />
      <rect x="34" y="54" width="52" height="8" rx="4" fill="#ffc2e2" />
      <path d="M46 54v-9M60 54v-9M74 54v-9" stroke="#0a0a0b" strokeWidth="3" strokeLinecap="round" opacity=".55" />
      <circle cx="46" cy="42" r="3" fill="#ffd23f" />
      <circle cx="60" cy="42" r="3" fill="#ffd23f" />
      <circle cx="74" cy="42" r="3" fill="#ffd23f" />
    </>
  ),
  pega: (
    <>
      <rect x="26" y="40" width="42" height="32" rx="6" fill="#ffffff" opacity=".95" />
      <path d="M68 46h10a9 9 0 0 1 0 18H68" fill="none" stroke="#ffffff" strokeWidth="5" />
      <path d="M38 32c0-5 5-5 5-10M50 32c0-5 5-5 5-10" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity=".65" />
      <rect x="58" y="64" width="44" height="16" rx="4" fill="#ffffff" opacity=".55" transform="rotate(-6 80 72)" />
    </>
  ),
  fiestas: (
    <>
      <path d="M22 55c10-19 44-19 54 0-8 18-46 18-54 0z" fill="#ffffff" opacity=".95" />
      <path d="M31 55c7 7 29 7 36 0" fill="none" stroke="#d7263d" strokeWidth="3" strokeLinecap="round" />
      <path d="M88 20v42" stroke="#ffffff" strokeWidth="3.5" strokeLinecap="round" />
      <rect x="88" y="20" width="17" height="11" fill="#ffffff" />
      <rect x="88" y="25.5" width="17" height="5.5" fill="#d7263d" />
      <rect x="88" y="20" width="9" height="5.5" fill="#4b4cf0" />
    </>
  ),
  futbol: (
    <>
      <circle cx="60" cy="48" r="26" fill="#ffffff" opacity=".96" />
      <path d="m60 35 10 7-4 13H54l-4-13z" fill="#0a0a0b" opacity=".72" />
      <path d="M60 22v10M34 42l12 5M86 42l-12 5M41 68l9-8M79 68l-9-8" stroke="#0a0a0b" strokeWidth="2.5" strokeLinecap="round" opacity=".4" />
    </>
  ),
  matrimonio: (
    <>
      <circle cx="46" cy="54" r="17" fill="none" stroke="#ffffff" strokeWidth="6" />
      <circle cx="74" cy="54" r="17" fill="none" stroke="#ffd23f" strokeWidth="6" />
      <path d="M60 16l5 8-5 8-5-8z" fill="#ffffff" opacity=".95" />
    </>
  ),
  mascotas: (
    <>
      <ellipse cx="60" cy="54" rx="19" ry="15" fill="#ffffff" opacity=".95" />
      <circle cx="36" cy="38" r="8" fill="#ffffff" opacity=".95" />
      <circle cx="52" cy="26" r="8" fill="#ffffff" opacity=".95" />
      <circle cx="70" cy="26" r="8" fill="#ffffff" opacity=".95" />
      <circle cx="86" cy="38" r="8" fill="#ffffff" opacity=".95" />
    </>
  ),
};

/** Selector gráfico de ocasiones: pestañas con escena y ejemplo de lo que se divide. */
export function OccasionShowcase({ t }: { t: HomeCopy }) {
  const [selected, setSelected] = useState<OccasionId>("comida");
  const [paused, setPaused] = useState(false);
  const resumeTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => { if (resumeTimer.current) window.clearTimeout(resumeTimer.current); }, []);
  const pause = () => {
    setPaused(true);
    if (resumeTimer.current) window.clearTimeout(resumeTimer.current);
  };
  const resumeSoon = () => {
    if (resumeTimer.current) window.clearTimeout(resumeTimer.current);
    resumeTimer.current = window.setTimeout(() => setPaused(false), 2500);
  };
  const occasion = t.occasions.find((item) => item.id === selected) ?? t.occasions[0];
  const tint = TINT[selected];
  return (
    <div className="occ-showcase">
      <p className="eyebrow occ-hint">{t.occasionsHint}</p>
      <div
        className={`occ-carousel${paused ? " paused" : ""}`}
        onPointerDown={pause}
        onPointerUp={resumeSoon}
        onPointerCancel={resumeSoon}
        onFocusCapture={pause}
        onBlurCapture={resumeSoon}
      >
        <div className="occ-track" role="tablist" aria-label={t.occasionsHeading}>
          {TRACK_COPIES.map((copy) => (
            <div key={copy} className="occ-group" aria-hidden={copy === "second" ? "true" : undefined}>
              {t.occasions.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  tabIndex={copy === "second" ? -1 : undefined}
                  aria-selected={selected === item.id}
                  className="occ-tab"
                  style={{ "--tint": TINT[item.id].bg, "--tint-ink": TINT[item.id].ink } as CSSProperties}
                  onClick={() => setSelected(item.id)}
                >
                  <svg viewBox="0 0 120 90" className="occ-icon" aria-hidden="true">{SCENES[item.id]}</svg>
                  {item.title}
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div
        key={selected}
        className="occ-stage"
        role="tabpanel"
        style={{ "--tint": tint.bg, "--tint-ink": tint.ink } as CSSProperties}
      >
        <div className="occ-visual" aria-hidden="true">
          <svg viewBox="0 0 120 90" className="occ-art">{SCENES[selected]}</svg>
        </div>
        <div className="occ-copy">
          <p className="eyebrow occ-copy-eyebrow">{t.occasionsEyebrow}</p>
          <h3>{occasion.title}</h3>
          <p>{occasion.long}</p>
          <ul className="occ-tags">
            {occasion.tags.map((tag) => <li key={tag}>{tag}</li>)}
          </ul>
        </div>
      </div>
    </div>
  );
}
