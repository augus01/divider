import type { MouseEvent, ReactNode } from "react";

/** Responde al apoyar el dedo, sin esperar a que se levante, y también al teclado. */
export const onTap = (tap: () => void) => ({
  onPointerDown: tap,
  onClick: (e: MouseEvent) => { if (e.detail === 0) tap(); },
});

/** Avance y castigo por errores, comunes a todos los tableros. */
export function BoardFrame({ progress, penaltyMs = 0, children }: { progress: string; penaltyMs?: number; children: ReactNode }) {
  return (
    <div className="board">
      <p className="board-head">
        <span className="num">{progress}</span>
        {penaltyMs > 0 && <span className="num board-penalty">+{(penaltyMs / 1000).toFixed(1).replace(".", ",")} s por errores</span>}
      </p>
      {children}
    </div>
  );
}
