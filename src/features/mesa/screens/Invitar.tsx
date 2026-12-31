import { useEffect, useState } from "react";
import { TableShell, useTable } from "@/features/cuenta";
import { prefetchRounds } from "@/features/minijuegos";
import { prefetchPagos } from "@/features/pagos";
import { go } from "@/shared/navigation";
import { LoadError } from "@/components/LoadError";
import { Qr, joinUrl } from "@/components/Qr";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { shareLink } from "@/shared/shareLink";
import { useDemoPlay } from "../hooks/useDemoPlay";

const BACK = <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>;
const SHARE = <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12M7 8l5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" /></svg>;
const COPY = <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V5a1 1 0 0 1 1-1h10" /></svg>;

/** QR y código para que el resto entre: paso 3 de 3 al crear la salida y burbuja QR en la mesa. Muestra en vivo quién ya entró. */
export function Invitar({ billId, uid, fromMesa }: { billId: string; uid: string; fromMesa: boolean }) {
  const { data, error, reload } = useTable(billId);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => { void prefetchRounds(billId); void prefetchPagos(billId); }, [billId]);
  useDemoPlay({ data, uid, allowClaims: false, reloadTable: reload });

  if (!data && error) return <LoadError what="la salida" onRetry={() => void reload()} />;
  if (!data) return <ScreenSkeleton variant={fromMesa ? "table" : "generic"} label="Cargando…" />;

  const { bill, members } = data;
  const url = joinUrl(bill.code);
  const title = bill.merchant || "Tu salida";
  const flash = (t: string) => { setNote(t); window.setTimeout(() => setNote(null), 2000); };

  async function share() {
    const feedback = await shareLink({ url, text: `Súmate a "${title}" en Divider. Código ${bill.code}` });
    if (feedback !== null) flash(feedback);
  }
  async function copy() {
    try { await navigator.clipboard.writeText(bill.code); flash("Código copiado"); } catch { flash(`Código: ${bill.code}`); }
  }

  const sorted = [...members.filter((m) => m.user_id === uid), ...members.filter((m) => m.user_id !== uid)];

  const screen = (
    <main className="app invite" style={{ paddingTop: 16 }}>
      {!fromMesa && (
        <header className="step-top">
          <a href={`#/b/${billId}/revision`} className="icon-44" aria-label="Volver a revisar la boleta">{BACK}</a>
          <p className="eyebrow">{bill.is_demo ? "Demo · Paso 2 de 2" : "Paso 3 de 3"}</p>
        </header>
      )}

      <div style={{ textAlign: "center" }}>
        <p className="eyebrow row" style={{ gap: 8, justifyContent: "center", fontWeight: 500 }}>
          <span className="dot" style={{ width: 8, height: 8, background: "var(--menta)" }} />Salida lista · en vivo
        </p>
        <h1 style={{ marginTop: 8, fontSize: 28, lineHeight: 1.1, letterSpacing: "-.03em" }}>{title}</h1>
      </div>

      <div className="qr-card"><Qr value={url} label={`Código QR para entrar a ${title}`} /></div>
      <p className="qr-code">{bill.code}</p>
      <p className="ink-2 qr-hint" style={{ textAlign: "center", fontSize: 14, lineHeight: 1.45, padding: "0 20px" }}>
        Comparte el QR o el código con tu grupo.
      </p>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 }}>
        <button className="btn btn-ghost btn-48" onClick={share}>{SHARE}Compartir link</button>
        <button className="btn btn-ghost btn-48" onClick={copy}>{COPY}Copiar código</button>
      </div>
      <p role="status" className="eyebrow" style={{ textAlign: "center", minHeight: 16, color: "var(--menta-ink)", overflowWrap: "anywhere" }}>{note}</p>

      <div>
        <div className="topbar" style={{ minHeight: 0, marginBottom: 10 }}>
          <p className="eyebrow">Ya entraron</p>
          <p className="eyebrow">{members.length} {members.length === 1 ? "persona" : "personas"}</p>
        </div>
        <div className="row" style={{ flexWrap: "wrap", gap: 8 }} aria-live="polite">
          {sorted.map((m) => (
            <span key={m.user_id} className={`pill lg ${m.user_id === uid ? "pill-menta" : "pill-gray"}`} style={m.user_id === uid ? undefined : { color: "var(--ink)" }}>
              {m.user_id === uid ? "Tú" : m.name}
            </span>
          ))}
          <span className="pill lg pill-wait">Esperando…</span>
        </div>
      </div>

      {!fromMesa && (
        <div className="end-cta">
          <button className="btn btn-primary btn-block" onClick={() => go(`/b/${billId}`)}>Ir a la salida</button>
        </div>
      )}
    </main>
  );
  return fromMesa ? <TableShell data={data} uid={uid} tab="qr">{screen}</TableShell> : screen;
}
