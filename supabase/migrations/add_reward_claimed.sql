alter table members
  add column if not exists reward_claimed boolean not null default false;
