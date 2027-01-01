-- LAMHA | 2027: database setup.
-- Paste all of this into Supabase > SQL Editor and press Run. Safe to run again.

-- Every planner record is one row here, and belongs to exactly one person.
create sequence if not exists public.planner_rev;
create table if not exists public.planner_rows (
  user_id   uuid    not null default auth.uid() references auth.users (id) on delete cascade,
  tbl       text    not null check (length(tbl) between 1 and 40),
  id        text    not null check (length(id) between 1 and 120),
  data      jsonb   not null default '{}',
  edited_at bigint  not null,
  deleted   boolean not null default false,
  rev       bigint  not null default nextval('public.planner_rev'),
  primary key (user_id, tbl, id)
);
create index if not exists planner_rows_rev on public.planner_rows (user_id, rev);

-- Earlier copies of long writing, so nothing is lost when two devices disagree.
create table if not exists public.planner_versions (
  version   bigint generated always as identity primary key,
  user_id   uuid   not null default auth.uid() references auth.users (id) on delete cascade,
  tbl       text   not null,
  row_id    text   not null,
  data      jsonb  not null,
  edited_at bigint not null,
  saved_at  timestamptz not null default now()
);
create index if not exists planner_versions_row on public.planner_versions (user_id, tbl, row_id, saved_at desc);

-- Only the signed-in owner can see or change their rows.
alter table public.planner_rows enable row level security;
alter table public.planner_versions enable row level security;
drop policy if exists "own rows" on public.planner_rows;
create policy "own rows" on public.planner_rows for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "own versions" on public.planner_versions;
create policy "own versions" on public.planner_versions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.planner_rows, public.planner_versions from anon, public;
revoke all on sequence public.planner_rev from anon, public;
grant select, insert, update, delete on public.planner_rows, public.planner_versions to authenticated;
grant usage on sequence public.planner_rev to authenticated;

create or replace function public.planner_is_long(d jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select exists (select 1 from jsonb_each(d) e where jsonb_typeof(e.value) = 'string' and length(e.value #>> '{}') >= 120)
$$;

-- Saves a batch of changes. The newest edit wins.
create or replace function public.push_rows(items jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  me uuid := auth.uid();
  clock bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint;
  it jsonb; old public.planner_rows; at bigint; gone boolean; body jsonb;
begin
  if me is null then raise exception 'not signed in'; end if;
  if jsonb_typeof(items) <> 'array' or jsonb_array_length(items) > 500 then raise exception 'bad batch'; end if;
  -- One batch at a time per person, so no device can miss a change.
  perform pg_advisory_xact_lock(hashtextextended(me::text, 0));
  for it in select value from jsonb_array_elements(items) loop
    at := least((it ->> 'at')::bigint, clock);   -- a wrong device clock cannot win forever
    gone := coalesce((it ->> 'deleted')::boolean, false);
    body := case when gone then '{}'::jsonb else coalesce(it -> 'data', '{}'::jsonb) end;
    select * into old from public.planner_rows r where r.user_id = me and r.tbl = it ->> 'tbl' and r.id = it ->> 'id';
    if not found then
      insert into public.planner_rows (user_id, tbl, id, data, edited_at, deleted, rev)
      values (me, it ->> 'tbl', it ->> 'id', body, at, gone, nextval('public.planner_rev'));
    elsif at >= old.edited_at then
      if old.data <> body and public.planner_is_long(old.data) and not exists (
        select 1 from public.planner_versions v where v.user_id = me and v.tbl = old.tbl and v.row_id = old.id and v.saved_at > now() - interval '10 minutes') then
        insert into public.planner_versions (user_id, tbl, row_id, data, edited_at) values (me, old.tbl, old.id, old.data, old.edited_at);
      end if;
      update public.planner_rows r set data = body, edited_at = at, deleted = gone, rev = nextval('public.planner_rev')
      where r.user_id = me and r.tbl = old.tbl and r.id = old.id;
    else
      if old.data <> body and public.planner_is_long(body) then
        insert into public.planner_versions (user_id, tbl, row_id, data, edited_at) values (me, old.tbl, old.id, body, at);
      end if;
      -- Send the winning copy round again, so the device that lost receives it.
      update public.planner_rows r set rev = nextval('public.planner_rev') where r.user_id = me and r.tbl = old.tbl and r.id = old.id;
    end if;
  end loop;
end $$;

-- Everything changed since a device last looked.
create or replace function public.pull_rows(since bigint) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('rev', x.rev, 'tbl', x.tbl, 'id', x.id, 'data', x.data, 'deleted', x.deleted) order by x.rev), '[]'::jsonb)
  from (select * from public.planner_rows r where r.user_id = (select auth.uid()) and r.rev > since order by r.rev limit 500) x
$$;
revoke all on function public.push_rows(jsonb), public.pull_rows(bigint), public.planner_is_long(jsonb) from public, anon;
grant execute on function public.push_rows(jsonb), public.pull_rows(bigint), public.planner_is_long(jsonb) to authenticated;

-- This planner has one owner: once the first account exists, nobody else can register.
create or replace function public.planner_one_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(2027);
  if exists (select 1 from auth.users) then raise exception 'This planner already has an owner'; end if;
  return new;
end $$;
revoke all on function public.planner_one_owner() from public, anon, authenticated;
drop trigger if exists planner_one_owner on auth.users;
create trigger planner_one_owner before insert on auth.users for each row execute function public.planner_one_owner();

-- Private photographs: 10 MB each, images only, and only inside the owner's own folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 10485760, array['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml', 'image/avif'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "own photos" on storage.objects;
create policy "own photos" on storage.objects for all to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Lets open devices hear about changes straight away.
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'planner_rows')
  then alter publication supabase_realtime add table public.planner_rows; end if;
end $$;

select 'LAMHA is ready' as result;
