import { useEffect, useState } from "react";
import { getLocale } from "@/shared/locale";
import { fetchMyGroups } from "../api/grupos";
import type { GroupSummaryItem } from "../domain/balance";
import { GRUPOS_COPY } from "../domain/copy";

export function useGrupos(uid: string | null) {
  const [groups, setGroups] = useState<GroupSummaryItem[]>([]);
  const [status, setStatus] = useState<"loading" | "loaded" | "error">("loading");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!uid) return;
    let alive = true;
    setStatus("loading");
    setErrorMessage(null);
    void (async () => {
      const { data, error } = await fetchMyGroups(uid);
      if (!alive) return;
      if (error || !data) {
        setGroups([]);
        setErrorMessage(error ?? GRUPOS_COPY[getLocale()].loadListError);
        setStatus("error");
      } else {
        setGroups(data);
        setStatus("loaded");
      }
    })();
    return () => { alive = false; };
  }, [uid, attempt]);

  return {
    groups: uid ? groups : [],
    loading: uid !== null && status === "loading",
    error: uid !== null && status === "error" ? (errorMessage ?? GRUPOS_COPY[getLocale()].loadListError) : null,
    retry: () => setAttempt((n) => n + 1),
  };
}
