-- Grupos recurrentes con retención de 90 días sin actividad, rate limits nuevos y juegos simulados exclusivos de demo.

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 6)),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  created_by text not null default auth.uid() references auth."user"(id) on delete cascade,
  created_at timestamptz not null default now(),
  last_activity_at timestamptz not null default now()
);

create table public.group_members (
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id text not null default auth.uid() references auth."user"(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index group_members_user_idx on public.group_members(user_id, joined_at desc);

alter table public.bills
  add column group_id uuid references public.groups(id) on delete set null;
create index bills_group_idx on public.bills(group_id, created_at desc) where group_id is not null;

create function private.is_group_member(g uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.group_members m where m.group_id = g and m.user_id = (select auth.uid()))
$$;
revoke execute on function private.is_group_member(uuid) from public, anon;
grant execute on function private.is_group_member(uuid) to authenticated;

alter table public.groups enable row level security;
alter table public.group_members enable row level security;
revoke insert, update, delete, truncate on public.groups, public.group_members from anon, authenticated;
grant select on public.groups, public.group_members to authenticated;

create policy groups_select on public.groups
  for select to authenticated using (private.is_group_member(id));
create policy group_members_select on public.group_members
  for select to authenticated using (private.is_group_member(group_id));

create function private.touch_group_activity()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.group_id is not null then
    update public.groups set last_activity_at = now() where id = new.group_id;
  end if;
  return new;
end $$;
revoke execute on function private.touch_group_activity() from public, anon, authenticated;

create trigger bills_touch_group_activity
  after insert or update of status on public.bills
  for each row execute function private.touch_group_activity();

-- Retención: suma 90 días sin actividad para grupos.
create or replace function private.retention(kind text)
returns interval language plpgsql immutable set search_path = '' as $$
begin
  case kind
    when 'payout' then return interval '7 days';
    when 'receipt_photo' then return interval '7 days';
    when 'bill' then return interval '30 days';
    when 'demo_bill' then return interval '24 hours';
    when 'group' then return interval '90 days';
    else raise invalid_parameter_value;
  end case;
end $$;

create or replace function private.purge_expired()
returns text[] language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from private.purge_state where id for update;
  perform 1 from public.bills
    where (status = 'closed' and (closed_at + private.retention('receipt_photo') <= now()
        or closed_at + private.retention('bill') <= now()))
      or (is_demo and created_at + private.retention('demo_bill') <= now())
    order by id for update;

  with expired_photos as (
    delete from private.bill_receipt_photos p using public.bills b
    where p.bill_id = b.id
      and ((b.status = 'closed'
          and (b.closed_at + private.retention('receipt_photo') <= now()
            or b.closed_at + private.retention('bill') <= now()))
        or (b.is_demo and b.created_at + private.retention('demo_bill') <= now()))
    returning p.key
  )
  insert into private.pending_photo_deletions (key)
    select key from expired_photos
    on conflict do nothing;

  if to_regclass('public.payout_details') is not null then
    execute 'delete from public.payout_details p using public.bills b
      where p.bill_id = b.id and b.status = ''closed''
        and b.closed_at + private.retention(''payout'') <= now()';
  end if;

  delete from public.bills
    where (status = 'closed' and closed_at + private.retention('bill') <= now())
       or (is_demo and created_at + private.retention('demo_bill') <= now());

  delete from public.groups
    where last_activity_at + private.retention('group') <= now();

  update private.purge_state set last_purged_at = now() where id;
  return array(select key from private.pending_photo_deletions);
end $$;
revoke execute on function private.purge_expired() from public, anon, authenticated;

-- Rate limits: agrega acciones 'group' y 'summary' conservando 'game'.
alter table private.guest_rate_limits drop constraint if exists guest_rate_limits_action_check;
alter table private.guest_rate_limits
  add constraint guest_rate_limits_action_check
    check (action in ('create', 'join', 'demo', 'claim', 'game', 'group', 'summary'));

create or replace function public.take_guest_rate_limit(p_action text, p_subject text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  current_minute timestamptz := date_trunc('minute', now());
  attempt_limit integer;
  accepted boolean;
begin
  attempt_limit := case p_action
    when 'create' then 25
    when 'join' then 25
    when 'demo' then 60
    when 'claim' then 120
    when 'game' then 60
    when 'group' then 30
    when 'summary' then 20
  end;
  if attempt_limit is null or p_subject is null or char_length(p_subject) <> 64 then
    raise invalid_parameter_value;
  end if;
  delete from private.guest_rate_limits where minute < current_minute - interval '10 minutes';
  insert into private.guest_rate_limits (action, subject, minute, attempts)
    values (p_action, p_subject, current_minute, 1)
  on conflict (action, subject, minute)
    do update set attempts = private.guest_rate_limits.attempts + 1
    where private.guest_rate_limits.attempts < attempt_limit
  returning true into accepted;
  return coalesce(accepted, false);
end $$;
revoke execute on function public.take_guest_rate_limit(text, text) from public, anon, authenticated;
grant execute on function public.take_guest_rate_limit(text, text) to service_role;

-- RPCs de grupos.
create function public.create_group(p_name text, p_member_name text)
returns public.groups language plpgsql security definer set search_path = '' as $$
declare
  v_group public.groups;
  v_name text := btrim(coalesce(p_name, ''));
  v_member text := btrim(coalesce(p_member_name, ''));
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if char_length(v_name) < 1 or char_length(v_name) > 60 then raise exception 'invalid group name'; end if;
  if char_length(v_member) < 1 or char_length(v_member) > 40 then raise exception 'invalid member name'; end if;
  perform private.purge_expired();

  insert into public.groups (name, created_by)
    values (v_name, auth.uid())
    returning * into v_group;
  insert into public.group_members (group_id, user_id, name)
    values (v_group.id, auth.uid(), v_member);
  return v_group;
end $$;
revoke execute on function public.create_group(text, text) from public, anon;
grant execute on function public.create_group(text, text) to authenticated;

create function public.join_group(p_code text, p_member_name text)
returns public.groups language plpgsql security definer set search_path = '' as $$
declare
  v_group public.groups;
  v_code text := upper(btrim(coalesce(p_code, '')));
  v_member text := btrim(coalesce(p_member_name, ''));
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if char_length(v_member) < 1 or char_length(v_member) > 40 then raise exception 'invalid member name'; end if;
  perform private.purge_expired();

  select * into v_group from public.groups where code = v_code for no key update;
  if not found then raise exception 'group not found'; end if;

  insert into public.group_members (group_id, user_id, name)
    values (v_group.id, auth.uid(), v_member)
  on conflict (group_id, user_id) do update set name = excluded.name;

  update public.groups set last_activity_at = now() where id = v_group.id returning * into v_group;
  return v_group;
end $$;
revoke execute on function public.join_group(text, text) from public, anon;
grant execute on function public.join_group(text, text) to authenticated;

create function public.create_group_bill(p_group_id uuid)
returns public.bills language plpgsql security definer set search_path = '' as $$
declare
  v_bill public.bills;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if not private.is_group_member(p_group_id) then raise exception 'not group member'; end if;
  perform private.purge_expired();
  perform 1 from public.groups where id = p_group_id for no key update;
  if not found then raise exception 'group not found'; end if;

  insert into public.bills (host_id, is_demo, group_id)
    values (auth.uid(), false, p_group_id)
    returning * into v_bill;

  insert into public.bill_members (bill_id, user_id, name, is_host, is_simulated)
    select v_bill.id, gm.user_id, gm.name, (gm.user_id = auth.uid()), false
    from public.group_members gm
    where gm.group_id = p_group_id;

  return v_bill;
end $$;
revoke execute on function public.create_group_bill(uuid) from public, anon;
grant execute on function public.create_group_bill(uuid) to authenticated;

create function public.get_group_ledger(p_group_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_group jsonb;
  v_members jsonb;
  v_bills jsonb;
  v_closed jsonb;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if not private.is_group_member(p_group_id) then raise exception 'not group member'; end if;

  select to_jsonb(g) into v_group from public.groups g where g.id = p_group_id;
  if v_group is null then raise exception 'group not found'; end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'user_id', gm.user_id, 'name', gm.name, 'joined_at', gm.joined_at
  ) order by gm.joined_at, gm.user_id), '[]'::jsonb)
    into v_members
    from public.group_members gm
    where gm.group_id = p_group_id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', b.id,
    'code', b.code,
    'host_id', b.host_id,
    'status', b.status,
    'merchant', b.merchant,
    'currency', b.currency,
    'total', b.total,
    'created_at', b.created_at,
    'closed_at', b.closed_at,
    'people', (select count(*) from public.bill_members bm where bm.bill_id = b.id)
  ) order by b.created_at desc), '[]'::jsonb)
    into v_bills
    from public.bills b
    where b.group_id = p_group_id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', b.id,
    'host_id', b.host_id,
    'currency', b.currency,
    'closed_at', b.closed_at,
    'members', coalesce((
      select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'name', m.name, 'amount_due', m.amount_due) order by m.joined_at, m.user_id)
      from public.bill_members m where m.bill_id = b.id
    ), '[]'::jsonb),
    'receipts', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'status', r.status, 'total', r.total, 'tip_pct', r.tip_pct,
        'tip_amount', r.tip_amount, 'paid_by', r.paid_by
      ) order by r.created_at, r.id)
      from public.receipts r where r.bill_id = b.id and r.status = 'open'
    ), '[]'::jsonb),
    'payments', coalesce((
      select jsonb_agg(jsonb_build_object('from_user', tp.from_user, 'to_user', tp.to_user))
      from public.transfer_payments tp where tp.bill_id = b.id
    ), '[]'::jsonb)
  ) order by b.closed_at desc), '[]'::jsonb)
    into v_closed
    from public.bills b
    where b.group_id = p_group_id and b.status = 'closed';

  return jsonb_build_object(
    'group', v_group,
    'members', v_members,
    'bills', v_bills,
    'closed', v_closed
  );
end $$;
revoke execute on function public.get_group_ledger(uuid) from public, anon;
grant execute on function public.get_group_ledger(uuid) to authenticated;

-- Juegos simulados exclusivos de salidas demo: ajustar FK de game_scores y guarda de target_user_id.
delete from public.game_scores s
  where not exists (
    select 1 from public.bill_members m where m.bill_id = s.bill_id and m.user_id = s.user_id
  );
alter table public.game_scores drop constraint if exists game_scores_user_id_fkey;
alter table public.game_scores
  add constraint game_scores_member_fk
    foreign key (bill_id, user_id) references public.bill_members (bill_id, user_id) on delete cascade;

alter table public.game_rounds drop constraint if exists game_rounds_target_user_id_fkey;

create function private.guard_game_round_target()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.target_user_id is not null then
    if new.target_user_id like 'demo:%' then
      if not exists (select 1 from public.bills where id = new.bill_id and is_demo = true) then
        raise exception 'not demo bill';
      end if;
    end if;
    if not exists (
      select 1 from public.bill_members where bill_id = new.bill_id and user_id = new.target_user_id
    ) then
      raise exception 'invalid target player';
    end if;
  end if;
  return new;
end $$;
revoke execute on function private.guard_game_round_target() from public, anon, authenticated;

create trigger game_rounds_guard_target
  before insert or update of target_user_id on public.game_rounds
  for each row execute function private.guard_game_round_target();

create function public.demo_lobby_ready(
  p_bill_id uuid,
  p_member_key text,
  p_ready_for text,
  p_draft jsonb default '{}'::jsonb
)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  b public.bills;
  v_user_id text;
  v_name text;
  v_draft jsonb := coalesce(p_draft, '{}'::jsonb);
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into b from public.bills where id = p_bill_id and host_id = auth.uid() for share;
  if not found then raise exception 'not host'; end if;
  if not b.is_demo then raise exception 'not demo bill'; end if;
  if b.status <> 'open' then raise exception 'bill not open'; end if;

  case p_member_key
    when 'cata' then v_user_id := 'demo:cata'; v_name := 'Cata';
    when 'benja' then v_user_id := 'demo:benja'; v_name := 'Benja';
    when 'sofi' then v_user_id := 'demo:sofi'; v_name := 'Sofi';
    else raise exception 'invalid demo member';
  end case;

  if p_ready_for is not null and char_length(p_ready_for) > 64 then raise exception 'invalid ready key'; end if;
  if jsonb_typeof(v_draft) <> 'object' or pg_column_size(v_draft) > 512 then raise exception 'invalid draft'; end if;

  insert into public.bill_members (bill_id, user_id, name, is_host, is_simulated)
    values (p_bill_id, v_user_id, v_name, false, true)
  on conflict (bill_id, user_id) do nothing;

  insert into public.lobby_presence (bill_id, user_id, ready_for, draft, expires_at)
    values (p_bill_id, v_user_id, p_ready_for, v_draft, now() + interval '45 seconds')
  on conflict (bill_id, user_id)
    do update set ready_for = excluded.ready_for, draft = excluded.draft, expires_at = excluded.expires_at;

  return true;
end $$;
revoke execute on function public.demo_lobby_ready(uuid, text, text, jsonb) from public, anon;
grant execute on function public.demo_lobby_ready(uuid, text, text, jsonb) to authenticated;

create function public.demo_submit_score(p_round_id uuid, p_member_key text, p_score_ms integer)
returns public.game_scores language plpgsql security definer set search_path = '' as $$
declare
  r public.game_rounds;
  b public.bills;
  s public.game_scores;
  v_user_id text;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into r from public.game_rounds where id = p_round_id;
  if not found then raise exception 'round not found'; end if;
  if r.game in ('ruleta', 'moneda') then raise exception 'invalid game'; end if;

  select * into b from public.bills where id = r.bill_id and host_id = auth.uid() for share;
  if not found then raise exception 'not host'; end if;
  if not b.is_demo then raise exception 'not demo bill'; end if;
  if b.status <> 'open' then raise exception 'bill not open'; end if;

  v_user_id := case p_member_key
    when 'cata' then 'demo:cata'
    when 'benja' then 'demo:benja'
    when 'sofi' then 'demo:sofi'
    else null
  end;
  if v_user_id is null then raise exception 'invalid demo member'; end if;

  if not exists (
    select 1 from public.bill_members
    where bill_id = r.bill_id and user_id = v_user_id and is_simulated = true
  ) then raise exception 'not member'; end if;

  if r.player_ids is not null and not (v_user_id = any(r.player_ids)) then
    raise exception 'not in round';
  end if;

  select * into s from public.game_scores where round_id = r.id and user_id = v_user_id;
  if found then return s; end if;

  if p_score_ms is null then raise exception 'invalid score'; end if;
  if r.game = 'reflejos' and (p_score_ms < 100 or p_score_ms > 3000) then raise exception 'invalid score'; end if;
  if r.game = 'pulso' and (p_score_ms < 0 or p_score_ms > 5000) then raise exception 'invalid score'; end if;
  if r.game = 'latido' and (p_score_ms < 0 or p_score_ms > 1000) then raise exception 'invalid score'; end if;
  if r.game in ('punteria', 'orden', 'colores', 'memoria', 'distinto') and (p_score_ms < 100 or p_score_ms > 5000) then
    raise exception 'invalid score';
  end if;

  insert into public.game_scores (round_id, bill_id, user_id, score_ms)
    values (r.id, r.bill_id, v_user_id, p_score_ms)
  on conflict (round_id, user_id) do nothing;

  select * into s from public.game_scores where round_id = r.id and user_id = v_user_id;
  return s;
end $$;
revoke execute on function public.demo_submit_score(uuid, text, integer) from public, anon;
grant execute on function public.demo_submit_score(uuid, text, integer) to authenticated;

create function public.demo_flip_coin(p_round_id uuid, p_choice text)
returns public.game_rounds language plpgsql security definer set search_path = '' as $$
declare
  r public.game_rounds;
  b public.bills;
  v_result text;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if p_choice is null or p_choice not in ('cara', 'sello') then raise exception 'invalid choice'; end if;

  select * into r from public.game_rounds where id = p_round_id for update;
  if not found then raise exception 'round not found'; end if;
  if r.game <> 'moneda' then raise exception 'invalid game'; end if;

  select * into b from public.bills where id = r.bill_id and host_id = auth.uid() for share;
  if not found then raise exception 'not host'; end if;
  if not b.is_demo then raise exception 'not demo bill'; end if;
  if b.status <> 'open' then raise exception 'bill not open'; end if;

  if not exists (
    select 1 from public.bill_members
    where bill_id = r.bill_id and user_id = r.target_user_id and is_simulated = true
  ) then raise exception 'not simulated target'; end if;

  if r.coin_result is not null then return r; end if;

  v_result := case when pg_catalog.random() < 0.5 then 'cara' else 'sello' end;
  update public.game_rounds
    set coin_choice = p_choice, coin_result = v_result
    where id = r.id
    returning * into r;
  return r;
end $$;
revoke execute on function public.demo_flip_coin(uuid, text) from public, anon;
grant execute on function public.demo_flip_coin(uuid, text) to authenticated;
