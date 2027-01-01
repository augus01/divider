import { useEffect, useRef } from "react";
import { itemShares } from "@/features/cuenta";
import { money } from "@/shared/format";
import { useLocale } from "@/shared/useLocale";
import { SALIDA_COPY } from "../domain/copy";
import { SALIDA_DETAIL_COPY } from "../domain/copyDetail";
import { joinNames } from "../domain/tableView";
import type { SalidaModel } from "../hooks/useSalida";

/** Ítems de una boleta: elegir por ítem o por unidad, soltar y dividir. */
export function ItemList({ salida, receiptId }: { salida: SalidaModel; receiptId: string }) {
  const locale = useLocale();
  const tc = SALIDA_COPY[locale];
  const t = SALIDA_DETAIL_COPY[locale];
  const {
    items, members, claims, split, uid, cur, nameOf, closed, busy, canEditSplit, draft, splitError, expandedShares,
    toggle, setUnits, editSplit, toggleShares, saveSplit,
  } = salida;
  const editor = useRef<HTMLDivElement>(null);
  const editingId = canEditSplit ? draft?.itemId : undefined;
  useEffect(() => { editor.current?.scrollIntoView({ block: "nearest" }); }, [editingId]);
  return (
    <div className="list">
      {items.filter((i) => i.kind === "item" && i.receipt_id === receiptId).map((it) => {
        const parts = split.byItem[it.id] ?? [];
        const owners = parts.map((part) => part.userId);
        const mine = owners.includes(uid);
        const myShares = claims.find((c) => c.item_id === it.id && c.user_id === uid)?.shares ?? 0;
        const multiUnit = it.qty > 1;
        const remaining = split.remainingByItem[it.id] ?? it.qty;
        const totalShares = parts.reduce((sum, part) => sum + part.shares, 0);
        const showUnitCounts = multiUnit && totalShares <= it.qty;
        const label = joinNames(owners.map(nameOf), locale);
        const shared = parts.length > 1;
        const editInDetails = multiUnit && shared;
        const showTopSplitButton = canEditSplit && !editInDetails;
        const keepActionsInline = showTopSplitButton && (owners.length > 1 || (owners.length > 0 && !mine));
        const editing = canEditSplit && draft?.itemId === it.id;
        const preview = editing ? itemShares(it.line_total, draft.users.map((user_id) => ({ user_id, shares: 1 }))) : [];
        const sharesId = `shares-${it.id}`;
        const sharesExpanded = expandedShares.has(it.id);
        const openEditor = () => editSplit(editing ? null : { itemId: it.id, users: owners.length ? owners : [uid] });
        return (
          <div key={it.id} className="list-row split-row">
            <div className={`split-row-top${keepActionsInline ? " split-row-inline" : ""}`}>
              <div>
                <p className="name">{it.name}{multiUnit ? ` ×${it.qty}` : ""}</p>
                <p className="sub num">
                  {money(it.line_total, cur)}
                  {!owners.length ? (
                    <> · <span style={{ color: "var(--brasa-ink)" }}>{tc.unassignedLabel}</span></>
                  ) : remaining > 0 ? (
                    <> · <span style={{ color: "var(--brasa-ink)" }}>{t.unitsLeft(remaining)}</span></>
                  ) : null}
                </p>
              </div>
              {!closed && (
                <div className="split-actions">
                  {multiUnit ? (
                    myShares > 0 ? (
                      remaining > 0 ? (
                        <div className="unit-stepper" role="group" aria-label={t.yourUnitsAria(it.name)}>
                          <button type="button" className="btn btn-ghost btn-sm unit-btn" disabled={busy || editing}
                            aria-label={t.releaseUnitAria(it.name, myShares === 1)}
                            onClick={() => void setUnits(it.id, myShares - 1)}>
                            −
                          </button>
                          <span className="unit-count num">{myShares}</span>
                          <button type="button" className="btn btn-ghost btn-sm unit-btn"
                            disabled={busy || editing || myShares >= it.qty}
                            aria-label={t.takeAnotherUnitAria(it.name)}
                            onClick={() => void setUnits(it.id, myShares + 1)}>
                            +
                          </button>
                        </div>
                      ) : (
                        <button type="button" className="btn btn-ghost btn-sm" disabled={busy || editing}
                          aria-label={t.releaseUnitAria(it.name, myShares === 1)}
                          onClick={() => void setUnits(it.id, myShares - 1)}>
                          {t.releaseOneBtn(myShares === 1)}
                        </button>
                      )
                    ) : (
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => void setUnits(it.id, 1)} disabled={busy || editing}
                        aria-label={remaining > 0 ? t.takeOneAria(it.name) : t.joinItemAria(it.name, label)}>
                        {remaining > 0 ? t.takeOneBtn : t.joinBtn}
                      </button>
                    )
                  ) : (
                    <button className="btn btn-ghost btn-sm" onClick={() => void toggle(it.id)} disabled={busy || editing}
                      aria-label={mine ? t.unclaimAria(it.name) : owners.length ? t.joinItemAria(it.name, label) : t.mineAria(it.name)}>
                      {mine ? t.removeMineBtn : owners.length ? t.joinBtn : t.mineBtn}
                    </button>
                  )}
                  {showTopSplitButton && (
                    <button className="btn btn-ghost btn-sm" disabled={busy} aria-expanded={editing}
                      aria-controls={editing ? `split-${it.id}` : undefined}
                      aria-label={t.editSplitAria(it.name, owners.length > 1)}
                      onClick={openEditor}>
                      {owners.length > 1 ? t.editSplitBtn : t.splitBtn}
                    </button>
                  )}
                </div>
              )}
            </div>
            {shared && (
              <button type="button" className="btn btn-ghost btn-sm split-shares-toggle"
                aria-expanded={sharesExpanded} aria-controls={sharesId}
                onClick={() => toggleShares(it.id)}>
                {t.betweenPeople(parts.length)}
              </button>
            )}
            {parts.length > 0 && (
              <div id={sharesId} hidden={shared && !sharesExpanded} className="split-shares-wrap">
                <ul className="split-shares" aria-label={t.sharesAria(it.name)}>
                  {parts.map(({ userId, amount, shares }) => (
                    <li key={userId} className={`pill ${userId === uid ? "pill-menta" : "pill-gray"}`}>
                      {nameOf(userId)}{showUnitCounts ? ` ×${shares}` : ""} <span className="num">{money(amount, cur)}</span>
                    </li>
                  ))}
                </ul>
                {!closed && editInDetails && canEditSplit && (
                  <button type="button" className="btn btn-ghost btn-sm split-shares-edit" disabled={busy}
                    aria-expanded={editing} aria-controls={editing ? `split-${it.id}` : undefined}
                    aria-label={t.editSplitAria(it.name, true)} onClick={openEditor}>
                    {t.editSplitBtn}
                  </button>
                )}
              </div>
            )}
            {editing && (
              <fieldset className="split-editor" id={`split-${it.id}`} disabled={busy}>
                <legend>{t.splitLegend(it.name)}</legend>
                <p className="sub">{t.splitDesc(it.qty, owners.length > 0)}</p>
                <button className="btn btn-ghost btn-sm" type="button" disabled={draft.users.length === members.length}
                  onClick={() => editSplit({ itemId: it.id, users: members.map((m) => m.user_id) })}>
                  {t.selectAll}
                </button>
                {members.map(({ user_id: userId }) => {
                  const part = preview.find((p) => p.userId === userId);
                  return (
                    <label key={userId} className="split-option">
                      <input type="checkbox" checked={!!part} onChange={(e) => editSplit({
                        itemId: it.id,
                        users: e.target.checked ? [...draft.users, userId] : draft.users.filter((u) => u !== userId),
                      })} />
                      <span>{nameOf(userId)}</span>
                      {part && <span className="num">{money(part.amount, cur)}</span>}
                    </label>
                  );
                })}
                {splitError && <div className="error" role="alert">{splitError}</div>}
                <div ref={editor} className="split-actions">
                  <button className="btn btn-primary btn-sm" disabled={!draft.users.length} onClick={() => void saveSplit()}>{t.saveSplit}</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => editSplit(null)}>{tc.cancel}</button>
                </div>
              </fieldset>
            )}
          </div>
        );
      })}
      {items.filter((i) => i.kind === "discount" && i.receipt_id === receiptId).map((it) => (
        <div key={it.id} className="list-row" style={{ color: "var(--menta-ink)" }}>
          <div>
            <p className="name">{it.name}</p>
            <p className="sub">{t.discountDesc}</p>
          </div>
          <span className="num" style={{ fontSize: 15, fontWeight: 500 }}>−{money(Math.abs(it.line_total), cur)}</span>
        </div>
      ))}
    </div>
  );
}
