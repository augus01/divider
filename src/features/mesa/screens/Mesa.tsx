import { useEffect } from "react";
import { LoadError } from "@/components/LoadError";
import { LogoLoader } from "@/components/LogoLoader";
import { Qr, ShareLink, joinUrl } from "@/components/Qr";
import { TableShell, useTable } from "@/features/cuenta";
import { prefetchRounds, useFollowHost, useRound } from "@/features/minijuegos";
import { go } from "@/shared/navigation";
import { Boletas } from "../components/Boletas";
import { ConfirmSheet } from "../components/ConfirmSheet";
import { EveryoneOwes } from "../components/EveryoneOwes";
import { PendingAmount } from "../components/PendingAmount";
import { Resumen } from "../components/Resumen";
import { useMesa, type MesaModel } from "../hooks/useMesa";

/** Los invitados entran solos al juego cuando el anfitrión lo inicia. */
function FollowHost({ billId, uid, name, joinedAt }: { billId: string; uid: string; name: string; joinedAt?: string }) {
  useFollowHost(useRound(billId, uid, name), billId, go, { joinedAt });
  return null;
}

export function Mesa({ billId, uid, receiptId, summary = false }: { billId: string; uid: string; receiptId?: string; summary?: boolean }) {
  const { data, error, setData, reload } = useTable(billId);

  useEffect(() => { void prefetchRounds(billId); }, [billId]);

  if (error) return <LoadError what="la salida" onRetry={() => void reload()} />;
  if (!data) return <LogoLoader label="Abriendo la salida…" />;
  return (
    <TableShell data={data} uid={uid} tab={summary ? "resumen" : "boletas"}>
      <MesaView {...{ data, setData, reload, uid, receiptId, summary }} />
    </TableShell>
  );
}

function MesaView({ summary, ...input }: Parameters<typeof useMesa>[0] & { summary: boolean }) {
  const mesa = useMesa(input);
  const { billId, uid, me, isHost, actionError, confirming } = mesa;
  const alert = actionError && !confirming && <div className="error" role="alert">{actionError}</div>;
  return (
    <main className={`app${summary ? "" : " mesa-page"}`}>
      {!isHost && me && <FollowHost billId={billId} uid={uid} name={me.name} joinedAt={me.joined_at} />}
      {summary ? <><Resumen mesa={mesa} />{alert}</> : (
        <>
          <MesaTitle mesa={mesa} />
          <div className="mesa-grid">
            {!mesa.closed && <InviteCard mesa={mesa} />}
            <div className="mesa-main stack" style={{ gap: 16 }}>
              <Boletas mesa={mesa} />
              {alert}
            </div>
            <aside className="mesa-side">
              <PendingAmount mesa={mesa} />
              <EveryoneOwes mesa={mesa} />
            </aside>
          </div>
        </>
      )}
      <ConfirmSheet mesa={mesa} />
    </main>
  );
}

function MesaTitle({ mesa: { closed, done, hasItems } }: { mesa: MesaModel }) {
  return (
    <div className="mesa-title">
      <h1>{closed ? "Cuenta cerrada" : done && !hasItems ? "Partes iguales" : "Elige tus gastos"}</h1>
      <p className="lede" style={{ marginTop: 12 }}>
        {closed
          ? "Quedó guardada en Mis salidas."
          : "Tu grupo ve los montos en vivo. El anfitrión cierra la cuenta desde Resumen."}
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
