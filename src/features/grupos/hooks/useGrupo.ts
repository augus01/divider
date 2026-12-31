import { useCallback, useEffect, useState } from "react";
import { failureMessage } from "@/shared/errors";
import { getLocale } from "@/shared/locale";
import { go } from "@/shared/navigation";
import { createGroupBill, fetchGroupLedger } from "../api/grupos";
import type { GroupLedger } from "../domain/balance";
import { GRUPOS_COPY } from "../domain/copy";

export function useGrupo(groupId: string) {
  const [ledger, setLedger] = useState<GroupLedger | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    void (async () => {
      const { data, error: reqError } = await fetchGroupLedger(groupId, controller.signal);
      if (controller.signal.aborted) return;
      if (reqError || !data) {
        setLedger(null);
        setError(failureMessage(reqError ?? { message: "" }, GRUPOS_COPY[getLocale()].loadGroupError));
      } else {
        setLedger(data);
        setError(null);
      }
      setLoading(false);
    })();
    return () => controller.abort();
  }, [groupId, attempt]);

  const startOuting = useCallback(async () => {
    if (creating) return;
    setCreating(true);
    setCreateError(null);
    const { data, error: reqError } = await createGroupBill(groupId);
    setCreating(false);
    if (reqError || !data) {
      setCreateError(failureMessage(reqError ?? { message: "" }, GRUPOS_COPY[getLocale()].createOutingError));
      return;
    }
    go(`/b/${data.id}/boleta`);
  }, [groupId, creating]);

  return {
    ledger,
    loading,
    error,
    retry: () => setAttempt((n) => n + 1),
    startOuting,
    creating,
    createError,
  };
}
