import { useCallback, useEffect, useRef, useState } from "react";
import { failureMessage } from "@/shared/errors";
import { getLocale } from "@/shared/locale";
import { go } from "@/shared/navigation";
import { createGroupBill, fetchGroupLedger, joinGroupBill } from "../api/grupos";
import type { GroupLedger } from "../domain/balance";
import { GRUPOS_COPY } from "../domain/copy";

const cache = new Map<string, GroupLedger>();
const inFlight = new Map<string, Promise<string | null>>();

export function prefetchGroup(groupId: string): Promise<string | null> {
  const active = inFlight.get(groupId);
  if (active) return active;
  const run = fetchGroupLedger(groupId)
    .then(({ data, error }) => {
      if (error || !data) return failureMessage(error ?? { message: "" }, GRUPOS_COPY[getLocale()].loadGroupError);
      cache.set(groupId, data);
      return null;
    })
    .finally(() => { if (inFlight.get(groupId) === run) inFlight.delete(groupId); });
  inFlight.set(groupId, run);
  return run;
}

export function useGrupo(groupId: string) {
  const [ledger, setLedger] = useState<GroupLedger | null>(() => cache.get(groupId) ?? null);
  const [loading, setLoading] = useState(() => !cache.has(groupId));
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const creatingRef = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    const known = cache.get(groupId) ?? null;
    setLedger(known);
    setLoading(!known);
    setError(null);
    const pendingPrefetch = !known && attempt === 0 ? inFlight.get(groupId) : undefined;
    if (pendingPrefetch) {
      void pendingPrefetch.then((err) => {
        if (controller.signal.aborted) return;
        const loaded = cache.get(groupId) ?? null;
        if (loaded && !err) {
          setLedger(loaded);
          setError(null);
        } else {
          setLedger(null);
          setError(err ?? GRUPOS_COPY[getLocale()].loadGroupError);
        }
        setLoading(false);
      });
      return () => controller.abort();
    }
    void (async () => {
      const { data, error: reqError } = await fetchGroupLedger(groupId, controller.signal);
      if (controller.signal.aborted) return;
      if (reqError || !data) {
        if (!known) setLedger(null);
        setError(failureMessage(reqError ?? { message: "" }, GRUPOS_COPY[getLocale()].loadGroupError));
      } else {
        cache.set(groupId, data);
        setLedger(data);
        setError(null);
      }
      setLoading(false);
    })();
    return () => controller.abort();
  }, [groupId, attempt]);

  const startOuting = useCallback(async () => {
    if (creatingRef.current) return;
    creatingRef.current = true;
    setCreating(true);
    setCreateError(null);
    try {
      const { data, error: reqError } = await createGroupBill(groupId);
      if (reqError || !data) {
        setCreateError(failureMessage(reqError ?? { message: "" }, GRUPOS_COPY[getLocale()].createOutingError));
        return;
      }
      go(`/b/${data.id}/boleta`);
    } finally {
      creatingRef.current = false;
      setCreating(false);
    }
  }, [groupId]);

  const joinOuting = useCallback(async (billId: string) => {
    const { error: reqError } = await joinGroupBill(billId);
    if (reqError) return failureMessage(reqError, GRUPOS_COPY[getLocale()].joinOutingError);
    setLedger((current) => {
      if (!current) return current;
      const next: GroupLedger = {
        ...current,
        bills: current.bills.map((bill) => (
          bill.id === billId && !bill.is_member ? { ...bill, is_member: true, people: bill.people + 1 } : bill
        )),
      };
      cache.set(groupId, next);
      return next;
    });
    return null;
  }, [groupId]);

  return {
    ledger,
    loading,
    error,
    retry: () => setAttempt((n) => n + 1),
    startOuting,
    creating,
    createError,
    joinOuting,
  };
}
