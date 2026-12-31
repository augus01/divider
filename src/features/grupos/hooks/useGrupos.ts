import { useEffect, useState } from "react";
import { fetchMyGroups } from "../api/grupos";
import type { GroupSummaryItem } from "../domain/balance";

export function useGrupos(uid: string | null) {
  const [groups, setGroups] = useState<GroupSummaryItem[]>([]);
  const [status, setStatus] = useState<"loading" | "loaded" | "error">("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!uid) return;
    let alive = true;
    setStatus("loading");
    void (async () => {
      const list = await fetchMyGroups(uid);
      if (!alive) return;
      if (!list) {
        setGroups([]);
        setStatus("error");
      } else {
        setGroups(list);
        setStatus("loaded");
      }
    })();
    return () => { alive = false; };
  }, [uid, attempt]);

  return {
    groups: uid ? groups : [],
    loading: uid !== null && status === "loading",
    error: uid !== null && status === "error",
    retry: () => setAttempt((n) => n + 1),
  };
}
