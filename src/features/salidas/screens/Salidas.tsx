import { useState } from "react";
import { GroupsSection } from "@/features/grupos";
import { money } from "@/shared/format";
import { storedName } from "@/shared/storedName";
import { useSalidas, type Salida } from "../hooks/useSalidas";
import { DeleteSalida } from "../components/DeleteSalida";
import { NewBillSheet } from "../components/NewBillSheet";
import { useNewBill } from "../hooks/useNewBill";
import { Brand } from "@/components/Logo";
import { LogoLoader } from "@/components/LogoLoader";

const PLUS = (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
);

function shortDate(iso: string) {
  const d = new Date(iso);
  if (d.toDateString() === new Date().toDateString()) return "Hoy";
  return d.toLocaleDateString("es-CL", { day: "numeric", month: "short" }).replace(".", "");
}
const people = (n: number) => `${n} ${n === 1 ? "persona" : "personas"}`;
const title = (s: Salida) => s.merchant?.trim() || "Salida sin nombre";

export function Salidas({ uid, onSession }: { uid: string | null; onSession: (uid: string) => void }) {
  const { salidas, loading, error: loadError, retry, removeSalida } = useSalidas(uid);
  const { busy, error, create } = useNewBill(onSession);
  const [ask, setAsk] = useState<{ trigger: HTMLButtonElement; demo: boolean } | null>(null);
  const open = salidas.filter((s) => s.status !== "closed");
  const past = salidas.filter((s) => s.status === "closed");

  function nueva(trigger: HTMLButtonElement, demo = false) {
    const name = storedName.get().trim();
    if (name) void create(name, demo);
    else setAsk({ trigger, demo });
  }

  const loader = <LogoLoader key="loader" label="Cargando tus salidas…" ready={!loading} />;
  if (loading) return <>{loader}</>;

  return (
    <>
    {loader}
    <div className="salidas">
      <div className="wide">
        <header className="topbar salidas-top">
          <Brand />
          <button className="btn btn-brasa btn-sm salidas-code" onClick={(e) => nueva(e.currentTarget, true)} disabled={busy}>Probar sin boleta</button>
        </header>

        <div className="salidas-head">
          <div>
            <h1>Mis salidas</h1>
          </div>
          <div className="salidas-ctas">
            <button className="btn btn-primary btn-md" onClick={(e) => nueva(e.currentTarget)} disabled={busy}>{PLUS}{busy ? "Creando…" : "Nueva salida"}</button>
            <a href="#/unirse" className="btn btn-ghost btn-md">Tengo un código</a>
          </div>
        </div>

        {error && <div className="error" role="alert" style={{ marginBottom: 16 }}>{error}</div>}
        {!loadError && <GroupsSection uid={uid} onSession={onSession} />}
        {loadError ? (
          <div className="stack">
            <div className="error" role="alert">No pudimos cargar tus salidas.</div>
            <button type="button" className="btn btn-ghost btn-md" style={{ alignSelf: "flex-start" }} onClick={retry}>
              Reintentar
            </button>
          </div>
        ) : !salidas.length && <p className="muted">Todavía no tienes salidas.</p>}

        {open.length > 0 && (
          <section aria-label="En curso">
            <p className="eyebrow" style={{ marginBottom: 12 }}>En curso</p>
            <div className="salidas-grid">
              {open.map((s) => (
                <article key={s.billId} className="panel salida-live">
                  <a
                    href={`#/b/${s.billId}${s.status === "review" ? "/division" : s.status === "draft" && s.isHost ? "/boleta" : ""}`}
                    className="salida-live-link"
                  >
                    <div className="topbar salida-live-top" style={{ minHeight: 0 }}>
                      <p className="eyebrow row" style={{ gap: 8, fontWeight: 500 }}>
                        <span className="dot" style={{ width: 8, height: 8, background: "var(--menta)" }} />
                        {s.status === "open" ? "En vivo" : s.status === "draft" ? "Preparando boleta" : "Revisando boleta"} · {people(s.people)}
                        {s.isDemo && <span className="pill pill-panel salida-demo">Demo</span>}
                      </p>
                      <p className="eyebrow">{shortDate(s.date)}<span className="salidas-desk"> · {s.code}</span></p>
                    </div>
                    <p className="salida-live-title">{title(s)}</p>
                    {s.live && (
                      <>
                        <div className="bar"><div style={{ width: `${s.live.pct}%` }} /></div>
                        <div className="topbar" style={{ marginTop: 10, minHeight: 0 }}>
                          <span style={{ fontSize: 13, color: "var(--on-panel-2)" }}>
                            {s.live.items ? `${s.live.owned} de ${s.live.items} asignados` : "En partes iguales"}
                            <span className="salidas-desk"> · Total {money(s.total, s.currency)}</span>
                          </span>
                          <span className="num salida-live-amt">Tu parte {money(s.live.myPart, s.currency)}</span>
                        </div>
                      </>
                    )}
                  </a>
                  {s.isHost && <DeleteSalida billId={s.billId} name={title(s)} variant="live" onDeleted={removeSalida} />}
                </article>
              ))}
            </div>
          </section>
        )}

        {past.length > 0 && (
          <section aria-label="Anteriores" style={{ marginTop: open.length ? 28 : 0 }}>
            <p className="eyebrow" style={{ marginBottom: 12 }}>Anteriores</p>
            <div className="list">
              {past.map((s) => (
                <div key={s.billId} className="list-row salida-row">
                  <a href={`#/b/${s.billId}/resumen`} className="salida-row-link">
                    <div style={{ minWidth: 0, flex: "1 1 auto" }}>
                      <p className="name row" style={{ gap: 8, flexWrap: "wrap" }}>
                        <span>{title(s)}</span>
                        {s.isDemo && <span className="pill pill-indigo salida-demo">Demo</span>}
                      </p>
                      <p className="sub">{shortDate(s.date)} · {people(s.people)}</p>
                    </div>
                    <p className="num salidas-desk salida-total">{money(s.total, s.currency)}</p>
                    <span className="pill pill-gray num">Pagaste {money(s.amountDue, s.currency)}</span>
                  </a>
                  {s.isHost && <DeleteSalida billId={s.billId} name={title(s)} variant="past" onDeleted={removeSalida} />}
                </div>
              ))}
            </div>
          </section>
        )}

        <p className="salidas-help muted">¿Primera vez? <a href="#/como-funciona">Cómo funciona</a></p>
      </div>
    </div>
    {ask && <NewBillSheet trigger={ask.trigger} demo={ask.demo} onSession={onSession} onDismiss={() => setAsk(null)} />}
    </>
  );
}
