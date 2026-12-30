import { useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";

export type CoverItem<Id extends string> = { id: Id; title: string; text: string; tint: string; cover: ReactNode; badge?: string };

type Props<Id extends string> = {
  legend: string;
  name: string;
  hint: string;
  items: CoverItem<Id>[];
  value: Id;
  onChange: (id: Id) => void;
};

const DRAG_PX = 84;
const FLING_MS = 120;
const FLING_MAX = DRAG_PX;
const FLICK_SPEED = 0.25;
const SPEED_WINDOW_MS = 100;
const VISIBLE = 4;

type Gesture = { x: number; from: number; moved: boolean; trail: { x: number; t: number }[] };

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

function placement(offset: number): CSSProperties {
  const turn = clamp(offset, -1, 1);
  return {
    transform: `translateX(calc(${turn} * var(--cover-gap) + ${offset - turn} * var(--cover-step))) translateZ(${-90 * Math.abs(turn)}px) rotateY(${-62 * turn}deg)`,
    zIndex: 100 - Math.round(Math.abs(offset) * 10),
    opacity: clamp(VISIBLE + 1 - Math.abs(offset), 0, 1),
  };
}

/** Selector de portadas en perspectiva: la del centro es la elegida. Se desliza, se toca o se mueve con las flechas. */
export function CoverFlow<Id extends string>({ legend, name, hint, items, value, onChange }: Props<Id>) {
  const index = Math.max(0, items.findIndex((i) => i.id === value));
  const [drag, setDrag] = useState<number | null>(null);
  const gesture = useRef<Gesture | null>(null);
  const dragged = useRef(false);
  const position = drag ?? index;
  const nearest = (p: number) => clamp(Math.round(p), 0, items.length - 1);
  const shown = items[nearest(position)];

  function onPointerDown(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0) return;
    dragged.current = false;
    gesture.current = { x: e.clientX, from: index, moved: false, trail: [{ x: e.clientX, t: e.timeStamp }] };
  }

  function onPointerMove(e: PointerEvent) {
    const g = gesture.current;
    if (!g || !e.isPrimary) return;
    const dx = e.clientX - g.x;
    if (!g.moved) {
      if (Math.abs(dx) < 6) return;
      g.moved = true;
      dragged.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    g.trail.push({ x: e.clientX, t: e.timeStamp });
    while (g.trail.length > 2 && e.timeStamp - g.trail[0].t > SPEED_WINDOW_MS) g.trail.shift();
    setDrag(clamp(g.from - dx / DRAG_PX, -0.4, items.length - 0.6));
  }

  function onPointerEnd(e: PointerEvent) {
    const g = gesture.current;
    if (!g || !e.isPrimary) return;
    gesture.current = null;
    if (!g.moved) return;
    setDrag(null);
    // Si el navegador corta el gesto, queda el juego que ya estaba al centro.
    const cancelled = e.type !== "pointerup";
    const first = g.trail[0];
    const last = g.trail[g.trail.length - 1];
    const dx = (cancelled ? last.x : e.clientX) - g.x;
    const still = cancelled || e.timeStamp - last.t > 80 || last.t === first.t;
    const speed = still ? 0 : (last.x - first.x) / (last.t - first.t);
    let target = nearest(g.from - (dx + clamp(speed * FLING_MS, -FLING_MAX, FLING_MAX)) / DRAG_PX);
    // Un toque rápido y corto avanza igual una portada.
    if (target === g.from && Math.abs(speed) > FLICK_SPEED && speed * dx > 0) target = nearest(g.from - Math.sign(dx));
    const next = items[target];
    if (next.id !== value) onChange(next.id);
  }

  return (
    <fieldset className={`coverflow${drag == null ? "" : " dragging"}`} style={{ "--tint": shown.tint } as CSSProperties}>
      <legend className="sr-only">{legend}</legend>
      <div className="coverflow-stage"
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd}
        onClickCapture={(e) => { if (dragged.current) { e.preventDefault(); e.stopPropagation(); dragged.current = false; } }}>
        {items.map((item, i) => (
          <label key={item.id} className="cover" style={placement(i - position)} data-cover={item.id}>
            <input type="radio" name={name} className="sr-only" checked={item.id === value} onChange={() => onChange(item.id)}
              aria-label={`${item.title}. ${item.text}`} />
            <span className="cover-art" aria-hidden="true">{item.cover}</span>
            <span className="cover-reflection" aria-hidden="true">{item.cover}</span>
          </label>
        ))}
      </div>
      <div className="coverflow-caption" aria-hidden="true">
        {shown.badge && <span className="pill pill-brasa coverflow-badge">{shown.badge}</span>}
        <p className="t">{shown.title}</p>
        <p className="d">{shown.text}</p>
        <p className="hint">{hint}</p>
      </div>
    </fieldset>
  );
}
