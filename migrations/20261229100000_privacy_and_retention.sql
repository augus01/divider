create function private.retention(kind text)
returns interval language plpgsql immutable set search_path = '' as $$
begin
  case kind
    when 'payout' then return interval '7 days';
    when 'receipt_photo' then return interval '7 days';
    when 'bill' then return interval '30 days';
    else raise invalid_parameter_value;
  end case;
end $$;

create table private.purge_state (
  id boolean primary key default true check (id),
  last_purged_at timestamptz not null default to_timestamp(0)
);
alter table private.purge_state enable row level security;
insert into private.purge_state default values;

create table private.pending_photo_deletions (
  key text primary key,
  created_at timestamptz not null default now()
);
alter table private.pending_photo_deletions enable row level security;

create function private.is_bill_photo(p_bill_id uuid, p_key text)
returns boolean language sql immutable set search_path = '' as $$
  select p_key ~ ('^receipts/' || p_bill_id::text ||
    '/(first|[0-9a-f-]{36})/[0-9a-f-]{36}$')
$$;

create table private.bill_receipt_photos (
  bill_id uuid not null references public.bills(id) on delete cascade,
  key text not null,
  primary key (bill_id, key)
);
alter table private.bill_receipt_photos enable row level security;
insert into private.bill_receipt_photos (bill_id, key)
  select id, receipt_path from public.bills where private.is_bill_photo(id, receipt_path);

create function public.record_receipt_photo(p_bill_id uuid, p_key text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.bills
    where id = p_bill_id and host_id = auth.uid() and status <> 'closed' for no key update;
  if not found or private.is_bill_photo(p_bill_id, p_key) is not true then
    raise exception 'cannot record photo';
  end if;
  insert into private.bill_receipt_photos (bill_id, key) values (p_bill_id, p_key) on conflict do nothing;
  if split_part(p_key, '/', 3) = 'first' then
    update public.bills set receipt_path = p_key where id = p_bill_id;
  end if;
end $$;
revoke execute on function public.record_receipt_photo(uuid, text) from anon, public;
grant execute on function public.record_receipt_photo(uuid, text) to authenticated;
revoke update (receipt_path) on public.bills from authenticated;

create function private.purge_expired()
returns text[] language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from private.purge_state where id for update;
  perform 1 from public.bills
    where status = 'closed' and (closed_at + private.retention('receipt_photo') <= now()
      or closed_at + private.retention('bill') <= now())
    order by id for update;

  with expired_photos as (
    delete from private.bill_receipt_photos p using public.bills b
    where p.bill_id = b.id and b.status = 'closed'
      and (b.closed_at + private.retention('receipt_photo') <= now()
        or b.closed_at + private.retention('bill') <= now())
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
    where status = 'closed' and closed_at + private.retention('bill') <= now();

  update private.purge_state set last_purged_at = now() where id;
  return array(select key from private.pending_photo_deletions);
end $$;
revoke execute on function private.purge_expired() from public, anon, authenticated;

create or replace function public.guard_bill_status()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.status = 'closed' then
    if old.receipt_path is not null and new.receipt_path is null
      and old.closed_at + private.retention('receipt_photo') <= now()
      and (to_jsonb(new) - 'receipt_path') = (to_jsonb(old) - 'receipt_path')
      and current_user = (
        select pg_get_userbyid(proowner) from pg_proc where oid = 'public.ack_deleted_photos(text[])'::regprocedure
      ) then
      return new;
    end if;
    raise exception 'bill closed';
  end if;
  if new.status = 'closed' and coalesce(current_setting('app.closing', true), '') <> '1' then
    raise exception 'use close_bill';
  end if;
  return new;
end $$;

create function public.run_purge_expired(p_force boolean default false)
returns text[] language plpgsql security definer set search_path = '' as $$
declare
  last_run timestamptz;
begin
  select last_purged_at into last_run from private.purge_state where id for update;
  if p_force is not true and last_run > now() - interval '1 hour' then
    return array(select key from private.pending_photo_deletions);
  end if;
  return private.purge_expired();
end $$;
revoke execute on function public.run_purge_expired(boolean) from public, anon, authenticated;
grant execute on function public.run_purge_expired(boolean) to service_role;

create function public.ack_deleted_photos(p_keys text[])
returns void language sql security definer set search_path = '' as $$
  update public.bills b set receipt_path = null
    where b.status = 'closed' and b.closed_at + private.retention('receipt_photo') <= now()
      and b.receipt_path = any(p_keys)
      and exists (select from private.pending_photo_deletions p where p.key = b.receipt_path);
  delete from private.pending_photo_deletions where key = any(p_keys);
$$;
revoke execute on function public.ack_deleted_photos(text[]) from public, anon, authenticated;
grant execute on function public.ack_deleted_photos(text[]) to service_role;

create or replace function public.create_bill(host_name text)
returns public.bills language plpgsql security definer set search_path = '' as $$
declare b public.bills;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  perform private.purge_expired();
  insert into public.bills (host_id) values (auth.uid()) returning * into b;
  insert into public.bill_members (bill_id, user_id, name, is_host) values (b.id, auth.uid(), host_name, true);
  return b;
end $$;

create or replace function public.join_bill(bill_code text, member_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare bid uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  perform private.purge_expired();
  select id into bid from public.bills where code = upper(bill_code) and status in ('review', 'open');
  if bid is null then raise exception 'bill not found'; end if;
  insert into public.bill_members (bill_id, user_id, name) values (bid, auth.uid(), member_name)
  on conflict (bill_id, user_id) do update set name = excluded.name;
  return bid;
end $$;

create function public.delete_bill(p_bill_id uuid)
returns text[] language plpgsql security definer set search_path = '' as $$
declare
  photo_keys text[];
begin
  perform 1 from public.bills
    where id = p_bill_id and host_id = auth.uid() for update;
  if not found then raise exception 'not host'; end if;

  select array(select key from private.bill_receipt_photos where bill_id = p_bill_id) into photo_keys;
  insert into private.pending_photo_deletions (key) select unnest(photo_keys) on conflict do nothing;
  delete from public.bills where id = p_bill_id;
  return photo_keys;
end $$;
revoke execute on function public.delete_bill(uuid) from anon, public;
grant execute on function public.delete_bill(uuid) to authenticated;

create function public.anonymize_my_data(p_bill_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  caller text := auth.uid();
  n bigint;
begin
  if caller is null or not private.is_member(p_bill_id) then raise exception 'not member'; end if;
  perform 1 from public.bills where id = p_bill_id and status = 'closed' for share;
  if not found then raise exception 'bill not closed'; end if;

  select ordinal into n from (
    select user_id, row_number() over (order by joined_at, user_id) as ordinal
    from public.bill_members where bill_id = p_bill_id
  ) members where user_id = caller;
  update public.bill_members set name = 'Invitado ' || n where bill_id = p_bill_id and user_id = caller;

  if to_regclass('public.payout_details') is not null then
    execute 'delete from public.payout_details where bill_id = $1 and user_id = $2' using p_bill_id, caller;
  end if;
end $$;
revoke execute on function public.anonymize_my_data(uuid) from anon, public;
grant execute on function public.anonymize_my_data(uuid) to authenticated;
