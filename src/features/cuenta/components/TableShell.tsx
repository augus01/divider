import type { ReactNode } from "react";
import { computeSplit } from "../domain/split";
import type { TableData } from "../domain/types";

type TableTab = "boletas" | "resumen" | "juegos" | "qr";

const BUBBLES: { tab: TableTab; label: string; icon: ReactNode }[] = [
  { tab: "boletas", label: "Boletas", icon: <><path d="M5 3v18l2.3-1.6L9.7 21l2.3-1.6 2.3 1.6 2.4-1.6L19 21V3l-2.3 1.6L14.3 3 12 4.6 9.7 3 7.3 4.6Z" /><path d="M9 9.5h6M9 13.5h4" /></> },
  { tab: "resumen", label: "Resumen", icon: <><circle cx="12" cy="12" r="9" /><path d="M12 3v9l6.4 6.4" /></> },
  { tab: "juegos", label: "Juegos", icon: <><rect x="2" y="6" width="20" height="12" rx="6" /><path d="M6 12h4M8 10v4M15 13h.01M18 11h.01" /></> },
  { tab: "qr", label: "QR", icon: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><path d="M14 14h3v3h-3zM21 14v3M21 21h-3M14 21h.01" /></> },
];

/** Marco de la mesa: barra para volver a Mis salidas con el código, y burbujas para moverse dentro de ella. */
export function TableShell({ data, uid, tab: current, children }: { data: TableData; uid: string; tab: TableTab; children: ReactNode }) {
  const { bill, members } = data;
  const { itemCount, ownedCount } = computeSplit(data.items, data.claims, members, data.receipts);
  const closed = bill.status === "closed";
  const unowned = closed ? 0 : itemCount - ownedCount;
  const table = `#/b/${bill.id}`;
  const hrefs: Record<TableTab, string> = {
    boletas: table, resumen: `${table}/resumen`, juegos: `${table}/${bill.host_id === uid || bill.status !== "closed" ? "ronda" : "minijuegos"}`, qr: `${table}/qr/mesa`,
  };
  return (
    <div className="table-shell">
      <header className="table-top">
        <div>
          <a href="#/salidas" className="table-back">
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
            Mis salidas
          </a>
          <div className="table-top-meta">
            {bill.is_demo && <span className="pill pill-indigo">Demo</span>}
            <span className="pill pill-outline"><span className="table-word">Código&nbsp;</span>{bill.code} · {members.length} {members.length === 1 ? "persona" : "personas"}</span>
          </div>
        </div>
      </header>
      {children}
      <nav className="bubbles" aria-label="Navegación de la salida">
        {/* A una mesa cerrada ya no entra nadie. */}
        {BUBBLES.filter(({ tab }) => !closed || tab !== "qr").map(({ tab, label, icon }) => (
          <a key={tab} href={hrefs[tab]} className={`bubble bubble-${tab}`} aria-current={tab === current ? "page" : undefined}
            aria-label={tab === "boletas" && unowned > 0 ? `Boletas, ${unowned} sin asignar` : undefined}>
            <span className="bubble-circle">
              <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{icon}</svg>
              {tab === "boletas" && unowned > 0 && <span className="bubble-badge num" aria-hidden="true">{unowned}</span>}
            </span>
            <span className="bubble-label">{label}</span>
          </a>
        ))}
      </nav>
    </div>
  );
}
