import { useEffect, useState } from "react";
import { boardRng, PUNTERIA_HARD_TIMEOUT_MS, targets } from "@/features/minijuegos/domain/boards";
import { useBoard, type BoardProps } from "@/features/minijuegos/hooks/useBoard";
import { useReducedMotion } from "@/features/minijuegos/hooks/useReducedMotion";
import { BoardFrame, onTap } from "./BoardFrame";

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

export function Punteria(props: BoardProps) {
  const { seed, difficulty } = props;
  const { step, steps, penaltyMs, miss, advance, missAndAdvance } = useBoard("punteria", props);
  const reducedMotion = useReducedMotion();
  const [list] = useState(() => targets(boardRng(seed, "punteria", difficulty), difficulty));
  const target = list[Math.min(step, list.length - 1)];
  const [pos, setPos] = useState({ x: target.x, y: target.y });
  const isHard = difficulty === "dificil";
  const shouldMove = isHard && target.moving && !reducedMotion;

  useEffect(() => {
    setPos({ x: target.x, y: target.y });
  }, [step, target.x, target.y]);

  useEffect(() => {
    if (!isHard || step >= steps) return;
    const t = window.setTimeout(() => missAndAdvance(), PUNTERIA_HARD_TIMEOUT_MS);
    return () => window.clearTimeout(t);
  }, [isHard, step, steps, missAndAdvance]);

  useEffect(() => {
    if (!shouldMove || step >= steps) return;
    let raf = 0;
    const started = performance.now();
    const tick = (now: number) => {
      const sec = (now - started) / 1000;
      setPos({
        x: clamp(target.x + Math.sin(sec * target.speed) * target.dx, 10, 90),
        y: clamp(target.y + Math.cos(sec * target.speed * 0.85) * target.dy, 10, 90),
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [shouldMove, step, steps, target.x, target.y, target.dx, target.dy, target.speed]);

  return (
    <BoardFrame progress={`Blanco ${Math.min(step + 1, steps)} de ${steps}`} penaltyMs={penaltyMs}>
      <div className="board-aim">
        <button type="button" className="aim-miss" tabIndex={-1} aria-label="Fuera del blanco" onPointerDown={miss} />
        <button
          key={step}
          type="button"
          className={`aim-target${isHard ? " aim-target-hard" : ""}`}
          aria-label="Blanco"
          data-moving={shouldMove ? "true" : "false"}
          style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
          {...onTap(() => advance())}
        />
      </div>
    </BoardFrame>
  );
}
