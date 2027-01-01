import { useId, useMemo, useRef, useState } from "react";
import { LanguageToggle } from "@/components/LanguageToggle";
import { LoadError } from "@/components/LoadError";
import { Brand } from "@/components/Logo";
import { ModalSheet } from "@/components/ModalSheet";
import { Qr, ShareLink } from "@/components/Qr";
import { ScreenSkeleton } from "@/components/ScreenSkeleton";
import { money } from "@/shared/format";
import { SHARED_COPY } from "@/shared/i18n";
import { setLocale } from "@/shared/locale";
import { appHref, go } from "@/shared/navigation";
import { GROUP_INACTIVE_DAYS } from "@/shared/retention";
import { useLocale } from "@/shared/useLocale";
import { computeGroupBalances, personalGroupBalances, type GroupBillRow } from "../domain/balance";
import { GRUPOS_COPY } from "../domain/copy";
import { useGrupo } from "../hooks/useGrupo";

function groupJoinUrl(code: string) {
  return `${location.origin}${appHref(`/g/${code}`)}`;
}

function billHref(bill: GroupBillRow, uid: string) {
  if (bill.status === "closed") return appHref(`/b/${bill.id}/resumen`);
  if (bill.status === "draft" && bill.host_id === uid) return appHref(`/b/${bill.id}/boleta`);
  if (bill.status === "review" && bill.host_id === uid) return appHref(`/b/${bill.id}/division`);
  return appHref(`/b/${bill.id}`);
}

export function Grupo({ groupId, uid }: { groupId: string; uid: string }) {
  const locale = useLocale();
  const t = GRUPOS_COPY[locale];
  const { ledger, loading, error, retry, startOuting, creating, createError, joinOuting } = useGrupo(groupId);
  const joinTitleId = useId();
  const [joinSheet, setJoinSheet] = useState<{ bill: GroupBillRow; trigger: HTMLButtonElement } | null>(null);
  const [joining, setJoining] = useState(false);
  const joiningRef = useRef(false);
  const [joinError, setJoinError] = useState<string | null>(null);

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
    () => personalGroupBalances(balances, uid, (id) => nameMap.get(id) ?? t.memberFallback, locale),
    [balances, uid, nameMap, t.memberFallback, locale],
  );
  const otherBalances = useMemo(
    () => balances.filter((b) => b.from !== uid && b.to !== uid),
    [balances, uid],
  );

  const billStatusLabel = (status: GroupBillRow["status"]) => {
    if (status === "closed") return t.statusClosed;
    if (status === "draft") return t.statusDraft;
    if (status === "review") return t.statusReview;
    return t.statusOpen;
  };

  async function confirmJoin() {
    if (!joinSheet || joiningRef.current) return;
    joiningRef.current = true;
    setJoining(true);
    setJoinError(null);
    try {
      const failed = await joinOuting(joinSheet.bill.id);
      if (failed) {
        setJoinError(failed);
        return;
      }
      const href = billHref({ ...joinSheet.bill, is_member: true }, uid);
      setJoinSheet(null);
      go(href);
    } finally {
      joiningRef.current = false;
      setJoining(false);
    }
  }

  if (loading) return <ScreenSkeleton variant="group" label={t.loadingGroup} />;
  if (error || !ledger) return <LoadError what={SHARED_COPY[locale].groupWhat} onRetry={retry} />;

  const { group, members, bills } = ledger;
  const inviteUrl = groupJoinUrl(group.code);
  const nameOf = (id: string) => nameMap.get(id) ?? t.memberFallback;

  return (
    <main className="app">
      <header className="topbar">
        <Brand />
        <div className="topbar-right">
          <a href={appHref("/salidas")} className="btn btn-ghost btn-sm">{t.myOutings}</a>
          <LanguageToggle locale={locale} onChange={setLocale} />
        </div>
      </header>

      <div className="stack" style={{ gap: 10 }}>
        <p className="eyebrow">{t.groupEyebrow(group.code)}</p>
        <h1 className="h-screen">{group.name}</h1>
        <button
          type="button"
          className="btn btn-primary btn-block"
          disabled={creating}
          onClick={() => { void startOuting(); }}
        >
          {creating ? t.creatingOuting : t.newOutingBtn}
        </button>
        {createError && <div className="error" role="alert">{createError}</div>}
      </div>

      <section className="panel" aria-label={t.runningBalance}>
        <p className="eyebrow">{t.runningBalance}</p>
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
            {ledger.closed.length === 0 ? t.noClosedBills : t.allSettled}
          </p>
        )}
        {otherBalances.length > 0 && (
          <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid var(--panel-line)" }}>
            <p className="eyebrow" style={{ marginBottom: 8 }}>{t.betweenOthers}</p>
            <ul className="grupo-balance-list">
              {otherBalances.map((b) => (
                <li key={`${b.from}-${b.to}-${b.currency}`} className="grupo-balance-sub">
                  {t.otherOwesLine(nameOf(b.from), money(b.amount, b.currency), nameOf(b.to))}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section aria-labelledby="group-members-title">
        <h2 id="group-members-title" className="eyebrow">{t.membersTitle(members.length)}</h2>
        <ul className="members-strip" style={{ marginTop: 8 }}>
          {members.map((m) => {
            const me = m.user_id === uid;
            return (
              <li key={m.user_id} className={`member-chip${me ? " me" : ""}`}>
                <span className="mini-avatar" aria-hidden="true">{m.name.charAt(0).toUpperCase()}</span>
                {m.name}{me && t.youSuffix}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="resumen-card" aria-label={t.groupOutingsAria}>
        <h2 className="eyebrow">{t.groupOutingsTitle(bills.length)}</h2>
        {bills.length === 0 ? (
          <p className="muted" style={{ marginTop: 10, fontSize: 14 }}>{t.noGroupOutings}</p>
        ) : (
          <div className="list" style={{ marginTop: 10 }}>
            {bills.map((b) => {
              const content = (
                <>
                  <div>
                    <p className="name">{b.merchant?.trim() || t.unnamedOuting}</p>
                    <p className="sub">{billStatusLabel(b.status)} · {t.people(b.people)}</p>
                  </div>
                  {b.total != null && <span className="num" style={{ fontWeight: 500 }}>{money(b.total, b.currency)}</span>}
                </>
              );
              if (!b.is_member && b.status !== "closed") {
                return (
                  <button
                    key={b.id}
                    type="button"
                    className="list-row grupo-outing-join"
                    aria-haspopup="dialog"
                    onClick={(e) => { setJoinError(null); setJoinSheet({ bill: b, trigger: e.currentTarget }); }}
                  >
                    {content}
                  </button>
                );
              }
              return <a key={b.id} href={billHref(b, uid)} className="list-row">{content}</a>;
            })}
          </div>
        )}
      </section>

      <section className="resumen-card" aria-label={t.inviteTitle}>
        <p className="eyebrow" style={{ marginBottom: 12 }}>{t.inviteTitle}</p>
        <div className="stack" style={{ gap: 12, alignItems: "center" }}>
          <Qr value={inviteUrl} label={t.qrAria(group.name)} />
          <p className="code">{group.code}</p>
          <p className="ink-2" style={{ fontSize: 14, textAlign: "center" }}>{t.inviteHint}</p>
          <ShareLink url={inviteUrl} text={t.inviteShareText(group.name, group.code)} />
          <p className="muted" style={{ fontSize: 12, textAlign: "center" }}>{t.inactiveHint(GROUP_INACTIVE_DAYS)}</p>
        </div>
      </section>

      {joinSheet && (
        <ModalSheet
          labelledBy={joinTitleId}
          trigger={joinSheet.trigger}
          onDismiss={() => { if (!joining) setJoinSheet(null); }}
          dismissible={!joining}
        >
          <div className="sheet">
            <h2 id={joinTitleId} style={{ fontSize: 24 }}>{t.joinOutingTitle}</h2>
            <p className="ink-2" style={{ fontSize: 14 }}>
              {t.joinOutingBody(joinSheet.bill.merchant?.trim() || t.unnamedOuting)}
            </p>
            {joinError && <div className="error" role="alert">{joinError}</div>}
            <button data-sheet-focus type="button" className="btn btn-primary btn-block" disabled={joining} onClick={() => void confirmJoin()}>
              {joining && <span className="spinner" />} {joining ? t.joiningOuting : t.joinOutingBtn}
            </button>
            <button type="button" className="btn btn-ghost btn-block" disabled={joining} onClick={() => setJoinSheet(null)}>
              {SHARED_COPY[locale].cancel}
            </button>
          </div>
        </ModalSheet>
      )}
    </main>
  );
}
