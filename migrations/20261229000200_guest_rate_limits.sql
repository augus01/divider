create table private.guest_rate_limits (
  action text not null check (action in ('create', 'join')),
  subject text not null,
  minute timestamptz not null,
  attempts integer not null,
  primary key (action, subject, minute)
);

create index guest_rate_limits_minute_idx on private.guest_rate_limits (minute);
alter table private.guest_rate_limits enable row level security;

create function public.take_guest_rate_limit(p_action text, p_subject text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  current_minute timestamptz := date_trunc('minute', now());
  attempt_limit integer;
  accepted boolean;
begin
  attempt_limit := case p_action when 'create' then 10 when 'join' then 15 end;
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
