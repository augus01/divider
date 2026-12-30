import { useMemo, useState } from "react";
import { type Claim, type Receipt, type TableData, type useTable } from "@/features/cuenta";
import { loadRoundResults, type useRound } from "@/features/minijuegos";
import { go } from "@/shared/navigation";
import { claimItem, closeBill, deleteReceipt, releaseItem, setReceiptPayer, setReceiptTip, splitItem } from "../api/mesa";
import { claimErrorMessage, closeErrorMessage } from "../domain/errors";
import { amountsToPay, tableView } from "../domain/tableView";
import { failureMessage } from "@/shared/errors";

type MesaInput = Pick<ReturnType<typeof useTable>, "setData" | "reload"> & {
  data: TableData; uid: string; receiptId?: string; round: ReturnType<typeof useRound>;
};

/** Lo que muestra la mesa y lo que se puede hacer en ella. */
export function useMesa({ data, setData, reload, uid, receiptId, round }: MesaInput) {
  const [actionError, setActionError] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);
  const [claimPending, setClaimPending] = useState(false);
  const [confirming, setConfirming] = useState<{ trigger: HTMLButtonElement; receipt?: Receipt } | null>(null);
  const [draft, setDraft] = useState<{ itemId: string; users: string[] } | null>(null);
  const [splitError, setSplitError] = useState<string | null>(null);
  const [expandedShares, setExpandedShares] = useState<Set<string>>(new Set());

  const { rounds, scores } = round;
  const view = useMemo(() => tableView(data, uid, { rounds, scores }, receiptId), [data, uid, rounds, scores, receiptId]);
  const { billId, members, claims, split, detail, closed, canEditSplit } = view;
  const busy = closing || claimPending;

  function askConfirmation(trigger: HTMLButtonElement, receipt?: Receipt) {
    setActionError(null);
    setConfirming({ trigger, receipt });
  }

  async function close() {
    if (closed || busy) return;
    setClosing(true); setActionError(null);
    const claimSnapshot: Record<string, Record<string, number>> = {};
    for (const { item_id, user_id, shares } of claims) {
      if (split.byItem[item_id]?.some((part) => part.userId === user_id)) {
        (claimSnapshot[item_id] ??= {})[user_id] = shares;
      }
    }
    const results = await loadRoundResults(billId);
    if (results.error) {
      setClosing(false);
      setActionError(failureMessage(results.error, "No pudimos consultar las rondas. Intenta de nuevo."));
      return;
    }
    const amounts = amountsToPay(split, members, results);
    if (members.some(({ user_id }) => amounts[user_id] !== view.amounts[user_id])) {
      await round.reload();
      setClosing(false);
      setActionError("Los montos cambiaron por el juego. Revísalos y vuelve a cerrar.");
      return;
    }
    const { error } = await closeBill(billId, amounts, claimSnapshot);
    setClosing(false);
    if (error) setActionError(closeErrorMessage(error));
    else setConfirming(null);
    void reload();
  }

  async function toggle(itemId: string) {
    if (closed || busy) return;
    setActionError(null);
    setClaimPending(true);
    const previous = claims.find((c) => c.item_id === itemId && c.user_id === uid);
    const otherClaims = (list: Claim[]) => list.filter((c) => !(c.item_id === itemId && c.user_id === uid));
    // Optimista: la mesa entera lo verá por Realtime.
    setData((d) => d && {
      ...d,
      claims: previous
        ? otherClaims(d.claims)
        : [...otherClaims(d.claims), { item_id: itemId, user_id: uid, bill_id: billId, shares: 1 }],
    });
    const res = previous
      ? await releaseItem(itemId, uid)
      : await claimItem(billId, itemId);
    if (res.error) {
      setData((d) => d && {
        ...d,
        claims: previous ? [...otherClaims(d.claims), previous] : otherClaims(d.claims),
      });
      setActionError(claimErrorMessage(res.error));
    }
    await reload();
    setClaimPending(false);
  }

  async function saveSplit() {
    if (!canEditSplit || busy || !draft?.users.length) return;
    setClaimPending(true);
    setActionError(null);
    setSplitError(null);
    const { error } = await splitItem(draft.itemId, draft.users);
    if (error) {
      setSplitError(failureMessage(error, "No pudimos guardar la división. Intenta de nuevo."));
    } else {
      await reload();
      setDraft(null);
    }
    setClaimPending(false);
  }

  async function removeReceipt(receipt: Receipt) {
    if (closed || busy) return;
    setClaimPending(true); setActionError(null);
    const { error } = await deleteReceipt(receipt.id);
    if (error) setActionError(failureMessage(error, "No pudimos quitar la boleta. Intenta de nuevo."));
    else {
      setConfirming(null);
      if (detail) go(`/b/${billId}`);
    }
    await reload();
    setClaimPending(false);
  }

  async function setPayer(receipt: Receipt, userId: string) {
    if (closed || busy) return;
    setClaimPending(true); setActionError(null);
    const { error } = await setReceiptPayer(receipt.id, userId);
    if (error) setActionError(failureMessage(error, "No pudimos guardar quién pagó. Intenta de nuevo."));
    await reload();
    setClaimPending(false);
  }

  async function setTip(receipt: Receipt, next: { tip_pct: number; tip_amount: number | null }) {
    if (closed || busy) return;
    setClaimPending(true); setActionError(null);
    const { error } = await setReceiptTip(receipt.id, next.tip_pct, next.tip_amount);
    if (error) setActionError(failureMessage(error, "No pudimos guardar la propina. Intenta de nuevo."));
    await reload();
    setClaimPending(false);
  }

  function editSplit(next: typeof draft) {
    setSplitError(null);
    setDraft(next);
  }

  function toggleShares(itemId: string) {
    setExpandedShares((current) => {
      const next = new Set(current);
      if (next.has(itemId)) next.delete(itemId);
      else next.add(itemId);
      return next;
    });
  }

  return {
    ...view, busy, closing, actionError, confirming, draft, splitError, expandedShares,
    askConfirmation, dismissConfirmation: () => setConfirming(null),
    close, toggle, saveSplit, removeReceipt, setPayer, setTip, editSplit, toggleShares,
  };
}

export type MesaModel = ReturnType<typeof useMesa>;
