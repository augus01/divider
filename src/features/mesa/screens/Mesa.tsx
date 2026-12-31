import { useEffect } from "react";
import { LoadError } from "@/components/LoadError";
import { Qr, ShareLink, joinUrl } from "@/components/Qr";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { TableShell, useTable } from "@/features/cuenta";
import { prefetchRounds, useFollowHost, useRound } from "@/features/minijuegos";
import { incoming, prefetchPagos, usePagos } from "@/features/pagos";
import { go } from "@/shared/navigation";
import { Boletas } from "../components/Boletas";
import { ConfirmSheet } from "../components/ConfirmSheet";
import { EveryoneOwes } from "../components/EveryoneOwes";
import { PendingAmount } from "../components/PendingAmount";
import { PrivacyActions } from "../components/PrivacyActions";
import { Resumen } from "../components/Resumen";
import { useDemoPlay } from "../hooks/useDemoPlay";
import { useMesa, type MesaModel } from "../hooks/useMesa";

export function Mesa({ billId, uid, receiptId, summary = false }: { billId: string; uid: string; receiptId?: string; summary?: boolean }) {
  const { data, error, setData, reload } = useTable(billId);

  useEffect(() => { void prefetchRounds(billId); void prefetchPagos(billId); }, [billId]);

  if (!data && error) return <LoadError what="la salida" onRetry={() => void reload()} />;
  if (!data) return <ScreenSkeleton variant={summary ? "summary" : "table"} label="Abriendo la salida…" />;
  return <MesaView key={billId} {...{ data, setData, reload, uid, receiptId, summary, syncError: error }} />;
}

function MesaView({ summary, syncError, ...input }: Omit<Parameters<typeof useMesa>[0], "round"> & { summary: boolean; syncError: string | null }) {
  const { data, uid } = input;
  const billId = data.bill.id;
  const me = data.members.find((m) => m.user_id === uid);
  const round = useRound(billId, uid, me?.name ?? "", Boolean(me));
  const pagos = usePagos(billId, uid);
  const model = useMesa({ ...input, round });
  useDemoPlay({
    data,
    uid,
    payments: pagos.payments,
    allowClaims: true,
    reloadTable: input.reload,
    reloadPagos: pagos.reload,
  });
  const { closed, isHost, actionError, confirming } = model;
  const mesa = {
    ...model,
    receivesMoney: model.receivesMoney && (!closed || incoming(model.transfers, pagos.payments, uid).pending.length > 0),
  };
  // Los invitados entran solos al juego cuando el anfitrión lo inicia.
  useFollowHost(round, billId, go, { enabled: !isHost && !!me, joinedAt: me?.joined_at });

  // Sin las rondas los montos saldrían sin el recargo; en una cuenta cerrada ya están guardados.
  if (!closed && round.error) return <LoadError what="los juegos de la salida" onRetry={() => void round.reload()} />;
  if (!closed && round.loading) return <ScreenSkeleton variant={summary ? "summary" : "table"} label="Abriendo la salida…" />;
  const alert = actionError && !confirming && <div className="error" role="alert">{actionError}</div>;
  const syncAlert = syncError && (
    <div className="error row" role="alert" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
      <span>{syncError}</span>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => void input.reload()}>Reintentar</button>
    </div>
  );
  return (
    <TableShell data={data} uid={uid} tab={summary ? "resumen" : "boletas"}>
      <main className={summary ? "app" : "app mesa-page"}>
        {syncAlert}
        {summary ? <><Resumen mesa={mesa} pagos={pagos} />{alert}</> : (
          <>
            <MesaTitle mesa={mesa} />
            <div className="mesa-grid">
              {!mesa.closed && <InviteCard mesa={mesa} />}
              <div className="mesa-main stack" style={{ gap: 16 }}>
                <Boletas mesa={mesa} pagos={pagos} />
                {alert}
              </div>
              <aside className="mesa-side">
                <PendingAmount mesa={mesa} />
                <EveryoneOwes mesa={mesa} pagos={pagos} />
              </aside>
            </div>
          </>
        )}
        <PrivacyActions billId={billId} canAnonymize={closed && !!me} reload={input.reload} />
        <ConfirmSheet mesa={mesa} />
      </main>
    </TableShell>
  );
}

function MesaTitle({ mesa: { closed, done, hasItems } }: { mesa: MesaModel }) {
  return (
    <div className="mesa-title">
      <h1>{closed ? "Salida cerrada" : done && !hasItems ? "Partes iguales" : "Elige tus gastos"}</h1>
      <p className="lede" style={{ marginTop: 12 }}>
        {closed
          ? "Quedó guardada en Mis salidas."
          : "Tu grupo ve los montos en vivo. El anfitrión cierra la salida desde Resumen."}
      </p>
    </div>
  );
}

function InviteCard({ mesa: { bill } }: { mesa: MesaModel }) {
  const url = joinUrl(bill.code);
  return (
    <aside className="mesa-qr-card">
      <p className="eyebrow" style={{ marginBottom: 16 }}>Invita a tu grupo</p>
      <Qr value={url} label={`Código QR para entrar a la salida ${bill.code}`} />
      <p className="code" style={{ marginTop: 16 }}>{bill.code}</p>
      <p className="ink-2" style={{ marginTop: 8, fontSize: 14, lineHeight: 1.45 }}>Comparte el QR o el código con tu grupo.</p>
      <div style={{ marginTop: 16 }}><ShareLink url={url} text={`Súmate a "${bill.merchant || "la salida"}" en Divider. Código ${bill.code}`} /></div>
    </aside>
  );
}
