-- Run once in the Supabase SQL editor. Every table is locked down by row-level security:
-- a signed-in user who is not listed in trip_members can read and write nothing.
create table public.trips (id text primary key, created_at timestamptz not null default now());
create table public.trip_members (
  trip_id text not null references public.trips(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (trip_id, user_id)
);
create table public.items (
  trip_id text not null references public.trips(id) on delete cascade,
  collection text not null check (length(collection) <= 40),
  id text not null check (length(id) <= 200),
  data jsonb not null default '{}'::jsonb,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  primary key (trip_id, collection, id)
);

create function public.is_member(t text) returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.trip_members m where m.trip_id = t and m.user_id = (select auth.uid())) $$;
revoke execute on function public.is_member(text) from public, anon;
grant execute on function public.is_member(text) to authenticated;

create function public.stamp_item() returns trigger language plpgsql set search_path = ''
as $$ begin new.updated_at := now(); new.updated_by := (select auth.uid()); return new; end $$;
revoke execute on function public.stamp_item() from public, anon, authenticated;
create trigger stamp_item before insert or update on public.items for each row execute function public.stamp_item();

alter table public.trips enable row level security;
alter table public.trip_members enable row level security;
alter table public.items enable row level security;

revoke all on public.trips, public.trip_members, public.items from anon, authenticated;
grant select on public.trip_members to authenticated;
grant select, insert, update on public.items to authenticated;

create policy "see own membership" on public.trip_members for select to authenticated using (user_id = (select auth.uid()));
create policy "members read" on public.items for select to authenticated using (public.is_member(trip_id));
create policy "members add" on public.items for insert to authenticated with check (public.is_member(trip_id));
create policy "members edit" on public.items for update to authenticated using (public.is_member(trip_id)) with check (public.is_member(trip_id));
-- No delete policy: removing something in the app sets deleted = true.

alter publication supabase_realtime add table public.items;
