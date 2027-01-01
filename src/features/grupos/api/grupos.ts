import type { Bill } from "@/features/cuenta";
import { readRows, rpc } from "@/infrastructure/http";
import { isDemoLocation } from "@/shared/demo";
import { failureMessage } from "@/shared/errors";
import { getLocale } from "@/shared/locale";
import type { Group, GroupLedger, GroupSummaryItem } from "../domain/balance";
import { GRUPOS_COPY } from "../domain/copy";

type MemberGroupRow = {
  group: (Group & { members: { user_id: string }[] }) | null;
};

/** Grupos a los que pertenece la persona, o el error traducido si falló la consulta. */
export async function fetchMyGroups(uid: string): Promise<{ data: GroupSummaryItem[]; error: null } | { data: null; error: string }> {
  const { data, error } = await readRows<MemberGroupRow>("group_members", {
    select: "group:groups(id,code,name,created_by,created_at,last_activity_at,members:group_members(user_id))",
    user_id: `eq.${uid}`,
    order: "joined_at.desc",
  });
  if (error) return { data: null, error: failureMessage(error, GRUPOS_COPY[getLocale()].loadListError) };
  return {
    data: data
      .flatMap((row) => (row.group ? [{ ...row.group, people: row.group.members.length || 1 }] : []))
      .sort((a, b) => Date.parse(b.last_activity_at) - Date.parse(a.last_activity_at)),
    error: null,
  };
}

export function createGroup(name: string, memberName: string) {
  return rpc<Group>("create_group", { p_name: name, p_member_name: memberName });
}

export function joinGroup(code: string, memberName: string) {
  return rpc<Group>("join_group", { p_code: code, p_member_name: memberName });
}

export function createGroupBill(groupId: string) {
  return isDemoLocation()
    ? rpc<Bill>("create_group_bill", { p_group_id: groupId, p_is_demo: true })
    : rpc<Bill>("create_group_bill", { p_group_id: groupId });
}

export function joinGroupBill(billId: string) {
  return rpc("join_group_bill", { p_bill_id: billId });
}

export function fetchGroupLedger(groupId: string, signal?: AbortSignal) {
  return rpc<GroupLedger>("get_group_ledger", { p_group_id: groupId }, signal);
}
