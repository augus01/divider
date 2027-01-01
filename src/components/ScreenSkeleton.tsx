import { SHARED_COPY } from "@/shared/i18n";
import { useLocale } from "@/shared/useLocale";

export type SkeletonVariant = "table" | "summary" | "lobby" | "salidas" | "join" | "group" | "review" | "generic";

function TableHeaderSkeleton() {
  return (
    <div className="table-top" aria-hidden="true">
      <div>
        <span className="skel skel-line" style={{ width: 108, height: 18 }} />
        <span className="skel skel-pill" style={{ width: 132, height: 26 }} />
      </div>
    </div>
  );
}

function TableBubblesSkeleton() {
  return (
    <div className="bubbles" aria-hidden="true">
      {[0, 1, 2, 3].map((slot) => (
        <div key={slot} className="bubble">
          <span className="bubble-circle skel" />
          <span className="skel skel-line" style={{ width: 42, height: 10 }} />
        </div>
      ))}
    </div>
  );
}

/** Esqueleto de carga fiel a la pantalla destino, con estado accesible para lectores de pantalla. */
export function ScreenSkeleton({ variant = "generic", label }: {
  variant?: SkeletonVariant;
  label?: string;
}) {
  const locale = useLocale();
  const status = <span className="sr-only">{label ?? SHARED_COPY[locale].loadingScreen}</span>;

  if (variant === "table" || variant === "summary" || variant === "lobby") {
    return (
      <div className="table-shell screen-skeleton" role="status">
        {status}
        <TableHeaderSkeleton />
        <main className={variant === "table" ? "app salida-page" : "app"} aria-hidden="true">
          <div className="stack" style={{ gap: 14 }}>
            <span className="skel skel-line" style={{ width: variant === "lobby" ? 180 : 140, height: 28 }} />
            <div className="skel-card skel-panel">
              <span className="skel skel-line" style={{ width: 96, height: 12 }} />
              <span className="skel skel-line" style={{ width: 164, height: 40 }} />
              <span className="skel skel-line" style={{ width: "100%", height: 8 }} />
            </div>
            <div className="skel-card">
              <span className="skel skel-line" style={{ width: "55%", height: 16 }} />
              <span className="skel skel-line" style={{ width: "80%", height: 14 }} />
              <span className="skel skel-line" style={{ width: "68%", height: 14 }} />
            </div>
            {variant !== "table" && (
              <div className="skel-card">
                <span className="skel skel-line" style={{ width: "48%", height: 14 }} />
                <span className="skel skel-line" style={{ width: "90%", height: 16 }} />
              </div>
            )}
          </div>
        </main>
        <TableBubblesSkeleton />
      </div>
    );
  }

  if (variant === "salidas") {
    return (
      <div className="salidas screen-skeleton" role="status">
        {status}
        <div className="wide" aria-hidden="true">
          <div className="topbar salidas-top">
            <span className="skel skel-line" style={{ width: 108, height: 24 }} />
            <span className="skel skel-pill" style={{ width: 132, height: 32 }} />
          </div>
          <div className="salidas-head">
            <span className="skel skel-line" style={{ width: 176, height: 36 }} />
            <div className="row" style={{ gap: 8 }}>
              <span className="skel skel-pill" style={{ width: 144, height: 44 }} />
              <span className="skel skel-pill" style={{ width: 144, height: 44 }} />
            </div>
          </div>
          <div className="salidas-grid">
            <div className="skel-card skel-panel">
              <span className="skel skel-line" style={{ width: 140, height: 12 }} />
              <span className="skel skel-line" style={{ width: "70%", height: 24 }} />
              <span className="skel skel-line" style={{ width: "100%", height: 8 }} />
            </div>
            <div className="skel-card">
              <span className="skel skel-line" style={{ width: "60%", height: 18 }} />
              <span className="skel skel-line" style={{ width: "42%", height: 14 }} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (variant === "join") {
    return (
      <main className="app screen-skeleton" role="status">
        {status}
        <div className="topbar" aria-hidden="true">
          <span className="skel skel-line" style={{ width: 104, height: 24 }} />
        </div>
        <div className="stack" style={{ gap: 20, marginTop: 24 }} aria-hidden="true">
          <div className="stack" style={{ gap: 10 }}>
            <span className="skel skel-line" style={{ width: 112, height: 12 }} />
            <span className="skel skel-line" style={{ width: 224, height: 34 }} />
            <span className="skel skel-line" style={{ width: "80%", height: 16 }} />
          </div>
          <span className="skel skel-box" style={{ height: 52 }} />
          <span className="skel skel-pill" style={{ width: "100%", height: 56 }} />
        </div>
      </main>
    );
  }

  return (
    <main className="app screen-skeleton" role="status">
      {status}
      <div className="topbar" aria-hidden="true">
        <span className="skel skel-line" style={{ width: 104, height: 24 }} />
        <span className="skel skel-pill" style={{ width: 88, height: 28 }} />
      </div>
      <div className="stack" style={{ gap: 14 }} aria-hidden="true">
        <span className="skel skel-line" style={{ width: variant === "review" ? 200 : 168, height: 30 }} />
        <div className="skel-card">
          <span className="skel skel-line" style={{ width: "62%", height: 16 }} />
          <span className="skel skel-line" style={{ width: "88%", height: 14 }} />
          <span className="skel skel-line" style={{ width: "74%", height: 14 }} />
        </div>
        <span className="skel skel-pill" style={{ width: "100%", height: 52 }} />
      </div>
    </main>
  );
}
