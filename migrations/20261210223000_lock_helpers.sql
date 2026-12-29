revoke execute on function private.is_member(uuid) from anon, public;
revoke execute on function private.is_host(uuid) from anon, public;
grant execute on function private.is_member(uuid) to authenticated;
grant execute on function private.is_host(uuid) to authenticated;
