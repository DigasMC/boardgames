-- Shared collections: membership, share invites, merge-on-accept

-- ---------------------------------------------------------------------------
-- Membership (one active collection per user)
-- ---------------------------------------------------------------------------
create table if not exists public.collection_members (
  collection_id uuid not null references public.collections (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'member'
    check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (collection_id, user_id),
  unique (user_id)
);

create index if not exists collection_members_collection_idx
  on public.collection_members (collection_id);

alter table public.collection_members enable row level security;

-- Backfill owners from existing collections (oldest collection wins if multiples)
insert into public.collection_members (collection_id, user_id, role)
select distinct on (c.user_id) c.id, c.user_id, 'owner'
from public.collections c
order by c.user_id, c.created_at asc
on conflict (user_id) do nothing;

-- ---------------------------------------------------------------------------
-- Share invites
-- ---------------------------------------------------------------------------
create table if not exists public.collection_share_invites (
  id uuid primary key default gen_random_uuid(),
  collection_id uuid not null references public.collections (id) on delete cascade,
  inviter_id uuid not null references public.profiles (id) on delete cascade,
  invitee_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (inviter_id <> invitee_id)
);

create index if not exists collection_share_invites_invitee_idx
  on public.collection_share_invites (invitee_id, status);

create index if not exists collection_share_invites_inviter_idx
  on public.collection_share_invites (inviter_id, status);

create index if not exists collection_share_invites_collection_idx
  on public.collection_share_invites (collection_id);

create unique index if not exists collection_share_invites_pending_uidx
  on public.collection_share_invites (collection_id, invitee_id)
  where status = 'pending';

alter table public.collection_share_invites enable row level security;

-- ---------------------------------------------------------------------------
-- Helpers (security definer to avoid RLS recursion)
-- ---------------------------------------------------------------------------
create or replace function public.is_collection_member(cid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.collection_members m
    where m.collection_id = cid
      and m.user_id = auth.uid()
  );
$$;

create or replace function public.is_collection_owner(cid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.collection_members m
    where m.collection_id = cid
      and m.user_id = auth.uid()
      and m.role = 'owner'
  );
$$;

create or replace function public.user_active_collection_id(uid uuid default auth.uid())
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select m.collection_id
  from public.collection_members m
  where m.user_id = uid
  limit 1;
$$;

revoke all on function public.is_collection_member(uuid) from public;
revoke all on function public.is_collection_owner(uuid) from public;
revoke all on function public.user_active_collection_id(uuid) from public;
grant execute on function public.is_collection_member(uuid) to authenticated;
grant execute on function public.is_collection_owner(uuid) to authenticated;
grant execute on function public.user_active_collection_id(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Accept share: merge invitee library into inviter collection, dedupe games
-- ---------------------------------------------------------------------------
create or replace function public.accept_collection_share(p_invite_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  inv public.collection_share_invites%rowtype;
  target_id uuid;
  source_id uuid;
  moved_items int := 0;
  moved_members int := 0;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  select *
  into inv
  from public.collection_share_invites
  where id = p_invite_id
  for update;

  if not found then
    raise exception 'invite not found';
  end if;

  if inv.invitee_id <> auth.uid() then
    raise exception 'not invitee';
  end if;

  if inv.status <> 'pending' then
    raise exception 'invite not pending';
  end if;

  if not public.are_friends(inv.inviter_id, inv.invitee_id) then
    raise exception 'not friends';
  end if;

  -- Inviter must still be a member of the invited collection
  if not exists (
    select 1 from public.collection_members m
    where m.collection_id = inv.collection_id
      and m.user_id = inv.inviter_id
  ) then
    raise exception 'inviter no longer in collection';
  end if;

  target_id := inv.collection_id;
  source_id := public.user_active_collection_id(inv.invitee_id);

  if source_id is null or source_id = target_id then
    insert into public.collection_members (collection_id, user_id, role)
    values (target_id, inv.invitee_id, 'member')
    on conflict (user_id) do update
      set collection_id = excluded.collection_id,
          role = case
            when public.collection_members.role = 'owner'
              and public.collection_members.collection_id = excluded.collection_id
            then public.collection_members.role
            else 'member'
          end;

    update public.collection_share_invites
    set status = 'accepted', updated_at = now()
    where id = inv.id;

    return jsonb_build_object(
      'collectionId', target_id,
      'merged', false,
      'movedItems', 0,
      'movedMembers', 0
    );
  end if;

  -- Move items (dedupe by game_id)
  with inserted as (
    insert into public.collection_items (
      collection_id, game_id, notes, is_wishlist, added_at
    )
    select
      target_id,
      ci.game_id,
      ci.notes,
      ci.is_wishlist,
      ci.added_at
    from public.collection_items ci
    where ci.collection_id = source_id
    on conflict (collection_id, game_id) do nothing
    returning 1
  )
  select count(*)::int into moved_items from inserted;

  -- Reassign every member of the source library onto the target
  with upserted as (
    insert into public.collection_members (collection_id, user_id, role)
    select target_id, m.user_id, 'member'
    from public.collection_members m
    where m.collection_id = source_id
    on conflict (user_id) do update
      set collection_id = excluded.collection_id,
          role = case
            when public.collection_members.collection_id = excluded.collection_id
              and public.collection_members.role = 'owner'
            then 'owner'
            else 'member'
          end
    returning 1
  )
  select count(*)::int into moved_members from upserted;

  -- Drop emptied source collection (cascades leftover items / memberships)
  delete from public.collections where id = source_id;

  update public.collection_share_invites
  set status = 'accepted', updated_at = now()
  where id = inv.id;

  -- Cancel other pending invites into collections that no longer make sense
  update public.collection_share_invites
  set status = 'cancelled', updated_at = now()
  where status = 'pending'
    and id <> inv.id
    and (
      collection_id = source_id
      or invitee_id = inv.invitee_id
    );

  return jsonb_build_object(
    'collectionId', target_id,
    'merged', true,
    'movedItems', moved_items,
    'movedMembers', moved_members
  );
end;
$$;

revoke all on function public.accept_collection_share(uuid) from public;
grant execute on function public.accept_collection_share(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- RLS: collection_members
-- ---------------------------------------------------------------------------
drop policy if exists "Members read collection membership" on public.collection_members;
drop policy if exists "Users insert self as collection owner" on public.collection_members;
drop policy if exists "Owners manage collection membership" on public.collection_members;
drop policy if exists "Users leave or update own membership" on public.collection_members;
drop policy if exists "Users delete own membership" on public.collection_members;

create policy "Members read collection membership"
  on public.collection_members for select
  to authenticated
  using (
    user_id = auth.uid()
    or public.is_collection_member(collection_id)
  );

-- Allow bootstrap when creating a brand-new personal collection
create policy "Users insert self as collection owner"
  on public.collection_members for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and role = 'owner'
    and exists (
      select 1 from public.collections c
      where c.id = collection_id and c.user_id = auth.uid()
    )
  );

create policy "Users update own membership"
  on public.collection_members for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "Users delete own membership"
  on public.collection_members for delete
  to authenticated
  using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- RLS: collection_share_invites
-- ---------------------------------------------------------------------------
drop policy if exists "Users read own share invites" on public.collection_share_invites;
drop policy if exists "Members create share invites" on public.collection_share_invites;
drop policy if exists "Parties update share invites" on public.collection_share_invites;
drop policy if exists "Inviters delete share invites" on public.collection_share_invites;

create policy "Users read own share invites"
  on public.collection_share_invites for select
  to authenticated
  using (auth.uid() = inviter_id or auth.uid() = invitee_id);

create policy "Members create share invites"
  on public.collection_share_invites for insert
  to authenticated
  with check (
    auth.uid() = inviter_id
    and status = 'pending'
    and public.is_collection_member(collection_id)
    and public.are_friends(inviter_id, invitee_id)
  );

create policy "Parties update share invites"
  on public.collection_share_invites for update
  to authenticated
  using (auth.uid() = inviter_id or auth.uid() = invitee_id)
  with check (auth.uid() = inviter_id or auth.uid() = invitee_id);

create policy "Inviters delete share invites"
  on public.collection_share_invites for delete
  to authenticated
  using (auth.uid() = inviter_id);

-- ---------------------------------------------------------------------------
-- RLS: collections + collection_items (member-aware)
-- ---------------------------------------------------------------------------
drop policy if exists "Users select own or public collections" on public.collections;
drop policy if exists "Users insert own collections" on public.collections;
drop policy if exists "Users update own collections" on public.collections;
drop policy if exists "Users delete own collections" on public.collections;
drop policy if exists "Users select member or public collections" on public.collections;
drop policy if exists "Users update member collections" on public.collections;
drop policy if exists "Owners delete collections" on public.collections;

create policy "Users select member or public collections"
  on public.collections for select
  to authenticated
  using (
    public.is_collection_member(id)
    or auth.uid() = user_id
    or exists (
      select 1 from public.profiles p
      where p.id = collections.user_id and p.is_public = true
    )
  );

create policy "Users insert own collections"
  on public.collections for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Users update member collections"
  on public.collections for update
  to authenticated
  using (public.is_collection_member(id) or auth.uid() = user_id)
  with check (public.is_collection_member(id) or auth.uid() = user_id);

create policy "Owners delete collections"
  on public.collections for delete
  to authenticated
  using (public.is_collection_owner(id) or auth.uid() = user_id);

drop policy if exists "Users select own or public collection items" on public.collection_items;
drop policy if exists "Users insert own collection items" on public.collection_items;
drop policy if exists "Users update own collection items" on public.collection_items;
drop policy if exists "Users delete own collection items" on public.collection_items;
drop policy if exists "Users select member or public collection items" on public.collection_items;
drop policy if exists "Members insert collection items" on public.collection_items;
drop policy if exists "Members update collection items" on public.collection_items;
drop policy if exists "Members delete collection items" on public.collection_items;

create policy "Users select member or public collection items"
  on public.collection_items for select
  to authenticated
  using (
    public.is_collection_member(collection_id)
    or exists (
      select 1 from public.collections c
      join public.profiles p on p.id = c.user_id
      where c.id = collection_items.collection_id
        and (c.user_id = auth.uid() or p.is_public = true)
    )
  );

create policy "Members insert collection items"
  on public.collection_items for insert
  to authenticated
  with check (public.is_collection_member(collection_id));

create policy "Members update collection items"
  on public.collection_items for update
  to authenticated
  using (public.is_collection_member(collection_id))
  with check (public.is_collection_member(collection_id));

create policy "Members delete collection items"
  on public.collection_items for delete
  to authenticated
  using (public.is_collection_member(collection_id));

-- Expose new tables to Data API roles
grant select, insert, update, delete on public.collection_members to authenticated;
grant select, insert, update, delete on public.collection_share_invites to authenticated;
