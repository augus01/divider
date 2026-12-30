import { useEffect, useRef } from "react";
import { itemShares } from "@/features/cuenta";
import { money } from "@/shared/format";
import { joinNames } from "../domain/tableView";
import type { MesaModel } from "../hooks/useMesa";

/** Ítems de una boleta: elegir por ítem o por unidad, quitar y dividir. */
export function ItemList({ mesa, receiptId }: { mesa: MesaModel; receiptId: string }) {
  const {
    items, members, claims, split, uid, cur, nameOf, closed, busy, canEditSplit, draft, splitError, expandedShares,
    toggle, setUnits, editSplit, toggleShares, saveSplit,
  } = mesa;
  const editor = useRef<HTMLDivElement>(null);
  const editingId = canEditSplit ? draft?.itemId : undefined;
  // Al abrir la división, sus botones quedan a la vista sobre la barra inferior.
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
        const label = joinNames(owners.map(nameOf));
        const keepActionsInline = canEditSplit && (owners.length > 1 || (owners.length > 0 && !mine));
        const editing = canEditSplit && draft?.itemId === it.id;
        const preview = editing ? itemShares(it.line_total, draft.users.map((user_id) => ({ user_id, shares: 1 }))) : [];
        const shared = parts.length > 1;
        const sharesId = `shares-${it.id}`;
        const sharesExpanded = expandedShares.has(it.id);
        return (
          <div key={it.id} className="list-row split-row">
            <div className={`split-row-top${keepActionsInline ? " split-row-inline" : ""}`}>
              <div>
                <p className="name">{it.name}{multiUnit ? ` ×${it.qty}` : ""}</p>
                <p className="sub num">
                  {money(it.line_total, cur)}
                  {!owners.length ? (
                    <> · <span style={{ color: "var(--brasa-ink)" }}>Sin asignar</span></>
                  ) : remaining > 0 ? (
                    <> · <span style={{ color: "var(--brasa-ink)" }}>{remaining === 1 ? "Falta 1 unidad" : `Faltan ${remaining} unidades`}</span></>
                  ) : null}
                </p>
              </div>
              {!closed && (
                <div className="split-actions">
                  {multiUnit ? (
                    myShares > 0 ? (
                      <div className="unit-stepper" role="group" aria-label={`Tus unidades de ${it.name}`}>
                        <button type="button" className="btn btn-ghost btn-sm unit-btn" disabled={busy || editing}
                          aria-label={myShares === 1 ? `Quitar mi parte de ${it.name}` : `Quitar 1 unidad de ${it.name}`}
                          onClick={() => void setUnits(it.id, myShares - 1)}>
                          −
                        </button>
                        <span className="unit-count num">{myShares}</span>
                        <button type="button" className="btn btn-ghost btn-sm unit-btn"
                          disabled={busy || editing || remaining === 0 || myShares >= it.qty}
                          aria-label={`Tomar otra unidad de ${it.name}`}
                          onClick={() => void setUnits(it.id, myShares + 1)}>
                          +
                        </button>
                      </div>
                    ) : (
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => void setUnits(it.id, 1)} disabled={busy || editing}
                        aria-label={remaining > 0 ? `Tomar 1 de ${it.name}` : `Sumarme a ${it.name}, que tiene ${label}`}>
                        {remaining > 0 ? "Tomar 1" : "Sumarme"}
                      </button>
                    )
                  ) : (
                    <button className="btn btn-ghost btn-sm" onClick={() => void toggle(it.id)} disabled={busy || editing}
                      aria-label={mine ? `Quitar mi parte de ${it.name}` : owners.length ? `Sumarme a ${it.name}, que tiene ${label}` : `Es mío: ${it.name}`}>
                      {mine ? "Quitar" : owners.length ? "Sumarme" : "Es mío"}
                    </button>
                  )}
                  {canEditSplit && (
                    <button className="btn btn-ghost btn-sm" disabled={busy} aria-expanded={editing}
                      aria-controls={editing ? `split-${it.id}` : undefined}
                      aria-label={`${owners.length > 1 ? "Editar división de" : "Dividir"} ${it.name}`}
                      onClick={() => editSplit(editing ? null : { itemId: it.id, users: owners.length ? owners : [uid] })}>
                      {owners.length > 1 ? "Editar división" : "Dividir"}
                    </button>
                  )}
                </div>
              )}
            </div>
            {shared && (
              <button type="button" className="btn btn-ghost btn-sm split-shares-toggle"
                aria-expanded={sharesExpanded} aria-controls={sharesId}
                onClick={() => toggleShares(it.id)}>
                Entre {parts.length} personas
              </button>
            )}
            {parts.length > 0 && (
              <ul className="split-shares" id={sharesId} aria-label={`Partes de ${it.name}`} hidden={shared && !sharesExpanded}>
                {parts.map(({ userId, amount, shares }) => (
                  <li key={userId} className={`pill ${userId === uid ? "pill-menta" : "pill-gray"}`}>
                    {nameOf(userId)}{showUnitCounts ? ` ×${shares}` : ""} <span className="num">{money(amount, cur)}</span>
                  </li>
                ))}
              </ul>
            )}
            {editing && (
              <fieldset className="split-editor" id={`split-${it.id}`} disabled={busy}>
                <legend>¿Quiénes comparten {it.name}?</legend>
                <p className="sub">
                  El total de {multiUnit ? `las ${it.qty} unidades` : "este ítem"} se reparte en partes iguales.
                  {owners.length > 0 && " Al guardar, se reemplaza la asignación actual."}
                </p>
                <button className="btn btn-ghost btn-sm" type="button" disabled={draft.users.length === members.length}
                  onClick={() => editSplit({ itemId: it.id, users: members.map((m) => m.user_id) })}>
                  Seleccionar a todos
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
                  <button className="btn btn-primary btn-sm" disabled={!draft.users.length} onClick={() => void saveSplit()}>Guardar división</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => editSplit(null)}>Cancelar</button>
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
            <p className="sub">Se reparte según lo que consumió cada persona.</p>
          </div>
          <span className="num" style={{ fontSize: 15, fontWeight: 500 }}>−{money(Math.abs(it.line_total), cur)}</span>
        </div>
      ))}
    </div>
  );
}
