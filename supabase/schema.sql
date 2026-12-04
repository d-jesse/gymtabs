-- GymTabs backend schema. Paste into the Supabase SQL editor and run once.
-- Safe to re-run.

create table if not exists public.records (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  kind text not null check (kind in ('gym', 'template', 'workout', 'exercise')),
  data jsonb not null,
  deleted boolean not null default false,
  -- when the client last edited the record; used for last-write-wins
  client_updated_at timestamptz not null,
  -- server clock; clients use it as an incremental-pull cursor
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists records_user_updated_idx on public.records (user_id, updated_at);

alter table public.records enable row level security;

drop policy if exists "records are private to their owner" on public.records;
create policy "records are private to their owner" on public.records
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Stamp the server time on every write, and refuse to let a stale device
-- overwrite a newer edit made on another device.
create or replace function public.records_before_write()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'UPDATE' and new.client_updated_at < old.client_updated_at then
    return null; -- keep the newer row
  end if;
  new.updated_at := clock_timestamp();
  return new;
end;
$$;

drop trigger if exists records_before_write on public.records;
create trigger records_before_write
  before insert or update on public.records
  for each row execute function public.records_before_write();

-- In-app account deletion (App Store guideline 5.1.1(v)).
-- Deleting the auth user cascades to every row in public.records.
create or replace function public.delete_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
