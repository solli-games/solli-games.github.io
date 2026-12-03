-- SOLLI-GAMES: database setup (v12)
--
-- Where to run it: Supabase dashboard -> SQL Editor -> New query -> paste ALL of this -> Run.
-- It is safe to run again at any time. It only adds what is missing. It never deletes a player's data.
-- It contains no passwords and no keys.
--
-- What it sets up:
--   1. scores       the public leaderboard
--   2. saves        each signed-in player's progress, readable and writable by that player only   (new in v11)
--   3. rooms        the list of open multiplayer servers
--   4. presence     the admin "who is online" list, readable by site admins only
--   5. coin_adjust  SI Coins a site admin gave to a player or took away                          (new in v12)
--
-- Never put a secret key (sb_secret_... or service_role) into app.js. The site only needs the public one:
-- the Publishable key (sb_publishable_...), or on an older project the anon key.


-- ---------------------------------------------------------------------------
-- 1. Leaderboard: everyone may read it, a signed-in player may write only their own row
-- ---------------------------------------------------------------------------
create table if not exists public.scores (
  user_id uuid primary key,
  name text,
  best jsonb default '{}',
  coins integer default 0,
  total_best integer default 0,
  updated_at timestamptz default now()
);
alter table public.scores add column if not exists updated_at timestamptz default now();
alter table public.scores enable row level security;
drop policy if exists "scores all" on public.scores;            -- from a very old demo version
drop policy if exists scores_read on public.scores;
drop policy if exists scores_insert on public.scores;
drop policy if exists scores_update on public.scores;
create policy scores_read on public.scores for select to anon, authenticated using (true);
create policy scores_insert on public.scores for insert to authenticated with check (user_id = auth.uid());
create policy scores_update on public.scores for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.scores from anon, authenticated;
grant select on public.scores to anon, authenticated;
grant insert, update on public.scores to authenticated;


-- ---------------------------------------------------------------------------
-- 2. Cloud saves (v11): one row per account. Only the account itself can read or change its row.
--    "rev" counts the saves, so two devices cannot overwrite each other without noticing.
-- ---------------------------------------------------------------------------
create table if not exists public.saves (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  rev integer not null default 1,
  updated_at timestamptz not null default now()
);
alter table public.saves enable row level security;
drop policy if exists saves_read on public.saves;
drop policy if exists saves_insert on public.saves;
drop policy if exists saves_update on public.saves;
create policy saves_read on public.saves for select to authenticated using (user_id = auth.uid());
create policy saves_insert on public.saves for insert to authenticated with check (user_id = auth.uid());
create policy saves_update on public.saves for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.saves from anon, authenticated;
grant select, insert, update on public.saves to authenticated;
-- a save is a few kilobytes; refuse anything absurdly large
alter table public.saves drop constraint if exists saves_small;
alter table public.saves add constraint saves_small check (pg_column_size(data) < 200000);


-- ---------------------------------------------------------------------------
-- 3. Multiplayer server list. The games themselves run over Realtime channels; this table is only the list
--    of open servers. "last_seen" is refreshed by the host every few seconds, so a server whose host closed
--    the tab drops off the list by itself (new in v11).
--    Writes are open to everyone on purpose (guests can host). Treat it as a public notice board.
-- ---------------------------------------------------------------------------
create table if not exists public.rooms (
  code text primary key,
  host text,
  players integer default 1,
  status text default 'lobby',
  created_at timestamptz default now(),
  last_seen timestamptz default now()
);
alter table public.rooms add column if not exists last_seen timestamptz default now();
alter table public.rooms enable row level security;
drop policy if exists "rooms all" on public.rooms;
drop policy if exists rooms_demo on public.rooms;
create policy rooms_demo on public.rooms for all to anon, authenticated using (true) with check (true);
grant select, insert, update, delete on public.rooms to anon, authenticated;
-- The database stamps the time itself (a player's device clock is not trusted), and when a new server is created
-- it sweeps away servers that nobody has touched for 10 minutes.
create or replace function public.rooms_touch() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    delete from public.rooms where last_seen < now() - interval '10 minutes';
  end if;
  new.last_seen := now();
  return new;
end; $$;
drop trigger if exists rooms_touch on public.rooms;
create trigger rooms_touch before insert or update on public.rooms
  for each row execute function public.rooms_touch();
-- The list the site shows: servers whose host has been there in the last 45 seconds.
create or replace function public.open_rooms() returns setof public.rooms
language sql stable set search_path = public as $$
  select * from public.rooms where last_seen > now() - interval '45 seconds' order by created_at desc limit 20;
$$;
grant execute on function public.open_rooms() to anon, authenticated;


-- ---------------------------------------------------------------------------
-- 4. Admin "who is online" list. Visitors report themselves through one narrow function;
--    only accounts listed in site_admins can read the list.
-- ---------------------------------------------------------------------------
create table if not exists public.site_admins (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.site_admins enable row level security;
create or replace function public.is_site_admin() returns boolean
language sql stable security definer set search_path = public
as $$ select exists(select 1 from public.site_admins where user_id = auth.uid()); $$;
revoke all on function public.is_site_admin() from public;
grant execute on function public.is_site_admin() to anon, authenticated;

create table if not exists public.presence (
  id text primary key, user_id uuid, name text, emoji text, page text, game text,
  last_seen timestamptz default now()
);
alter table public.presence add column if not exists user_id uuid;
create index if not exists presence_last_seen_idx on public.presence(last_seen);
alter table public.presence enable row level security;
drop policy if exists "presence all" on public.presence;
drop policy if exists presence_read on public.presence;
drop policy if exists presence_insert on public.presence;
drop policy if exists presence_update on public.presence;
drop policy if exists presence_delete on public.presence;
create policy presence_read on public.presence for select to authenticated using (public.is_site_admin());
create policy presence_delete on public.presence for delete to authenticated using (public.is_site_admin());
revoke all on public.presence from anon, authenticated;
grant select, delete on public.presence to anon, authenticated;      -- the policies above still let only site admins see or delete rows

create or replace function public.visitor_heartbeat(payload jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if length(payload->>'id') > 80 or coalesce(payload->>'id', '') not like 'visit-%' then
    raise exception 'Invalid visit id';
  end if;
  insert into public.presence(id, user_id, name, emoji, page, game, last_seen)
  values (payload->>'id', auth.uid(), left(payload->>'name', 80), left(payload->>'emoji', 24),
          left(payload->>'page', 40), left(payload->>'game', 40), now())
  on conflict (id) do update set user_id = excluded.user_id, name = excluded.name,
    emoji = excluded.emoji, page = excluded.page, game = excluded.game, last_seen = now();
end; $$;
revoke all on function public.visitor_heartbeat(jsonb) from public;
grant execute on function public.visitor_heartbeat(jsonb) to anon, authenticated;


-- ---------------------------------------------------------------------------
-- 5. Admin tool (v12): a site admin gives SI Coins to a player, or takes some away.
--    The database keeps one running total per player. The player's own device takes the change in the next
--    time it talks to the server. Only an account listed in site_admins can change anything here;
--    a player can read his own line and nobody else's.
-- ---------------------------------------------------------------------------
create table if not exists public.coin_adjust (
  user_id uuid primary key references auth.users(id) on delete cascade,
  total integer not null default 0,
  updated_at timestamptz not null default now(),
  by_admin uuid
);
alter table public.coin_adjust enable row level security;
drop policy if exists coin_adjust_read on public.coin_adjust;
create policy coin_adjust_read on public.coin_adjust for select to authenticated using (user_id = auth.uid() or public.is_site_admin());
revoke all on public.coin_adjust from anon, authenticated;
grant select on public.coin_adjust to authenticated;

create or replace function public.admin_change_coins(target uuid, amount integer) returns integer
language plpgsql security definer set search_path = public as $$
declare t integer;
begin
  if not public.is_site_admin() then
    raise exception 'Only a site admin can change a player''s SI Coins' using errcode = '42501';
  end if;
  if amount is null or amount = 0 or abs(amount) > 1000000 then
    raise exception 'The amount must be between 1 and 1000000';
  end if;
  if not exists (select 1 from auth.users where id = target) then
    raise exception 'There is no such player';
  end if;
  insert into public.coin_adjust as c (user_id, total, updated_at, by_admin) values (target, amount, now(), auth.uid())
  on conflict (user_id) do update set total = c.total + excluded.total, updated_at = now(), by_admin = auth.uid()
  returning c.total into t;
  -- the leaderboard shows a player's coins too: change that number now, so the admin sees it at once
  update public.scores set coins = greatest(0, coalesce(coins, 0) + amount) where user_id = target;
  return t;
end; $$;
revoke all on function public.admin_change_coins(uuid, integer) from public;
grant execute on function public.admin_change_coins(uuid, integer) to authenticated;


-- ---------------------------------------------------------------------------
-- Tell the API about the new tables straight away
-- ---------------------------------------------------------------------------
notify pgrst, 'reload schema';


-- ---------------------------------------------------------------------------
-- OPTIONAL, later: make yourself a site admin (to see who is online on the Admin page, and to give or take SI Coins).
-- Sign in on the site first, then run this ONE statement with your own email address:
--
--   insert into public.site_admins(user_id)
--   select id from auth.users where lower(email) = lower('your-email@example.com')
--   on conflict do nothing;
-- ---------------------------------------------------------------------------
