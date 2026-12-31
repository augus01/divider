import { useMemo } from "react";
import { LoadError } from "@/components/LoadError";
import { Brand } from "@/components/Logo";
import { LogoLoader } from "@/components/LogoLoader";
import { Qr, ShareLink } from "@/components/Qr";
import { money } from "@/shared/format";
import { GROUP_INACTIVE_DAYS } from "@/shared/retention";
import { computeGroupBalances, personalGroupBalances, type GroupBillRow } from "../domain/balance";
import { useGrupo } from "../hooks/useGrupo";

function groupJoinUrl(code: string) {
  return `${location.origin}${location.pathname}#/g/${code}`;
}

function billHref(bill: GroupBillRow, uid: string) {
  if (bill.status === "closed") return `#/b/${bill.id}/resumen`;
  if (bill.status === "draft" && bill.host_id === uid) return `#/b/${bill.id}/boleta`;
  if (bill.status === "review" && bill.host_id === uid) return `#/b/${bill.id}/division`;
  return `#/b/${bill.id}`;
}

function billStatusLabel(status: GroupBillRow["status"]) {
  if (status === "closed") return "Cerrada";
  if (status === "draft") return "Preparando boleta";
  if (status === "review") return "Revisando boleta";
  return "En vivo";
}

export function Grupo({ groupId, uid }: { groupId: string; uid: string }) {
  const { ledger, loading, error, retry, startOuting, creating, createError } = useGrupo(groupId);

  const nameMap = useMemo(() => {
    const map = new Map<string, string>();
    if (!ledger) return map;
    for (const bill of ledger.closed) {
      for (const m of bill.members) map.set(m.user_id, m.name);
    }
    for (const m of ledger.members) map.set(m.user_id, m.name);
    return map;
  }, [ledger]);

  const balances = useMemo(() => (ledger ? computeGroupBalances(ledger.closed) : []), [ledger]);
  const myBalances = useMemo(
    () => personalGroupBalances(balances, uid, (id) => nameMap.get(id) ?? "Integrante"),
    [balances, uid, nameMap],
  );
  const otherBalances = useMemo(
    () => balances.filter((b) => b.from !== uid && b.to !== uid),
    [balances, uid],
  );

  if (loading) return <LogoLoader label="Cargando grupo…" />;
  if (error || !ledger) {
    return (
      <main className="app">
        <header className="topbar">
          <Brand />
          <a href="#/salidas" className="btn btn-ghost btn-sm">Mis salidas</a>
        </header>
        <LoadError what="el grupo" onRetry={retry} />
      </main>
    );
  }

  const { group, members, bills } = ledger;
  const inviteUrl = groupJoinUrl(group.code);
  const nameOf = (id: string) => nameMap.get(id) ?? "Integrante";

  return (
    <main className="app">
      <header className="topbar">
        <Brand />
        <a href="#/salidas" className="btn btn-ghost btn-sm">Mis salidas</a>
      </header>

      <div className="stack" style={{ gap: 10 }}>
        <p className="eyebrow">Grupo · {group.code}</p>
        <h1 className="h-screen">{group.name}</h1>
        <button
          type="button"
          className="btn btn-primary btn-block"
          disabled={creating}
          onClick={() => { void startOuting(); }}
        >
          {creating ? "Creando salida…" : "Nueva salida"}
        </button>
        {createError && <div className="error" role="alert">{createError}</div>}
      </div>

      <section className="panel" aria-label="Saldo acumulado">
        <p className="eyebrow">Saldo acumulado</p>
        {myBalances.length > 0 ? (
          <ul className="grupo-balance-list">
            {myBalances.map((line) => (
              <li key={`${line.otherId}-${line.currency}`} className="grupo-balance-row">
                <span>{line.sentence}</span>
                <span className={`pill ${line.direction === "owed_to_me" ? "pill-menta" : "pill-brasa"} num`}>
                  {line.direction === "owed_to_me" ? "+" : "−"}{money(line.amount, line.currency)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p style={{ marginTop: 10, fontSize: 16 }}>
            {ledger.closed.length === 0
              ? "Todavía no hay salidas cerradas en este grupo."
              : "Están al día entre las salidas cerradas."}
          </p>
        )}
        {otherBalances.length > 0 && (
          <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid var(--panel-line)" }}>
            <p className="eyebrow" style={{ marginBottom: 8 }}>Entre otros integrantes</p>
            <ul className="grupo-balance-list">
              {otherBalances.map((b) => (
                <li key={`${b.from}-${b.to}-${b.currency}`} className="grupo-balance-sub">
                  {nameOf(b.from)} le debe {money(b.amount, b.currency)} a {nameOf(b.to)} en total
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section aria-labelledby="group-members-title">
        <h2 id="group-members-title" className="eyebrow">Integrantes ({members.length})</h2>
        <ul className="members-strip" style={{ marginTop: 8 }}>
          {members.map((m) => {
            const me = m.user_id === uid;
            return (
              <li key={m.user_id} className={`member-chip${me ? " me" : ""}`}>
                <span className="mini-avatar" aria-hidden="true">{m.name.charAt(0).toUpperCase()}</span>
                {m.name}{me && " (Tú)"}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="resumen-card" aria-label="Salidas del grupo">
        <h2 className="eyebrow">Salidas del grupo ({bills.length})</h2>
        {bills.length === 0 ? (
          <p className="muted" style={{ marginTop: 10, fontSize: 14 }}>
            Crea la primera salida desde arriba y aparecerá en Mis salidas para todo el grupo.
          </p>
        ) : (
          <div className="list" style={{ marginTop: 10 }}>
            {bills.map((b) => (
              <a key={b.id} href={billHref(b, uid)} className="list-row">
                <div>
                  <p className="name">{b.merchant?.trim() || "Salida sin nombre"}</p>
                  <p className="sub">{billStatusLabel(b.status)} · {b.people} {b.people === 1 ? "persona" : "personas"}</p>
                </div>
                {b.total != null && <span className="num" style={{ fontWeight: 500 }}>{money(b.total, b.currency)}</span>}
              </a>
            ))}
          </div>
        )}
      </section>

      <section className="resumen-card" aria-label="Invitar al grupo">
        <p className="eyebrow" style={{ marginBottom: 12 }}>Invitar al grupo</p>
        <div className="stack" style={{ gap: 12, alignItems: "center" }}>
          <Qr value={inviteUrl} label={`Código QR para entrar al grupo ${group.name}`} />
          <p className="code">{group.code}</p>
          <p className="ink-2" style={{ fontSize: 14, textAlign: "center" }}>
            Quien entre una vez verá las próximas salidas en Mis salidas sin escanear otro QR.
          </p>
          <ShareLink url={inviteUrl} text={`Súmate al grupo "${group.name}" en Divider. Código ${group.code}`} />
          <p className="muted" style={{ fontSize: 12, textAlign: "center" }}>
            Si el grupo queda sin actividad, se borra automáticamente a los {GROUP_INACTIVE_DAYS} días.
          </p>
        </div>
      </section>
    </main>
  );
}
