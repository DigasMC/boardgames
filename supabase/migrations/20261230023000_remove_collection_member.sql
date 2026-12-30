-- Leave a shared library, or let the owner remove another member.
-- The departing user receives a personal copy of the current games.

create or replace function public.remove_collection_member(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  caller uuid := auth.uid();
  cid uuid;
  caller_role text;
  target_role text;
  member_count int;
  new_cid uuid;
  new_owner uuid;
  next_name text;
begin
  if caller is null then
    raise exception 'not authenticated';
  end if;

  select m.collection_id, m.role
    into cid, caller_role
  from public.collection_members m
  where m.user_id = caller;

  if cid is null then
    raise exception 'no collection';
  end if;

  select m.role
    into target_role
  from public.collection_members m
  where m.collection_id = cid
    and m.user_id = p_user_id;

  if target_role is null then
    raise exception 'not a member';
  end if;

  if p_user_id <> caller and caller_role <> 'owner' then
    raise exception 'only the owner can remove others';
  end if;

  select count(*)::int
    into member_count
  from public.collection_members
  where collection_id = cid;

  if member_count < 2 then
    raise exception 'collection is not shared';
  end if;

  if target_role = 'owner' then
    select m.user_id
      into new_owner
    from public.collection_members m
    where m.collection_id = cid
      and m.user_id <> p_user_id
    order by m.joined_at asc
    limit 1;

    update public.collection_members
    set role = 'owner'
    where collection_id = cid
      and user_id = new_owner;

    update public.collections
    set user_id = new_owner,
        updated_at = now()
    where id = cid;
  end if;

  next_name := 'My Collection';
  if exists (
    select 1
    from public.collections c
    where c.user_id = p_user_id
      and c.name = next_name
  ) then
    next_name := 'My Collection copy';
  end if;

  insert into public.collections (user_id, name)
  values (p_user_id, next_name)
  returning id into new_cid;

  insert into public.collection_items (
    collection_id, game_id, notes, is_wishlist, added_at
  )
  select new_cid, ci.game_id, ci.notes, ci.is_wishlist, ci.added_at
  from public.collection_items ci
  where ci.collection_id = cid
  on conflict (collection_id, game_id) do nothing;

  delete from public.collection_members
  where collection_id = cid
    and user_id = p_user_id;

  insert into public.collection_members (collection_id, user_id, role)
  values (new_cid, p_user_id, 'owner');

  update public.collection_share_invites
  set status = 'cancelled',
      updated_at = now()
  where status = 'pending'
    and collection_id = cid
    and (inviter_id = p_user_id or invitee_id = p_user_id);

  return jsonb_build_object(
    'collectionId', new_cid,
    'leftCollectionId', cid
  );
end;
$$;

revoke all on function public.remove_collection_member(uuid) from public;
revoke all on function public.remove_collection_member(uuid) from anon;
grant execute on function public.remove_collection_member(uuid) to authenticated;
