-- Las salidas creadas desde un grupo dentro de /demo también quedan marcadas como demo.
drop function public.create_group_bill(uuid);

create function public.create_group_bill(p_group_id uuid, p_is_demo boolean default false)
returns public.bills language plpgsql security definer set search_path = '' as $$
declare
  v_bill public.bills;
  v_demo boolean;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if not private.is_group_member(p_group_id) then raise exception 'not group member'; end if;
  perform private.purge_expired();
  perform 1 from public.groups where id = p_group_id for no key update;
  if not found then raise exception 'group not found'; end if;

  select exists (
    select 1 from public.group_members gm where gm.group_id = p_group_id and gm.is_simulated
  ) into v_demo;

  insert into public.bills (host_id, is_demo, group_id)
    values (auth.uid(), v_demo or coalesce(p_is_demo, false), p_group_id)
    returning * into v_bill;

  insert into public.bill_members (bill_id, user_id, name, is_host, is_simulated)
    select v_bill.id, gm.user_id, gm.name, true, false
    from public.group_members gm
    where gm.group_id = p_group_id and gm.user_id = auth.uid();

  return v_bill;
end $$;
revoke execute on function public.create_group_bill(uuid, boolean) from public, anon;
grant execute on function public.create_group_bill(uuid, boolean) to authenticated;
