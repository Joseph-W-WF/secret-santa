-- =====================================================================
--  Secret Santa: database schema
--  Paste this whole file into Supabase > SQL Editor > New query > Run.
--
--  The big idea: the PHONE is never trusted. Every privacy rule lives
--  here in the database (Row Level Security = RLS), so even if someone
--  edits the app's code in their browser, they still can't see who
--  drew whom.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. TABLES
-- ---------------------------------------------------------------------

-- One row per person. id is the same as their Supabase login id.
create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  display_name  text check (char_length(display_name) between 1 and 40),
  avatar_emoji  text default '🎄',
  created_at    timestamptz not null default now()
);

create table public.groups (
  id             uuid primary key default gen_random_uuid(),
  name           text not null check (char_length(name) between 1 and 60),
  join_code      text not null unique,
  emoji          text not null default '🎁',
  budget         numeric(10, 2),
  draw_date      date,
  exchange_date  date,
  host_id        uuid not null references public.profiles (id),
  -- open = people can join | drawn = names drawn | revealed = big reveal unlocked
  status         text not null default 'open' check (status in ('open', 'drawn', 'revealed')),
  created_at     timestamptz not null default now()
);

create table public.group_members (
  group_id   uuid not null references public.groups (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  joined_at  timestamptz not null default now(),
  primary key (group_id, user_id)
);

-- "These two people must not draw each other" (works both ways)
create table public.exclusions (
  id        uuid primary key default gen_random_uuid(),
  group_id  uuid not null references public.groups (id) on delete cascade,
  user_a    uuid not null references public.profiles (id) on delete cascade,
  user_b    uuid not null references public.profiles (id) on delete cascade,
  check (user_a <> user_b)
);

create table public.wishlist_items (
  id          uuid primary key default gen_random_uuid(),
  group_id    uuid not null references public.groups (id) on delete cascade,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 120),
  link        text,
  note        text,
  priority    int not null default 3 check (priority between 1 and 5), -- stars, 5 = want it most
  is_dont     boolean not null default false, -- true = "please don't get me this"
  created_at  timestamptz not null default now()
);

-- Who buys for whom. Only the draw function can write here.
create table public.assignments (
  id           uuid primary key default gen_random_uuid(),
  group_id     uuid not null references public.groups (id) on delete cascade,
  giver_id     uuid not null references public.profiles (id) on delete cascade,
  receiver_id  uuid not null references public.profiles (id) on delete cascade,
  gift_status  text not null default 'not_started'
               check (gift_status in ('not_started', 'bought', 'wrapped', 'ready')),
  unique (group_id, giver_id),
  unique (group_id, receiver_id),
  check (giver_id <> receiver_id)
);

-- Anonymous chat. We store the sender's ROLE, not their id,
-- so the receiver can never work out who their Santa is from a message.
create table public.messages (
  id             uuid primary key default gen_random_uuid(),
  assignment_id  uuid not null references public.assignments (id) on delete cascade,
  sender_role    text not null check (sender_role in ('santa', 'giftee')),
  body           text not null check (char_length(body) between 1 and 1000),
  created_at     timestamptz not null default now()
);

create index on public.group_members (user_id);
create index on public.wishlist_items (group_id, user_id);
create index on public.messages (assignment_id, created_at);


-- ---------------------------------------------------------------------
-- 2. HELPER FUNCTIONS
--    "security definer" = runs with full rights, ignoring RLS.
--    We use them for checks that RLS policies need, to avoid policies
--    that look at their own table forever (infinite recursion).
-- ---------------------------------------------------------------------

create or replace function public.is_member(gid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from group_members where group_id = gid and user_id = auth.uid());
$$;

create or replace function public.is_host(gid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from groups where id = gid and host_id = auth.uid());
$$;

create or replace function public.shares_group_with(other uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from group_members a
    join group_members b on a.group_id = b.group_id
    where a.user_id = auth.uid() and b.user_id = other
  );
$$;

-- Am I the 'santa' or the 'giftee' in this chat thread? (null = neither)
create or replace function public.my_role_in(aid uuid)
returns text language sql stable security definer set search_path = public as $$
  select case
    when giver_id = auth.uid() then 'santa'
    when receiver_id = auth.uid() then 'giftee'
  end
  from assignments where id = aid;
$$;

-- Automatically create a profile row whenever someone signs up.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, display_name)
  values (new.id, nullif(new.raw_user_meta_data ->> 'display_name', ''));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


-- ---------------------------------------------------------------------
-- 3. ROW LEVEL SECURITY (the privacy rules)
-- ---------------------------------------------------------------------

alter table public.profiles       enable row level security;
alter table public.groups         enable row level security;
alter table public.group_members  enable row level security;
alter table public.exclusions     enable row level security;
alter table public.wishlist_items enable row level security;
alter table public.assignments    enable row level security;
alter table public.messages       enable row level security;

-- PROFILES: see yourself + people in your groups. Edit only yourself.
create policy "profiles: read self and group mates" on public.profiles
  for select using (id = auth.uid() or public.shares_group_with(id));
create policy "profiles: update self" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

-- GROUPS: members can read. Host can edit name/emoji/budget/dates
-- (column grants below stop anyone changing status or host directly).
create policy "groups: members read" on public.groups
  for select using (public.is_member(id));
create policy "groups: host edits" on public.groups
  for update using (host_id = auth.uid()) with check (host_id = auth.uid());

-- MEMBERS: members see each other. Before the draw you can leave,
-- or the host can remove someone (but the host can't remove themselves).
create policy "members: read" on public.group_members
  for select using (public.is_member(group_id));
create policy "members: leave or host removes" on public.group_members
  for delete using (
    (group_members.user_id = auth.uid() or public.is_host(group_members.group_id))
    and exists (select 1 from groups g where g.id = group_members.group_id
                and g.status = 'open' and g.host_id <> group_members.user_id)
  );

-- EXCLUSIONS: host only, and only before the draw.
create policy "exclusions: host reads" on public.exclusions
  for select using (public.is_host(group_id));
create policy "exclusions: host adds" on public.exclusions
  for insert with check (
    public.is_host(group_id)
    and exists (select 1 from groups g where g.id = group_id and g.status = 'open')
  );
create policy "exclusions: host deletes" on public.exclusions
  for delete using (public.is_host(group_id));

-- WISHLISTS: everyone in the group can read (wishlists aren't secret).
-- You can only add/edit/delete your own items.
create policy "wishlist: members read" on public.wishlist_items
  for select using (public.is_member(group_id));
create policy "wishlist: add own" on public.wishlist_items
  for insert with check (user_id = auth.uid() and public.is_member(group_id));
create policy "wishlist: edit own" on public.wishlist_items
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "wishlist: delete own" on public.wishlist_items
  for delete using (user_id = auth.uid());

-- ASSIGNMENTS: THE important one.
-- You only ever see the row where YOU are the giver.
-- After the big reveal, you can also see the row where you're the receiver
-- (that's how you find out who your Santa was).
-- Nobody (not even the host) can read anyone else's row.
create policy "assignments: giver reads own" on public.assignments
  for select using (
    giver_id = auth.uid()
    or (receiver_id = auth.uid()
        and exists (select 1 from groups g where g.id = group_id and g.status = 'revealed'))
  );
create policy "assignments: giver updates status" on public.assignments
  for update using (giver_id = auth.uid()) with check (giver_id = auth.uid());

-- MESSAGES: only the two people in that thread can read or write.
create policy "messages: thread members read" on public.messages
  for select using (public.my_role_in(assignment_id) is not null);
create policy "messages: send as yourself" on public.messages
  for insert with check (sender_role = public.my_role_in(assignment_id));


-- ---------------------------------------------------------------------
-- 4. COLUMN PERMISSIONS
--    RLS decides WHICH ROWS you can touch; these decide WHICH COLUMNS.
-- ---------------------------------------------------------------------

revoke insert, update, delete on public.groups from authenticated, anon;
grant update (name, emoji, budget, draw_date, exchange_date) on public.groups to authenticated;

revoke insert, update on public.group_members from authenticated, anon;

revoke insert, update, delete on public.assignments from authenticated, anon;
grant update (gift_status) on public.assignments to authenticated;

revoke update (id, created_at) on public.profiles from authenticated, anon;
revoke update on public.messages from authenticated, anon;


-- ---------------------------------------------------------------------
-- 5. ACTIONS (functions the app calls with supabase.rpc('name', {...}))
--    These do the things that need extra checks.
-- ---------------------------------------------------------------------

-- Create a group with a fresh 6-character join code. The creator is the host.
create or replace function public.create_group(
  p_name text, p_emoji text default '🎁', p_budget numeric default null,
  p_draw_date date default null, p_exchange_date date default null
) returns public.groups
language plpgsql security definer set search_path = public as $$
declare
  -- no 0/O/1/I/L so codes are easy to read out loud
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  new_code text;
  g groups;
begin
  if auth.uid() is null then raise exception 'Please sign in first'; end if;

  loop
    new_code := '';
    for i in 1..6 loop
      new_code := new_code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from groups where join_code = new_code);
  end loop;

  insert into groups (name, emoji, budget, draw_date, exchange_date, host_id, join_code)
  values (trim(p_name), coalesce(p_emoji, '🎁'), p_budget, p_draw_date, p_exchange_date, auth.uid(), new_code)
  returning * into g;

  insert into group_members (group_id, user_id) values (g.id, auth.uid());
  return g;
end;
$$;

-- Join a group using its code. Returns the group id.
create or replace function public.join_group(p_code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare g groups;
begin
  if auth.uid() is null then raise exception 'Please sign in first'; end if;

  select * into g from groups where join_code = upper(trim(p_code));
  if not found then raise exception 'No group found with that code'; end if;

  if exists (select 1 from group_members where group_id = g.id and user_id = auth.uid()) then
    return g.id; -- already in, that's fine
  end if;

  if g.status <> 'open' then
    raise exception 'Names have already been drawn for this group. Ask the host to redo the draw.';
  end if;

  insert into group_members (group_id, user_id) values (g.id, auth.uid());
  return g.id;
end;
$$;

-- THE DRAW. Host only.
-- Shuffles everyone and checks: nobody gets themselves, and no excluded pairs.
-- Tries up to 5000 random shuffles. Returns nothing, so the host never sees the pairs.
create or replace function public.run_draw(p_group uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  givers    uuid[];
  receivers uuid[];
  n         int;
  ok        boolean;
  attempt   int := 0;
begin
  if not is_host(p_group) then raise exception 'Only the host can draw names'; end if;
  if (select status from groups where id = p_group) <> 'open' then
    raise exception 'Names have already been drawn';
  end if;

  select array_agg(user_id order by user_id) into givers
  from group_members where group_id = p_group;
  n := coalesce(array_length(givers, 1), 0);
  if n < 3 then raise exception 'You need at least 3 people to draw names'; end if;

  loop
    attempt := attempt + 1;
    if attempt > 5000 then
      raise exception 'Could not find a valid draw. Try removing some draw rules.';
    end if;

    -- random shuffle of the same people
    select array_agg(u order by random()) into receivers from unnest(givers) as u;

    ok := true;
    for i in 1..n loop
      if givers[i] = receivers[i] or exists (
        select 1 from exclusions e
        where e.group_id = p_group
          and ((e.user_a = givers[i] and e.user_b = receivers[i])
            or (e.user_b = givers[i] and e.user_a = receivers[i]))
      ) then
        ok := false;
        exit;
      end if;
    end loop;

    exit when ok;
  end loop;

  insert into assignments (group_id, giver_id, receiver_id)
  select p_group, givers[i], receivers[i] from generate_series(1, n) as i;

  update groups set status = 'drawn' where id = p_group;
end;
$$;

-- Undo the draw (e.g. someone joined late). Deletes all pairs and chats. Host only.
create or replace function public.undo_draw(p_group uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_host(p_group) then raise exception 'Only the host can do this'; end if;
  if (select status from groups where id = p_group) <> 'drawn' then
    raise exception 'You can only redo the draw before the big reveal';
  end if;
  delete from assignments where group_id = p_group;
  update groups set status = 'open' where id = p_group;
end;
$$;

-- Group progress: TOTALS ONLY, never who is buying for whom.
create or replace function public.group_progress(p_group uuid)
returns table (total int, not_started int, bought int, wrapped int, ready int)
language sql stable security definer set search_path = public as $$
  select count(*)::int,
         count(*) filter (where gift_status = 'not_started')::int,
         count(*) filter (where gift_status = 'bought')::int,
         count(*) filter (where gift_status = 'wrapped')::int,
         count(*) filter (where gift_status = 'ready')::int
  from assignments
  where group_id = p_group and is_member(p_group);
$$;

-- The chat thread where I'm the GIFTEE (talking to my secret Santa).
-- Returns only the thread id, never who the Santa is.
create or replace function public.my_santa_thread(p_group uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select id from assignments where group_id = p_group and receiver_id = auth.uid();
$$;

-- Big reveal. Host only, after the draw.
create or replace function public.unlock_reveal(p_group uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_host(p_group) then raise exception 'Only the host can unlock the reveal'; end if;
  if (select status from groups where id = p_group) <> 'drawn' then
    raise exception 'Draw names first';
  end if;
  update groups set status = 'revealed' where id = p_group;
end;
$$;

-- Delete a group, step 2 of 2: the host must type the group's exact name.
create or replace function public.delete_group(p_group uuid, p_typed_name text)
returns void language plpgsql security definer set search_path = public as $$
declare real_name text;
begin
  if not is_host(p_group) then raise exception 'Only the host can delete this group'; end if;
  select name into real_name from groups where id = p_group;
  if lower(trim(p_typed_name)) <> lower(trim(real_name)) then
    raise exception 'The name you typed does not match';
  end if;
  delete from groups where id = p_group; -- members, wishlists, pairs, chats go with it (cascade)
end;
$$;

-- Only signed-in users may call the actions.
revoke execute on function
  public.create_group(text, text, numeric, date, date), public.join_group(text),
  public.run_draw(uuid), public.undo_draw(uuid), public.group_progress(uuid),
  public.my_santa_thread(uuid), public.unlock_reveal(uuid), public.delete_group(uuid, text)
from public, anon;
grant execute on function
  public.create_group(text, text, numeric, date, date), public.join_group(text),
  public.run_draw(uuid), public.undo_draw(uuid), public.group_progress(uuid),
  public.my_santa_thread(uuid), public.unlock_reveal(uuid), public.delete_group(uuid, text)
to authenticated;


-- ---------------------------------------------------------------------
-- 6. REALTIME: push changes to phones instantly (RLS still applies).
-- ---------------------------------------------------------------------
alter publication supabase_realtime add table public.messages, public.groups, public.group_members;
