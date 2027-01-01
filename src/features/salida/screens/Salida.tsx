import { useEffect } from "react";
import { LoadError } from "@/components/LoadError";
import { Qr, ShareLink, joinUrl } from "@/components/Qr";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { TableShell, useTable } from "@/features/cuenta";
import { prefetchRounds, useFollowHost, useRound } from "@/features/minijuegos";
import { incoming, prefetchPagos, usePagos } from "@/features/pagos";
import { SHARED_COPY } from "@/shared/i18n";
import { go } from "@/shared/navigation";
import { useLocale } from "@/shared/useLocale";
import { Boletas } from "../components/Boletas";
import { ConfirmSheet } from "../components/ConfirmSheet";
import { EveryoneOwes } from "../components/EveryoneOwes";
import { PendingAmount } from "../components/PendingAmount";
import { PrivacyActions } from "../components/PrivacyActions";
import { Resumen } from "../components/Resumen";
import { SALIDA_COPY } from "../domain/copy";
import { useDemoPlay } from "../hooks/useDemoPlay";
import { useSalida, type SalidaModel } from "../hooks/useSalida";

export function Salida({ billId, uid, receiptId, summary = false }: { billId: string; uid: string; receiptId?: string; summary?: boolean }) {
  const locale = useLocale();
  const { data, error, setData, reload } = useTable(billId);

  useEffect(() => { void prefetchRounds(billId); void prefetchPagos(billId); }, [billId]);

  if (!data && error) return <LoadError what={SHARED_COPY[locale].billWhat} onRetry={() => void reload()} />;
  if (!data) return <ScreenSkeleton variant={summary ? "summary" : "table"} label={SALIDA_COPY[locale].openingOuting} />;
  return <SalidaView key={billId} {...{ data, setData, reload, uid, receiptId, summary, syncError: error }} />;
}

function SalidaView({ summary, syncError, ...input }: Omit<Parameters<typeof useSalida>[0], "round"> & { summary: boolean; syncError: string | null }) {
  const locale = useLocale();
  const t = SALIDA_COPY[locale];
  const { data, uid } = input;
  const billId = data.bill.id;
  const me = data.members.find((m) => m.user_id === uid);
  const round = useRound(billId, uid, me?.name ?? "", Boolean(me));
  const pagos = usePagos(billId, uid);
  const model = useSalida({ ...input, round });
  useDemoPlay({
    data,
    uid,
    payments: pagos.payments,
    allowClaims: true,
    reloadTable: input.reload,
    reloadPagos: pagos.reload,
  });
  const { closed, isHost, actionError, confirming } = model;
  const salida = {
    ...model,
    receivesMoney: model.receivesMoney && (!closed || incoming(model.transfers, pagos.payments, uid).pending.length > 0),
  };
  useFollowHost(round, billId, go, { enabled: !isHost && !!me, joinedAt: me?.joined_at });

  // Sin las rondas los montos saldrían sin el recargo; en una cuenta cerrada ya están guardados.
  if (!closed && round.error) return <LoadError what={t.gamesWhat} onRetry={() => void round.reload()} />;
  if (!closed && round.loading) return <ScreenSkeleton variant={summary ? "summary" : "table"} label={t.openingOuting} />;
  const alert = actionError && !confirming && <div className="error" role="alert">{actionError}</div>;
  const syncAlert = syncError && (
    <div className="error row" role="alert" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
      <span>{syncError}</span>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => void input.reload()}>{SHARED_COPY[locale].retry}</button>
    </div>
  );
  return (
    <TableShell data={data} uid={uid} tab={summary ? "resumen" : "boletas"}>
      <main className={summary ? "app" : "app salida-page"}>
        {syncAlert}
        {summary ? <><Resumen salida={salida} pagos={pagos} />{alert}</> : (
          <>
            <SalidaTitle salida={salida} />
            <div className="salida-grid">
              {!salida.closed && <InviteCard salida={salida} />}
              <div className="salida-main stack" style={{ gap: 16 }}>
                <Boletas salida={salida} />
                {alert}
              </div>
              <aside className="salida-side">
                <PendingAmount salida={salida} />
                <EveryoneOwes salida={salida} />
              </aside>
            </div>
          </>
        )}
        <PrivacyActions billId={billId} canAnonymize={closed && !!me} reload={input.reload} />
        <ConfirmSheet salida={salida} />
      </main>
    </TableShell>
  );
}

function SalidaTitle({ salida: { closed, done, hasItems } }: { salida: SalidaModel }) {
  const t = SALIDA_COPY[useLocale()];
  return (
    <div className="salida-title">
      <h1>{closed ? t.closedHeading : done && !hasItems ? t.equalHeading : t.chooseHeading}</h1>
      <p className="lede" style={{ marginTop: 12 }}>
        {closed ? t.closedLede : t.liveLede}
      </p>
    </div>
  );
}

function InviteCard({ salida: { bill } }: { salida: SalidaModel }) {
  const t = SALIDA_COPY[useLocale()];
  const url = joinUrl(bill.code);
  return (
    <aside className="salida-qr-card">
      <p className="eyebrow" style={{ marginBottom: 16 }}>{t.inviteEyebrow}</p>
      <Qr value={url} label={t.inviteQrAria(bill.code)} />
      <p className="code" style={{ marginTop: 16 }}>{bill.code}</p>
      <p className="ink-2" style={{ marginTop: 8, fontSize: 14, lineHeight: 1.45 }}>{t.inviteHint}</p>
      <div style={{ marginTop: 16 }}><ShareLink url={url} text={t.inviteShareText(bill.merchant || t.fallbackOutingName, bill.code)} /></div>
    </aside>
  );
}
