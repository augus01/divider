import { useEffect } from "react";
import { LoadError } from "@/components/LoadError";
import { Brand } from "@/components/Logo";
import { LogoLoader } from "@/components/LogoLoader";
import { Qr, ShareLink, joinUrl } from "@/components/Qr";
import { useTable } from "@/features/cuenta";
import { prefetchRounds, useFollowHost, useRound } from "@/features/minijuegos";
import { money } from "@/shared/format";
import { go } from "@/shared/navigation";
import { ConfirmSheet } from "../components/ConfirmSheet";
import { EveryoneOwes } from "../components/EveryoneOwes";
import { PendingAmount } from "../components/PendingAmount";
import { ReceiptRow, ReceiptSection, UnfinishedReceipt } from "../components/ReceiptCards";
import { describeLines } from "../domain/tableView";
import { useMesa } from "../hooks/useMesa";

/** Los invitados entran solos al juego cuando el anfitrión lo inicia. */
function FollowHost({ billId, uid, name, joinedAt }: { billId: string; uid: string; name: string; joinedAt?: string }) {
  useFollowHost(useRound(billId, uid, name), billId, go, { joinedAt });
  return null;
}

export function Mesa({ billId, uid, receiptId }: { billId: string; uid: string; receiptId?: string }) {
  const { data, error, setData, reload } = useTable(billId);

  useEffect(() => { void prefetchRounds(billId); }, [billId]);

  if (error) return <LoadError what="la mesa" onRetry={() => void reload()} />;
  if (!data) return <LogoLoader label="Abriendo la mesa…" />;
  return <MesaView {...{ data, setData, reload, uid, receiptId }} />;
}

function MesaView(props: Parameters<typeof useMesa>[0]) {
  const mesa = useMesa(props);
  const {
    billId, uid, bill, members, split, me, cur, pct, done, ready, unfinished, hasItems, detail, closed, isHost, minigamesPath,
    tipTotal, finalOf, breakdownOf, busy, closing, actionError, confirming, askConfirmation,
  } = mesa;
  const shown = detail ?? (ready.length === 1 ? ready[0] : undefined);
  const myBreakdown = breakdownOf(uid);
  const qrUrl = joinUrl(bill.code);
  const shareLink = <ShareLink url={qrUrl} text={`Súmate a "${bill.merchant || "la mesa"}" en Divider. Código ${bill.code}`} />;

  return (
    <main className="app mesa-page">
      {!isHost && me && <FollowHost billId={billId} uid={uid} name={me.name} joinedAt={me.joined_at} />}
      <header className="topbar">
        <Brand />
        <div className="row" style={{ gap: 12 }}>
          <span className="pill pill-outline">Mesa {bill.code} · {members.length} {members.length === 1 ? "persona" : "personas"}</span>
        </div>
      </header>

      <div className="mesa-title">
        <h1>{closed ? "La cuenta quedó cerrada." : done && !hasItems ? "La cuenta va pareja." : "Todos reclaman, la cuenta se arma."}</h1>
        <p className="lede" style={{ marginTop: 12 }}>
          {closed
            ? `Esto es lo que pagó cada uno${tipTotal > 0 ? ", con propina" : ""}. Queda guardado en Mis salidas.`
            : done && !hasItems ? "Cada uno paga lo mismo. Pueden ir directo a los juegos."
            : "La mesa ve los mismos montos en tiempo real. Cuando no quede nada sin dueño, se abre la ronda de juegos."}
        </p>
      </div>

      <div className="mesa-grid">
        {!closed && (
          <aside className="mesa-qr-card">
            <p className="eyebrow" style={{ marginBottom: 16 }}>Entra con tu teléfono</p>
            <Qr value={qrUrl} label={`Código QR para entrar a la mesa ${bill.code}`} />
            <p className="code" style={{ marginTop: 16 }}>{bill.code}</p>
            <p className="ink-2" style={{ marginTop: 8, fontSize: 14, lineHeight: 1.45 }}>Escanea el QR o escribe el código. Solo pide tu nombre.</p>
            <div style={{ marginTop: 16 }}>{shareLink}</div>
          </aside>
        )}

        <div className="mesa-main stack" style={{ gap: 16 }}>
          <section className="panel tu-parte" aria-label="Tu parte">
            <h2 style={{ fontFamily: "var(--font-body)", fontSize: 13, fontWeight: 500, lineHeight: 1.35, color: "var(--on-panel-muted)", letterSpacing: ".005em" }}>{closed ? "Pagaste" : "Tu parte"}</h2>
            <p className="num" style={{ marginTop: 8, fontSize: 64, fontWeight: 500, lineHeight: .95, letterSpacing: "-.045em" }}>{money(finalOf(uid), cur)}</p>
            <p style={{ marginTop: 10, fontSize: 14, lineHeight: 1.4, color: "var(--on-panel-muted)" }}>
              {describeLines(split.lines[uid])}
            </p>
            {myBreakdown && <p className="num" style={{ marginTop: 6, fontSize: 14, color: "var(--on-panel-2)" }}>{myBreakdown}</p>}
            <div className="bar" style={{ marginTop: 18 }}><div style={{ width: `${pct}%` }} /></div>
            <div className="topbar" style={{ marginTop: 10, minHeight: 0 }}>
              <span style={{ fontSize: 13 }}>{done && !hasItems ? "En partes iguales" : `${split.ownedCount} de ${split.itemCount} ítems con dueño`}</span>
              <span className="mono" style={{ fontSize: 12, color: "var(--on-panel-muted)" }}>{money(split.assigned, cur)} de {money(split.tableTotal, cur)}</span>
            </div>
          </section>

          <div className="falta-mobile"><PendingAmount mesa={mesa} /></div>
          {!closed && done && (
            <button type="button" className="btn btn-ghost btn-md btn-block mesa-qr-btn" onClick={() => go(`/b/${billId}/qr/mesa`)}>
              Mostrar QR para invitar
            </button>
          )}

          <div>
            <div className="topbar" style={{ minHeight: 36, marginBottom: 12 }}>
              {detail
                ? <a href={`#/b/${billId}`} className="link-btn">← Todas las boletas</a>
                : <p className="eyebrow">{ready.length > 1 ? `Boletas de la mesa (${ready.length})` : "Lo que pidió la mesa"}</p>}
              {isHost && !closed && !detail && ready.length > 0 && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => go(`/b/${billId}/boleta/${crypto.randomUUID()}`)}>
                  Agregar otra boleta
                </button>
              )}
            </div>
            {!closed && hasItems && (detail || ready.length < 2) && members.length > 1 && detail?.split_mode !== "equal" && (
              <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>
                {isHost ? "Reclama lo tuyo o usa Dividir para elegir con quién lo compartes." : "Reclama lo tuyo. Solo el anfitrión puede usar Dividir."}
              </p>
            )}
            {!closed && !detail && ready.length > 1 && <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>Toca una boleta para reclamar lo tuyo.</p>}
            {shown ? <ReceiptSection key={shown.id} mesa={mesa} receipt={shown} /> : ready.length ? ready.map((r) => <ReceiptRow key={r.id} mesa={mesa} receipt={r} />) : <p className="lede">Todavía no hay ítems. El anfitrión está revisando la boleta.</p>}
            {isHost && !closed && !detail && unfinished.map((r) => <UnfinishedReceipt key={r.id} mesa={mesa} receipt={r} />)}
          </div>
          <div className="cada-uno-mobile"><EveryoneOwes mesa={mesa} /></div>
          {actionError && !confirming && <div className="error" role="alert">{actionError}</div>}
        </div>

        <aside className="mesa-side">
          <PendingAmount mesa={mesa} />
          <EveryoneOwes mesa={mesa} />
        </aside>
      </div>

      <div className="sticky-cta stack" style={{ gap: 10 }}>
        {closed ? (
          <>
            <button className="btn btn-primary btn-block" onClick={() => go(minigamesPath)}>{isHost ? "¿Se la juegan?" : "Minijuegos"}</button>
            <a href="#/salidas" className="btn btn-ghost btn-block">Ver mis salidas</a>
          </>
        ) : done ? (
          <>
            <button className="btn btn-primary btn-block" onClick={() => go(minigamesPath)}>{isHost ? "¿Una ronda?" : "Minijuegos"}</button>
            {isHost && (
              <button className="btn btn-ghost btn-block" onClick={(e) => askConfirmation(e.currentTarget)} disabled={busy}>
                {closing ? "Cerrando…" : "Cerrar mesa"}
              </button>
            )}
          </>
        ) : (
          <>
            <button className="btn btn-primary btn-block mesa-qr-btn" onClick={() => go(`/b/${billId}/qr/mesa`)}>Mostrar QR para invitar</button>
            <button className="btn btn-ghost btn-block" onClick={() => go(minigamesPath)}>Minijuegos</button>
          </>
        )}
      </div>

      <ConfirmSheet mesa={mesa} />
    </main>
  );
}
