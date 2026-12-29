create table public.lobby_presence (
  bill_id uuid not null,
  user_id text not null,
  ready_for text check (char_length(ready_for) <= 64),
  draft jsonb not null check (jsonb_typeof(draft) = 'object' and pg_column_size(draft) <= 512),
  expires_at timestamptz not null,
  primary key (bill_id, user_id),
  foreign key (bill_id, user_id) references public.bill_members (bill_id, user_id) on delete cascade
);

alter table public.lobby_presence enable row level security;
grant select on public.lobby_presence to authenticated;
create policy lobby_presence_select on public.lobby_presence for select to authenticated
  using (expires_at > now() and private.is_member(bill_id));

create function public.heartbeat_lobby(p_bill_id uuid, p_ready_for text, p_draft jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_member(p_bill_id) then
    raise insufficient_privilege using message = 'not a member';
  end if;
  insert into public.lobby_presence (bill_id, user_id, ready_for, draft, expires_at)
    values (p_bill_id, auth.uid(), p_ready_for, p_draft, now() + interval '15 seconds')
  on conflict (bill_id, user_id)
    do update set ready_for = excluded.ready_for, draft = excluded.draft, expires_at = excluded.expires_at;
end $$;

revoke execute on function public.heartbeat_lobby(uuid, text, jsonb) from public, anon;
grant execute on function public.heartbeat_lobby(uuid, text, jsonb) to authenticated;
