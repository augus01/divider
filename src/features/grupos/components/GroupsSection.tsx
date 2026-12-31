import { useState } from "react";
import { useGrupos } from "../hooks/useGrupos";
import { NewGroupSheet } from "./NewGroupSheet";

const people = (n: number) => `${n} ${n === 1 ? "persona" : "personas"}`;

export function GroupsSection({ uid, onSession }: { uid: string | null; onSession: (uid: string) => void }) {
  const { groups, loading, error, retry } = useGrupos(uid);
  const [trigger, setTrigger] = useState<HTMLButtonElement | null>(null);

  return (
    <section aria-label="Grupos" className="grupos-section">
      <div className="topbar" style={{ marginBottom: 12 }}>
        <p className="eyebrow">Grupos</p>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={(e) => setTrigger(e.currentTarget)}
        >
          Nuevo grupo
        </button>
      </div>

      {error ? (
        <div className="stack" style={{ gap: 10 }}>
          <div className="error" role="alert">No pudimos cargar tus grupos.</div>
          <button type="button" className="btn btn-ghost btn-sm" style={{ alignSelf: "flex-start" }} onClick={retry}>
            Reintentar
          </button>
        </div>
      ) : loading ? (
        <p className="muted" style={{ fontSize: 14 }}>Cargando grupos…</p>
      ) : groups.length === 0 ? (
        <p className="muted" style={{ fontSize: 14 }}>
          Crea un grupo con quienes sales seguido para abrir salidas en un toque sin volver a escanear QR.
        </p>
      ) : (
        <div className="grupos-grid">
          {groups.map((g) => (
            <a key={g.id} href={`#/grupos/${g.id}`} className="grupo-card">
              <div className="topbar" style={{ minHeight: 0 }}>
                <span className="grupo-card-name">{g.name}</span>
                <span className="pill pill-outline">{g.code}</span>
              </div>
              <p className="sub" style={{ marginTop: 6 }}>{people(g.people)}</p>
            </a>
          ))}
        </div>
      )}

      {trigger && <NewGroupSheet trigger={trigger} onSession={onSession} onDismiss={() => setTrigger(null)} />}
    </section>
  );
}
