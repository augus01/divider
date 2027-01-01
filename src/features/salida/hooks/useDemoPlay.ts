import { useEffect, useRef } from "react";
import type { TableData } from "@/features/cuenta";
import type { Payment } from "@/features/pagos";
import { demoClaimItem, demoJoinMember, demoMarkPaid } from "../api/salida";
import { nextDemoAction, type DemoMemberKey } from "../domain/demoPlan";

const JOIN_DELAY_MS = 650;
const CLAIM_DELAY_MS = 850;
const PAY_DELAY_MS = 800;

type DemoPlayOptions = {
  data: TableData | null;
  uid: string;
  payments?: readonly Payment[];
  allowClaims?: boolean;
  reloadTable: () => Promise<void>;
  reloadPagos?: () => Promise<unknown>;
};

/** Avanza en vivo una salida demo: suma a Cata, Benja y Sofi, reclama ítems y marca «Ya pagué» al cerrar. */
export function useDemoPlay({
  data,
  uid,
  payments = [],
  allowClaims = true,
  reloadTable,
  reloadPagos,
}: DemoPlayOptions) {
  const inFlight = useRef(false);
  const callbacks = useRef({ reloadTable, reloadPagos });
  callbacks.current = { reloadTable, reloadPagos };

  const billId = data?.bill.id ?? null;
  const isHostDemo = Boolean(data?.bill.is_demo && data.bill.host_id === uid);
  const action = isHostDemo && data ? nextDemoAction(data, payments, { allowClaims }) : null;
  const kind = action?.kind ?? null;
  const memberKey: DemoMemberKey | null = action && action.kind !== "pay" ? action.memberKey : null;
  const itemId = action?.kind === "claim" ? action.itemId : null;

  useEffect(() => {
    if (!billId || !kind) return;
    let cancelled = false;
    const delay = kind === "join" ? JOIN_DELAY_MS : kind === "claim" ? CLAIM_DELAY_MS : PAY_DELAY_MS;

    const timer = window.setTimeout(() => {
      if (cancelled || inFlight.current) return;
      inFlight.current = true;
      void (async () => {
        try {
          if (kind === "join" && memberKey) {
            const { error } = await demoJoinMember(billId, memberKey);
            if (!error && !cancelled) await callbacks.current.reloadTable();
          } else if (kind === "claim" && memberKey && itemId) {
            const { error } = await demoClaimItem(billId, memberKey, itemId);
            if (!error && !cancelled) await callbacks.current.reloadTable();
          } else if (kind === "pay") {
            const { error } = await demoMarkPaid(billId);
            if (!error && !cancelled && callbacks.current.reloadPagos) await callbacks.current.reloadPagos();
          }
        } finally {
          inFlight.current = false;
        }
      })();
    }, delay);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [billId, kind, memberKey, itemId]);
}
