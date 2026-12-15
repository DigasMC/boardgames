-- Harden new shared-collection helpers: authenticated only
revoke all on function public.accept_collection_share(uuid) from public;
revoke all on function public.accept_collection_share(uuid) from anon;
grant execute on function public.accept_collection_share(uuid) to authenticated;

revoke all on function public.is_collection_member(uuid) from public;
revoke all on function public.is_collection_member(uuid) from anon;
grant execute on function public.is_collection_member(uuid) to authenticated;

revoke all on function public.is_collection_owner(uuid) from public;
revoke all on function public.is_collection_owner(uuid) from anon;
grant execute on function public.is_collection_owner(uuid) to authenticated;

revoke all on function public.user_active_collection_id(uuid) from public;
revoke all on function public.user_active_collection_id(uuid) from anon;
grant execute on function public.user_active_collection_id(uuid) to authenticated;
