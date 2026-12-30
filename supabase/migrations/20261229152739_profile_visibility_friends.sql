-- Profile visibility:
--   public  -> anyone, including signed-out visitors
--   private -> owner and accepted friends only
-- Friend discovery still works for signed-in users via search_users.

-- ---------------------------------------------------------------------------
-- Visibility helpers
-- ---------------------------------------------------------------------------
create or replace function public.are_friends(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.friendships f
    where f.status = 'accepted'
      and (
        (f.requester_id = a and f.addressee_id = b)
        or (f.requester_id = b and f.addressee_id = a)
      )
  );
$$;

create or replace function public.can_view_profile(target uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = target
      and (
        p.id = auth.uid()
        or coalesce(p.is_public, false)
        or (
          auth.uid() is not null
          and public.are_friends(auth.uid(), p.id)
        )
      )
  );
$$;

create or replace function public.can_view_collection(cid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    (
      auth.uid() is not null
      and (
        public.is_collection_member(cid)
        or exists (
          select 1
          from public.collections c
          where c.id = cid
            and c.user_id = auth.uid()
        )
      )
    )
    or exists (
      select 1
      from public.collection_members m
      where m.collection_id = cid
        and public.can_view_profile(m.user_id)
    )
    or exists (
      select 1
      from public.collections c
      where c.id = cid
        and public.can_view_profile(c.user_id)
    );
$$;

create or replace function public.visible_profile_collection_id(target uuid)
returns uuid
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  cid uuid;
begin
  if target is null or not public.can_view_profile(target) then
    return null;
  end if;

  select m.collection_id
    into cid
  from public.collection_members m
  where m.user_id = target
  limit 1;

  if cid is not null then
    return cid;
  end if;

  select c.id
    into cid
  from public.collections c
  where c.user_id = target
  order by c.created_at asc
  limit 1;

  return cid;
end;
$$;

revoke all on function public.are_friends(uuid, uuid) from public;
revoke all on function public.can_view_profile(uuid) from public;
revoke all on function public.can_view_collection(uuid) from public;
revoke all on function public.visible_profile_collection_id(uuid) from public;

grant execute on function public.are_friends(uuid, uuid) to authenticated;
grant execute on function public.can_view_profile(uuid) to anon, authenticated;
grant execute on function public.can_view_collection(uuid) to anon, authenticated;
grant execute on function public.visible_profile_collection_id(uuid) to anon, authenticated;

-- is_collection_member is used by can_view_collection; keep it authenticated-only
-- for direct calls, but the definer wrapper can still execute it as owner.

-- ---------------------------------------------------------------------------
-- Play stats: owner, accepted friends, or anyone when the profile is public
-- ---------------------------------------------------------------------------
create or replace function public.profile_play_stats(target uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  result jsonb;
begin
  if target is null or not public.can_view_profile(target) then
    return null;
  end if;

  select jsonb_build_object(
    'gamesPlayed', coalesce((
      select count(distinct sg.game_id)::int
      from public.session_players sp
      join public.session_games sg on sg.session_id = sp.session_id
      where sp.user_id = target
    ), 0),
    'sessionsPlayed', coalesce((
      select count(distinct sp.session_id)::int
      from public.session_players sp
      where sp.user_id = target
    ), 0),
    'wins', coalesce((
      select count(*)::int
      from public.session_players sp
      join public.session_scores sc
        on sc.player_id = sp.id and sc.is_winner = true
      where sp.user_id = target
    ), 0) + coalesce((
      select count(*)::int
      from public.session_players sp
      join public.session_scores sc
        on sc.team_id = sp.team_id and sc.is_winner = true
      where sp.user_id = target and sp.team_id is not null
    ), 0),
    'recent', coalesce((
      select jsonb_agg(row_to_json(r))
      from (
        select
          s.id as session_id,
          s.title,
          s.session_date,
          s.status,
          g.id as game_id,
          g.name as game_name,
          g.thumbnail_url,
          exists (
            select 1
            from public.session_scores sc
            where sc.is_winner
              and (
                sc.player_id = sp.id
                or (sp.team_id is not null and sc.team_id = sp.team_id)
              )
          ) as won
        from public.session_players sp
        join public.sessions s on s.id = sp.session_id
        left join public.session_games sg on sg.session_id = s.id
        left join public.games g on g.id = sg.game_id
        where sp.user_id = target
        order by s.session_date desc
        limit 10
      ) r
    ), '[]'::jsonb)
  )
  into result;

  return result;
end;
$$;

revoke all on function public.profile_play_stats(uuid) from public;
grant execute on function public.profile_play_stats(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Search: public profiles, accepted friends, pending requests, exact username
-- ---------------------------------------------------------------------------
create or replace function public.search_users(q text)
returns table (
  id uuid,
  username text,
  display_name text,
  avatar_url text,
  friendship_status text,
  friendship_id uuid,
  is_requester boolean
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  term text := trim(q);
  pattern text;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  if term is null or length(term) < 2 then
    return;
  end if;
  pattern := '%' || lower(term) || '%';

  return query
  select
    p.id,
    p.username,
    p.display_name,
    p.avatar_url,
    f.status,
    f.id,
    (f.requester_id = auth.uid()) as is_requester
  from public.profiles p
  left join auth.users u on u.id = p.id
  left join lateral (
    select fr.id, fr.status, fr.requester_id
    from public.friendships fr
    where (
      (fr.requester_id = auth.uid() and fr.addressee_id = p.id)
      or (fr.addressee_id = auth.uid() and fr.requester_id = p.id)
    )
    and fr.status in ('pending', 'accepted')
    order by case when fr.status = 'accepted' then 0 else 1 end
    limit 1
  ) f on true
  where p.id <> auth.uid()
    and p.username is not null
    and (
      lower(p.username) like pattern
      or lower(coalesce(p.display_name, '')) like pattern
      or lower(coalesce(u.email, '')) like pattern
    )
    and (
      coalesce(p.is_public, false)
      or public.are_friends(auth.uid(), p.id)
      or f.id is not null
      or lower(p.username) = lower(term)
    )
  order by
    case when lower(p.username) = lower(term) then 0 else 1 end,
    p.username
  limit 20;
end;
$$;

revoke all on function public.search_users(text) from public;
grant execute on function public.search_users(text) to authenticated;

-- ---------------------------------------------------------------------------
-- RLS: profiles
-- Signed-in users can still read identity rows for sessions, requests, and
-- collection members. Collection and stats stay behind can_view_profile.
-- Signed-out visitors may read public profile rows only.
-- ---------------------------------------------------------------------------
drop policy if exists "Authenticated users can view profiles" on public.profiles;
drop policy if exists "Anon can view public profiles" on public.profiles;

create policy "Authenticated users can view profiles"
  on public.profiles for select
  to authenticated
  using (true);

create policy "Anon can view public profiles"
  on public.profiles for select
  to anon
  using (is_public = true);

-- ---------------------------------------------------------------------------
-- RLS: collections and items
-- ---------------------------------------------------------------------------
drop policy if exists "Users select member or public collections" on public.collections;
drop policy if exists "Users select visible collections" on public.collections;
drop policy if exists "Anon can view public collections" on public.collections;

create policy "Users select visible collections"
  on public.collections for select
  to authenticated
  using (public.can_view_collection(id));

create policy "Anon can view public collections"
  on public.collections for select
  to anon
  using (public.can_view_collection(id));

drop policy if exists "Users select member or public collection items" on public.collection_items;
drop policy if exists "Users select visible collection items" on public.collection_items;
drop policy if exists "Anon can view public collection items" on public.collection_items;

create policy "Users select visible collection items"
  on public.collection_items for select
  to authenticated
  using (public.can_view_collection(collection_id));

create policy "Anon can view public collection items"
  on public.collection_items for select
  to anon
  using (public.can_view_collection(collection_id));

-- Membership lookup for a visible profile (collection page itself still uses
-- member-only reads in the app). Needed so profile APIs can resolve shared libs.
drop policy if exists "Members read collection membership" on public.collection_members;
drop policy if exists "Viewers read membership of visible profiles" on public.collection_members;
drop policy if exists "Anon read membership of public profiles" on public.collection_members;

create policy "Members read collection membership"
  on public.collection_members for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or public.is_collection_member(collection_id)
    or public.can_view_profile(user_id)
  );

create policy "Anon read membership of public profiles"
  on public.collection_members for select
  to anon
  using (public.can_view_profile(user_id));

-- ---------------------------------------------------------------------------
-- Games cache is shared metadata; collections join it when rendering a profile.
-- Production already allows authenticated reads; local migrations did not.
-- ---------------------------------------------------------------------------
drop policy if exists "Authenticated users can read games" on public.games;
drop policy if exists "Authenticated users can insert games" on public.games;
drop policy if exists "Authenticated users can update games" on public.games;
drop policy if exists "Anon can read games" on public.games;

create policy "Authenticated users can read games"
  on public.games for select
  to authenticated
  using (true);

create policy "Authenticated users can insert games"
  on public.games for insert
  to authenticated
  with check (true);

create policy "Authenticated users can update games"
  on public.games for update
  to authenticated
  using (true)
  with check (true);

create policy "Anon can read games"
  on public.games for select
  to anon
  using (true);
