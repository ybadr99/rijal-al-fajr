-- Members CRUD + attendance history support.
-- Safe to run more than once on the existing database.

create index if not exists attendance_member_date_idx
  on public.attendance (member_id, date);

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'members_name_not_empty'
      and conrelid = 'public.members'::regclass
  ) then
    alter table public.members
      add constraint members_name_not_empty
      check (btrim(name) <> '') not valid;
  end if;
end $$;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'members'
  ) then
    alter publication supabase_realtime add table public.members;
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'attendance'
  ) then
    alter publication supabase_realtime add table public.attendance;
  end if;
end $$;

alter table public.members enable row level security;
alter table public.attendance enable row level security;

drop policy if exists "anon can read members" on public.members;
create policy "anon can read members"
  on public.members for select
  to anon
  using (true);

drop policy if exists "anon can insert members" on public.members;
create policy "anon can insert members"
  on public.members for insert
  to anon
  with check (true);

drop policy if exists "anon can update members" on public.members;
create policy "anon can update members"
  on public.members for update
  to anon
  using (true)
  with check (true);

drop policy if exists "anon can delete members" on public.members;
create policy "anon can delete members"
  on public.members for delete
  to anon
  using (true);

drop policy if exists "anon can read attendance" on public.attendance;
create policy "anon can read attendance"
  on public.attendance for select
  to anon
  using (true);

drop policy if exists "anon can insert attendance" on public.attendance;
create policy "anon can insert attendance"
  on public.attendance for insert
  to anon
  with check (true);

drop policy if exists "anon can update attendance" on public.attendance;
create policy "anon can update attendance"
  on public.attendance for update
  to anon
  using (true)
  with check (true);

drop policy if exists "anon can delete attendance" on public.attendance;
create policy "anon can delete attendance"
  on public.attendance for delete
  to anon
  using (true);
