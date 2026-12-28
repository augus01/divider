import { useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";

export type CoverItem<Id extends string> = { id: Id; title: string; text: string; tint: string; cover: ReactNode };

type Props<Id extends string> = {
  legend: string;
  name: string;
  hint: string;
  items: CoverItem<Id>[];
  value: Id;
  onChange: (id: Id) => void;
};

const DRAG_PX = 64;
const FLING_MS = 140;
const VISIBLE = 4;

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
  const gesture = useRef<{ x: number; from: number; at: number; lastX: number; speed: number; moved: boolean } | null>(null);
  const dragged = useRef(false);
  const position = drag ?? index;
  const nearest = (p: number) => clamp(Math.round(p), 0, items.length - 1);
  const shown = items[nearest(position)];

  function onPointerDown(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0) return;
    dragged.current = false;
    gesture.current = { x: e.clientX, from: index, at: e.timeStamp, lastX: e.clientX, speed: 0, moved: false };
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
    const dt = e.timeStamp - g.at;
    if (dt > 0) g.speed = (e.clientX - g.lastX) / dt;
    g.at = e.timeStamp;
    g.lastX = e.clientX;
    setDrag(clamp(g.from - dx / DRAG_PX, -0.4, items.length - 0.6));
  }

  function onPointerEnd(e: PointerEvent) {
    const g = gesture.current;
    if (!g || !e.isPrimary) return;
    gesture.current = null;
    if (!g.moved) return;
    setDrag(null);
    if (e.type === "pointercancel") return;
    const fling = e.timeStamp - g.at < 80 ? g.speed * FLING_MS : 0;
    const next = items[nearest(g.from - (e.clientX - g.x + fling) / DRAG_PX)];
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
        <p className="t">{shown.title}</p>
        <p className="d">{shown.text}</p>
        <p className="hint">{hint}</p>
      </div>
    </fieldset>
  );
}
