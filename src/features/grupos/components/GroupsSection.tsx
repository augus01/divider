import { useState } from "react";
import { appHref } from "@/shared/navigation";
import { useLocale } from "@/shared/useLocale";
import { GRUPOS_COPY } from "../domain/copy";
import { useGrupos } from "../hooks/useGrupos";
import { NewGroupSheet } from "./NewGroupSheet";

export function GroupsSection({ uid, onSession }: { uid: string | null; onSession: (uid: string) => void }) {
  const locale = useLocale();
  const t = GRUPOS_COPY[locale];
  const { groups, loading, error, retry } = useGrupos(uid);
  const [trigger, setTrigger] = useState<HTMLButtonElement | null>(null);
  const empty = !loading && !error && groups.length === 0;

  return (
    <section aria-label={t.sectionTitle} className="grupos-section">
      <div className="topbar" style={{ marginBottom: 12 }}>
        <p className="eyebrow">{t.sectionTitle}</p>
        {!empty && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={(e) => setTrigger(e.currentTarget)}
          >
            {t.newGroup}
          </button>
        )}
      </div>

      {error ? (
        <div className="stack" style={{ gap: 10 }}>
          <div className="error" role="alert">{error}</div>
          <button type="button" className="btn btn-ghost btn-sm" style={{ alignSelf: "flex-start" }} onClick={retry}>
            {t.retry}
          </button>
        </div>
      ) : loading ? (
        <p className="muted" style={{ fontSize: 14 }}>{t.loadingList}</p>
      ) : groups.length === 0 ? (
        <div className="stack" style={{ gap: 12 }}>
          <p className="muted" style={{ fontSize: 14 }}>{t.emptyList}</p>
          <button
            type="button"
            className="btn btn-ghost btn-md btn-block"
            onClick={(e) => setTrigger(e.currentTarget)}
          >
            {t.newGroup}
          </button>
        </div>
      ) : (
        <div className="grupos-grid">
          {groups.map((g) => (
            <a key={g.id} href={appHref(`/grupos/${g.id}`)} className="grupo-card">
              <div className="topbar" style={{ minHeight: 0 }}>
                <span className="grupo-card-name">{g.name}</span>
                <span className="pill pill-outline">{g.code}</span>
              </div>
              <p className="sub" style={{ marginTop: 6 }}>{t.people(g.people)}</p>
            </a>
          ))}
        </div>
      )}

      {trigger && <NewGroupSheet trigger={trigger} onSession={onSession} onDismiss={() => setTrigger(null)} />}
    </section>
  );
}
