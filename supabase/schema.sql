-- Rijal Al-Fajr attendance schema
--
-- Security note: the policies below allow the `anon` role to read and write
-- the data, because the app has no login. Anyone who has the app URL can edit
-- the data. A simple PIN gate or Supabase Auth can be added later if needed.

create table members (
  id bigint generated always as identity primary key,
  name text not null,
  sort_order int not null,
  active boolean not null default true,
  reward_claimed boolean not null default false,
  created_at timestamptz not null default now()
);

-- Existing databases:
-- alter table members add column if not exists reward_claimed boolean not null default false;

create table attendance (
  member_id bigint not null references members(id) on delete cascade,
  date date not null,
  present boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (member_id, date)
);

create index attendance_date_idx on attendance (date);

-- Required so the app receives live attendance updates on other devices.
alter publication supabase_realtime add table attendance;

alter table members enable row level security;
alter table attendance enable row level security;

create policy "anon can read members"
  on members for select
  to anon
  using (true);

create policy "anon can insert members"
  on members for insert
  to anon
  with check (true);

create policy "anon can update members"
  on members for update
  to anon
  using (true)
  with check (true);

create policy "anon can delete members"
  on members for delete
  to anon
  using (true);

create policy "anon can read attendance"
  on attendance for select
  to anon
  using (true);

create policy "anon can insert attendance"
  on attendance for insert
  to anon
  with check (true);

create policy "anon can update attendance"
  on attendance for update
  to anon
  using (true)
  with check (true);

create policy "anon can delete attendance"
  on attendance for delete
  to anon
  using (true);
