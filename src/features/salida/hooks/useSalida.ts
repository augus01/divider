import { useMemo, useRef, useState } from "react";
import { type Claim, type Receipt, type TableData, type useTable } from "@/features/cuenta";
import { loadRoundResults, type useRound } from "@/features/minijuegos";
import { failureMessage } from "@/shared/errors";
import { getLocale } from "@/shared/locale";
import { go } from "@/shared/navigation";
import { useLocale } from "@/shared/useLocale";
import { claimItem, closeBill, deleteReceipt, releaseItem, setItemClaim, setReceiptPayer, setReceiptTip, splitItem } from "../api/salida";
import { SALIDA_COPY } from "../domain/copy";
import { claimErrorMessage, closeErrorMessage } from "../domain/errors";
import { amountsToPay, tableView } from "../domain/tableView";

type SalidaInput = Pick<ReturnType<typeof useTable>, "setData" | "reload"> & {
  data: TableData; uid: string; receiptId?: string; round: ReturnType<typeof useRound>;
};

/** Lo que muestra la salida y lo que se puede hacer en ella. */
export function useSalida({ data, setData, reload, uid, receiptId, round }: SalidaInput) {
  const locale = useLocale();
  const [actionError, setActionError] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);
  const [claimPending, setClaimPending] = useState(false);
  const busyRef = useRef(false);
  const [confirming, setConfirming] = useState<{ trigger: HTMLButtonElement; receipt?: Receipt } | null>(null);
  const [draft, setDraft] = useState<{ itemId: string; users: string[] } | null>(null);
  const [splitError, setSplitError] = useState<string | null>(null);
  const [expandedShares, setExpandedShares] = useState<Set<string>>(new Set());

  const { rounds, scores } = round;
  const view = useMemo(() => tableView(data, uid, { rounds, scores }, receiptId, locale), [data, uid, rounds, scores, receiptId, locale]);
  const { billId, members, claims, split, detail, closed, canEditSplit } = view;
  const busy = closing || claimPending;

  function askConfirmation(trigger: HTMLButtonElement, receipt?: Receipt) {
    setActionError(null);
    setConfirming({ trigger, receipt });
  }

  async function close() {
    if (closed || busyRef.current) return;
    const t = SALIDA_COPY[getLocale()];
    busyRef.current = true;
    setClosing(true); setActionError(null);
    try {
      const claimSnapshot: Record<string, Record<string, number>> = {};
      for (const { item_id, user_id, shares } of claims) {
        if (split.byItem[item_id]?.some((part) => part.userId === user_id)) {
          (claimSnapshot[item_id] ??= {})[user_id] = shares;
        }
      }
      const results = await loadRoundResults(billId);
      if (results.error) {
        setActionError(failureMessage(results.error, t.roundsLoadError));
        return;
      }
      const amounts = amountsToPay(split, members, results);
      if (members.some(({ user_id }) => amounts[user_id] !== view.amounts[user_id])) {
        await round.reload();
        setActionError(t.amountsChangedByGame);
        return;
      }
      const { error } = await closeBill(billId, amounts, claimSnapshot);
      if (error) setActionError(closeErrorMessage(error));
      else setConfirming(null);
      void reload();
    } finally {
      busyRef.current = false;
      setClosing(false);
    }
  }

  async function setUnits(itemId: string, nextShares: number) {
    if (closed || busyRef.current) return;
    const item = data.items.find((i) => i.id === itemId);
    if (!item) return;
    const shares = Math.max(0, Math.min(Math.max(1, item.qty), Math.trunc(nextShares)));
    const previous = claims.find((c) => c.item_id === itemId && c.user_id === uid);
    if ((previous?.shares ?? 0) === shares) return;
    busyRef.current = true;
    setActionError(null);
    setClaimPending(true);
    try {
      const otherClaims = (list: Claim[]) => list.filter((c) => !(c.item_id === itemId && c.user_id === uid));
      setData((d) => d && {
        ...d,
        claims: shares === 0
          ? otherClaims(d.claims)
          : [...otherClaims(d.claims), { item_id: itemId, user_id: uid, bill_id: billId, shares }],
      });
      const res = shares === 0
        ? await releaseItem(itemId, uid)
        : !previous && shares === 1
          ? await claimItem(billId, itemId)
          : await setItemClaim(itemId, shares);
      if (res.error) {
        setData((d) => d && {
          ...d,
          claims: previous ? [...otherClaims(d.claims), previous] : otherClaims(d.claims),
        });
        setActionError(claimErrorMessage(res.error));
      }
      await reload();
    } finally {
      busyRef.current = false;
      setClaimPending(false);
    }
  }

  async function toggle(itemId: string) {
    const previous = claims.find((c) => c.item_id === itemId && c.user_id === uid);
    await setUnits(itemId, previous ? 0 : 1);
  }

  async function saveSplit() {
    if (!canEditSplit || busyRef.current || !draft?.users.length) return;
    busyRef.current = true;
    setClaimPending(true);
    setActionError(null);
    setSplitError(null);
    try {
      const { error } = await splitItem(draft.itemId, draft.users);
      if (error) {
        setSplitError(failureMessage(error, SALIDA_COPY[getLocale()].saveSplitError));
      } else {
        await reload();
        setDraft(null);
      }
    } finally {
      busyRef.current = false;
      setClaimPending(false);
    }
  }

  async function removeReceipt(receipt: Receipt) {
    if (closed || busyRef.current) return;
    busyRef.current = true;
    setClaimPending(true); setActionError(null);
    try {
      const { error } = await deleteReceipt(receipt.id);
      if (error) setActionError(failureMessage(error, SALIDA_COPY[getLocale()].removeReceiptError));
      else {
        setConfirming(null);
        if (detail) go(`/b/${billId}`);
      }
      await reload();
    } finally {
      busyRef.current = false;
      setClaimPending(false);
    }
  }

  async function setPayer(receipt: Receipt, userId: string) {
    if (closed || busyRef.current) return;
    busyRef.current = true;
    setClaimPending(true); setActionError(null);
    try {
      const { error } = await setReceiptPayer(receipt.id, userId);
      if (error) setActionError(failureMessage(error, SALIDA_COPY[getLocale()].savePayerError));
      await reload();
    } finally {
      busyRef.current = false;
      setClaimPending(false);
    }
  }

  async function setTip(receipt: Receipt, next: { tip_pct: number; tip_amount: number | null }) {
    if (closed || busyRef.current) return;
    busyRef.current = true;
    setClaimPending(true); setActionError(null);
    try {
      const { error } = await setReceiptTip(receipt.id, next.tip_pct, next.tip_amount);
      if (error) setActionError(failureMessage(error, SALIDA_COPY[getLocale()].saveTipError));
      await reload();
    } finally {
      busyRef.current = false;
      setClaimPending(false);
    }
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
    close, toggle, setUnits, saveSplit, removeReceipt, setPayer, setTip, editSplit, toggleShares,
  };
}

export type SalidaModel = ReturnType<typeof useSalida>;
