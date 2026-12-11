-- =============================================================================
-- Lumbung, Phase 4: separate logins in one family account, bill reminders.
--
-- A household is identified by the auth user id of the account that created
-- it (its owner). Every table's user_id column already holds that id, so the
-- data stays as it is: what changes is how a signed-in user is mapped to it.
--   * household_members: one row per login, pointing at its household
--   * public.household_id(): the household of the caller, used by RLS and as
--     the column default instead of auth.uid()
-- Other people join with an invite code; each login can be linked to a family
-- member profile, so "Dicatat oleh" and the activity log follow the login.
-- =============================================================================

create type public.household_role as enum ('owner', 'member');

create table public.household_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  household_id uuid not null references auth.users (id) on delete cascade,
  role public.household_role not null,
  -- The family member profile this login records as (optional).
  member_id uuid,
  created_at timestamptz not null default now(),
  constraint household_members_member_fk foreign key (member_id, household_id)
    references public.members (id, user_id) on delete set null (member_id),
  -- The owner's household is their own id; everyone else joined someone else's.
  constraint household_members_owner_role check ((role = 'owner') = (user_id = household_id))
);

create index household_members_household_idx on public.household_members (household_id);
-- A profile belongs to at most one login.
create unique index household_members_member_idx on public.household_members (household_id, member_id)
  where member_id is not null;

-- Every existing account owns its own household.
insert into public.household_members (user_id, household_id, role)
select id, id, 'owner' from auth.users
on conflict (user_id) do nothing;

-- The caller's household. Security definer so RLS policies can call it without
-- recursing into household_members' own policy.
create or replace function public.household_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select hm.household_id from public.household_members hm where hm.user_id = auth.uid()),
    auth.uid()
  )
$$;

revoke execute on function public.household_id() from public, anon;
grant execute on function public.household_id() to authenticated;

-- New accounts: defaults as before, plus their own household.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.setup_new_account(new.id);
  insert into public.household_members (user_id, household_id, role)
  values (new.id, new.id, 'owner')
  on conflict (user_id) do nothing;
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Rows belong to the household: column defaults and RLS
-- -----------------------------------------------------------------------------
alter table public.settings alter column user_id set default public.household_id();
alter table public.members alter column user_id set default public.household_id();
alter table public.wallets alter column user_id set default public.household_id();
alter table public.categories alter column user_id set default public.household_id();
alter table public.transactions alter column user_id set default public.household_id();
alter table public.budgets alter column user_id set default public.household_id();
alter table public.savings_goals alter column user_id set default public.household_id();
alter table public.savings_entries alter column user_id set default public.household_id();
alter table public.recurring_transactions alter column user_id set default public.household_id();
alter table public.debts alter column user_id set default public.household_id();
alter table public.debt_payments alter column user_id set default public.household_id();
alter table public.balance_adjustments alter column user_id set default public.household_id();
alter table public.activity_log alter column user_id set default public.household_id();

drop policy "own settings" on public.settings;
drop policy "own members" on public.members;
drop policy "own wallets" on public.wallets;
drop policy "own categories" on public.categories;
drop policy "own transactions" on public.transactions;
drop policy "own budgets" on public.budgets;
drop policy "own savings goals" on public.savings_goals;
drop policy "own savings entries" on public.savings_entries;
drop policy "own recurring transactions" on public.recurring_transactions;
drop policy "own debts" on public.debts;
drop policy "own debt payments" on public.debt_payments;
drop policy "own balance adjustments" on public.balance_adjustments;
drop policy "own activity: read" on public.activity_log;
drop policy "own activity: restore entry" on public.activity_log;

create policy "household settings" on public.settings
  for all to authenticated
  using (user_id = (select public.household_id()))
  with check (user_id = (select public.household_id()));
create policy "household members" on public.members
  for all to authenticated
  using (user_id = (select public.household_id()))
  with check (user_id = (select public.household_id()));
create policy "household wallets" on public.wallets
  for all to authenticated
  using (user_id = (select public.household_id()))
  with check (user_id = (select public.household_id()));
create policy "household categories" on public.categories
  for all to authenticated
  using (user_id = (select public.household_id()))
  with check (user_id = (select public.household_id()));
create policy "household transactions" on public.transactions
  for all to authenticated
  using (user_id = (select public.household_id()))
  with check (user_id = (select public.household_id()));
create policy "household budgets" on public.budgets
  for all to authenticated
  using (user_id = (select public.household_id()))
  with check (user_id = (select public.household_id()));
create policy "household savings goals" on public.savings_goals
  for all to authenticated
  using (user_id = (select public.household_id()))
  with check (user_id = (select public.household_id()));
create policy "household savings entries" on public.savings_entries
  for all to authenticated
  using (user_id = (select public.household_id()))
  with check (user_id = (select public.household_id()));
create policy "household recurring transactions" on public.recurring_transactions
  for all to authenticated
  using (user_id = (select public.household_id()))
  with check (user_id = (select public.household_id()));
create policy "household debts" on public.debts
  for all to authenticated
  using (user_id = (select public.household_id()))
  with check (user_id = (select public.household_id()));
create policy "household debt payments" on public.debt_payments
  for all to authenticated
  using (user_id = (select public.household_id()))
  with check (user_id = (select public.household_id()));
create policy "household balance adjustments" on public.balance_adjustments
  for all to authenticated
  using (user_id = (select public.household_id()))
  with check (user_id = (select public.household_id()));
create policy "household activity: read" on public.activity_log
  for select to authenticated
  using (user_id = (select public.household_id()));
create policy "household activity: restore entry" on public.activity_log
  for insert to authenticated
  with check (user_id = (select public.household_id()) and action = 'restore');

-- Receipt photos: the household's folder.
drop policy "own receipts: read" on storage.objects;
drop policy "own receipts: upload" on storage.objects;
drop policy "own receipts: delete" on storage.objects;

create policy "household receipts: read" on storage.objects
  for select to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select public.household_id())::text);
create policy "household receipts: upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select public.household_id())::text);
create policy "household receipts: delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select public.household_id())::text);

-- Logins of a household can see each other's rows; changes go through the
-- functions below.
alter table public.household_members enable row level security;

create policy "household logins: read" on public.household_members
  for select to authenticated
  using (household_id = (select public.household_id()));

revoke all on public.household_members from anon, authenticated;
grant select on public.household_members to authenticated;

-- -----------------------------------------------------------------------------
-- Activity log: the login's linked profile wins over the device header
-- -----------------------------------------------------------------------------
alter table public.activity_log
  add column actor_id uuid default auth.uid() references auth.users (id) on delete set null;

create or replace function public.log_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ignored constant text[] := array['user_id', 'created_at', 'updated_at'];
  v_old jsonb;
  v_new jsonb;
  v_user uuid;
  v_header text;
  v_member uuid;
  v_member_name text;
begin
  -- Changes made by other triggers or by foreign key actions (cascading
  -- deletes, "set null" when a member is deleted) are part of the change that
  -- caused them, so they are not logged separately. Neither is a restore.
  if pg_trigger_depth() > 1
     or coalesce(current_setting('lumbung.skip_activity', true), '') = 'on' then
    return null;
  end if;

  if tg_op <> 'INSERT' then v_old := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then v_new := to_jsonb(new); end if;
  v_user := coalesce(v_new ->> 'user_id', v_old ->> 'user_id')::uuid;
  v_old := v_old - v_ignored;
  v_new := v_new - v_ignored;

  if tg_op = 'UPDATE' then
    if v_old = v_new then
      return null;
    end if;
    -- Recording or skipping a bill only moves next_date on; the recorded
    -- transaction is logged on its own.
    if tg_table_name = 'recurring_transactions'
       and (v_old - 'next_date') = (v_new - 'next_date') then
      return null;
    end if;
  end if;

  -- A login linked to a profile always records as that profile.
  select hm.member_id into v_member
    from public.household_members hm
    where hm.user_id = auth.uid() and hm.household_id = v_user;

  -- Otherwise the profile chosen on the device, sent by the app.
  if v_member is null then
    begin
      v_header := current_setting('request.headers', true)::jsonb ->> 'x-lumbung-member';
    exception when others then
      v_header := null;
    end;
    if v_header ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      v_member := v_header::uuid;
    end if;
  end if;

  -- Only a member of the same account counts. A member deleted by this very
  -- statement is no longer visible here, so it is not referenced.
  if v_member is not null then
    select m.id, m.name into v_member, v_member_name
      from public.members m
      where m.id = v_member and m.user_id = v_user;
  end if;

  insert into public.activity_log
    (user_id, member_id, member_name, action, entity, entity_id, old_data, new_data)
  values
    (v_user, v_member, v_member_name, lower(tg_op), tg_table_name,
     coalesce(v_new ->> 'id', v_old ->> 'id')::uuid, v_old, v_new);

  return null;
end;
$$;

-- -----------------------------------------------------------------------------
-- Restore: into the caller's household, and only by its owner
-- -----------------------------------------------------------------------------
create or replace function public.is_household_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.household_id() = auth.uid()
$$;

revoke execute on function public.is_household_owner() from public, anon;
grant execute on function public.is_household_owner() to authenticated;

create or replace function public.restore_backup(p_data jsonb, p_member_name text default null)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user uuid := public.household_id();
  v_tables jsonb;
  v_map jsonb;
  v_counts jsonb;
begin
  if auth.uid() is null then
    raise exception 'Silakan masuk terlebih dahulu.' using hint = 'user_message';
  end if;
  if not public.is_household_owner() then
    raise exception 'Hanya pemilik akun keluarga yang bisa memulihkan cadangan.' using hint = 'user_message';
  end if;
  if p_data is null
     or p_data ->> 'app' is distinct from 'lumbung'
     or p_data ->> 'version' is distinct from '1'
     or jsonb_typeof(p_data -> 'tables') is distinct from 'object' then
    raise exception 'File ini bukan cadangan Lumbung.' using hint = 'user_message';
  end if;
  v_tables := p_data -> 'tables';

  begin
    perform set_config('lumbung.skip_activity', 'on', true);

    -- old id → new id, for every row in every table
    select coalesce(jsonb_object_agg(ids.old_id, gen_random_uuid()), '{}'::jsonb)
      into v_map
      from (
        select e ->> 'id' as old_id
          from jsonb_each(v_tables) t,
               jsonb_array_elements(
                 case when jsonb_typeof(t.value) = 'array' then t.value else '[]'::jsonb end
               ) e
      ) ids
      where ids.old_id is not null;

    -- Children first, so restrict foreign keys never block a delete.
    delete from public.debt_payments where user_id = v_user;
    delete from public.debts where user_id = v_user;
    delete from public.savings_entries where user_id = v_user;
    delete from public.savings_goals where user_id = v_user;
    delete from public.recurring_transactions where user_id = v_user;
    delete from public.budgets where user_id = v_user;
    delete from public.balance_adjustments where user_id = v_user;
    delete from public.transactions where user_id = v_user;
    delete from public.categories where user_id = v_user;
    delete from public.wallets where user_id = v_user;
    delete from public.members where user_id = v_user;

    insert into public.members (id, name, color, created_at)
    select (v_map ->> (e ->> 'id'))::uuid, e ->> 'name', coalesce(e ->> 'color', '#0ea5e9'),
           coalesce((e ->> 'created_at')::timestamptz, now())
      from jsonb_array_elements(coalesce(v_tables -> 'members', '[]')) e;

    insert into public.wallets (id, name, type, icon, color, initial_balance, created_at)
    select (v_map ->> (e ->> 'id'))::uuid, e ->> 'name', (e ->> 'type')::public.wallet_type,
           coalesce(e ->> 'icon', 'wallet'), coalesce(e ->> 'color', '#16a34a'),
           coalesce((e ->> 'initial_balance')::bigint, 0),
           coalesce((e ->> 'created_at')::timestamptz, now())
      from jsonb_array_elements(coalesce(v_tables -> 'wallets', '[]')) e;

    insert into public.categories (id, name, type, icon, color, is_active, sort_order, created_at)
    select (v_map ->> (e ->> 'id'))::uuid, e ->> 'name', (e ->> 'type')::public.category_type,
           coalesce(e ->> 'icon', 'package'), coalesce(e ->> 'color', '#64748b'),
           coalesce((e ->> 'is_active')::boolean, true), coalesce((e ->> 'sort_order')::integer, 0),
           coalesce((e ->> 'created_at')::timestamptz, now())
      from jsonb_array_elements(coalesce(v_tables -> 'categories', '[]')) e;

    insert into public.transactions
      (id, type, amount, date, category_id, wallet_id, to_wallet_id, note, recorded_by,
       receipt_path, created_at)
    select (v_map ->> (e ->> 'id'))::uuid, (e ->> 'type')::public.transaction_type,
           (e ->> 'amount')::bigint, (e ->> 'date')::date,
           (v_map ->> (e ->> 'category_id'))::uuid, (v_map ->> (e ->> 'wallet_id'))::uuid,
           (v_map ->> (e ->> 'to_wallet_id'))::uuid, e ->> 'note',
           (v_map ->> (e ->> 'recorded_by'))::uuid,
           -- Photos are not inside the backup; keep a path only if it is in this household's folder.
           case when e ->> 'receipt_path' like v_user::text || '/%' then e ->> 'receipt_path' end,
           coalesce((e ->> 'created_at')::timestamptz, now())
      from jsonb_array_elements(coalesce(v_tables -> 'transactions', '[]')) e;

    insert into public.budgets (category_id, amount)
    select (v_map ->> (e ->> 'category_id'))::uuid, (e ->> 'amount')::bigint
      from jsonb_array_elements(coalesce(v_tables -> 'budgets', '[]')) e;

    insert into public.savings_goals
      (id, name, target_amount, target_date, icon, color, note, created_at)
    select (v_map ->> (e ->> 'id'))::uuid, e ->> 'name', (e ->> 'target_amount')::bigint,
           (e ->> 'target_date')::date, coalesce(e ->> 'icon', 'piggy-bank'),
           coalesce(e ->> 'color', '#0891b2'), e ->> 'note',
           coalesce((e ->> 'created_at')::timestamptz, now())
      from jsonb_array_elements(coalesce(v_tables -> 'savings_goals', '[]')) e;

    insert into public.savings_entries
      (goal_id, amount, date, wallet_id, note, recorded_by, created_at)
    select (v_map ->> (e ->> 'goal_id'))::uuid, (e ->> 'amount')::bigint, (e ->> 'date')::date,
           (v_map ->> (e ->> 'wallet_id'))::uuid, e ->> 'note',
           (v_map ->> (e ->> 'recorded_by'))::uuid,
           coalesce((e ->> 'created_at')::timestamptz, now())
      from jsonb_array_elements(coalesce(v_tables -> 'savings_entries', '[]')) e;

    insert into public.recurring_transactions
      (name, type, amount, category_id, wallet_id, to_wallet_id, note, frequency,
       interval_count, start_date, next_date, end_date, is_active, created_at)
    select e ->> 'name', (e ->> 'type')::public.transaction_type, (e ->> 'amount')::bigint,
           (v_map ->> (e ->> 'category_id'))::uuid, (v_map ->> (e ->> 'wallet_id'))::uuid,
           (v_map ->> (e ->> 'to_wallet_id'))::uuid, e ->> 'note',
           (e ->> 'frequency')::public.recurrence_frequency,
           coalesce((e ->> 'interval_count')::smallint, 1),
           (e ->> 'start_date')::date, (e ->> 'next_date')::date, (e ->> 'end_date')::date,
           coalesce((e ->> 'is_active')::boolean, true),
           coalesce((e ->> 'created_at')::timestamptz, now())
      from jsonb_array_elements(coalesce(v_tables -> 'recurring_transactions', '[]')) e;

    insert into public.debts
      (id, direction, person_name, amount, date, due_date, wallet_id, note, created_at)
    select (v_map ->> (e ->> 'id'))::uuid, (e ->> 'direction')::public.debt_direction,
           e ->> 'person_name', (e ->> 'amount')::bigint, (e ->> 'date')::date,
           (e ->> 'due_date')::date, (v_map ->> (e ->> 'wallet_id'))::uuid, e ->> 'note',
           coalesce((e ->> 'created_at')::timestamptz, now())
      from jsonb_array_elements(coalesce(v_tables -> 'debts', '[]')) e;

    insert into public.debt_payments (debt_id, amount, date, wallet_id, note, created_at)
    select (v_map ->> (e ->> 'debt_id'))::uuid, (e ->> 'amount')::bigint, (e ->> 'date')::date,
           (v_map ->> (e ->> 'wallet_id'))::uuid, e ->> 'note',
           coalesce((e ->> 'created_at')::timestamptz, now())
      from jsonb_array_elements(coalesce(v_tables -> 'debt_payments', '[]')) e;

    insert into public.balance_adjustments (wallet_id, amount, date, note, recorded_by, created_at)
    select (v_map ->> (e ->> 'wallet_id'))::uuid, (e ->> 'amount')::bigint, (e ->> 'date')::date,
           e ->> 'note', (v_map ->> (e ->> 'recorded_by'))::uuid,
           coalesce((e ->> 'created_at')::timestamptz, now())
      from jsonb_array_elements(coalesce(v_tables -> 'balance_adjustments', '[]')) e;

    if jsonb_typeof(v_tables -> 'settings') = 'object' then
      update public.settings
        set period_start_day = coalesce(
          (v_tables -> 'settings' ->> 'period_start_day')::smallint, period_start_day)
        where user_id = v_user;
    end if;
  exception
    -- Bad casts, missing columns, broken references: the whole restore is
    -- rolled back, and the reason is kept in the detail for debugging.
    when others then
      raise exception 'Cadangan tidak bisa dipulihkan karena isinya tidak lengkap atau rusak. Data Anda tidak berubah.'
        using hint = 'user_message', detail = sqlerrm;
  end;

  v_counts := jsonb_build_object(
    'transactions', jsonb_array_length(coalesce(v_tables -> 'transactions', '[]')),
    'wallets', jsonb_array_length(coalesce(v_tables -> 'wallets', '[]')),
    'categories', jsonb_array_length(coalesce(v_tables -> 'categories', '[]'))
  );

  insert into public.activity_log (member_name, action, entity, new_data)
  values (
    nullif(trim(p_member_name), ''), 'restore', 'backup',
    v_counts || jsonb_build_object('exported_at', p_data ->> 'exported_at')
  );

  return v_counts;
end;
$$;

-- -----------------------------------------------------------------------------
-- Invites
-- -----------------------------------------------------------------------------
create table public.household_invites (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references auth.users (id) on delete cascade,
  code text not null unique,
  -- Profile the new login will record as (optional).
  member_id uuid,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  used_by uuid references auth.users (id) on delete set null,
  used_at timestamptz,
  constraint household_invites_member_fk foreign key (member_id, household_id)
    references public.members (id, user_id) on delete set null (member_id)
);

create index household_invites_household_idx on public.household_invites (household_id);

alter table public.household_invites enable row level security;

-- The owner sees and can withdraw the household's invites; creating and
-- accepting go through the functions below.
create policy "household invites: owner reads" on public.household_invites
  for select to authenticated
  using (household_id = (select auth.uid()) and (select public.is_household_owner()));
create policy "household invites: owner deletes" on public.household_invites
  for delete to authenticated
  using (household_id = (select auth.uid()) and (select public.is_household_owner()));

revoke all on public.household_invites from anon, authenticated;
grant select, delete on public.household_invites to authenticated;

create or replace function public.create_household_invite(p_member_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_household uuid := auth.uid();
  v_code text;
  v_expires timestamptz;
begin
  if v_household is null or not public.is_household_owner() then
    raise exception 'Hanya pemilik akun keluarga yang bisa mengundang.' using hint = 'user_message';
  end if;
  if p_member_id is not null then
    if not exists (select 1 from public.members m where m.id = p_member_id and m.user_id = v_household) then
      raise exception 'Profil tidak ditemukan.' using hint = 'user_message';
    end if;
    if exists (select 1 from public.household_members hm
               where hm.household_id = v_household and hm.member_id = p_member_id) then
      raise exception 'Profil ini sudah dipakai login lain.' using hint = 'user_message';
    end if;
  end if;

  -- 10 characters from 0-9 and A-F, easy to read out or type.
  v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  insert into public.household_invites (household_id, code, member_id, created_by)
  values (v_household, v_code, p_member_id, auth.uid())
  returning expires_at into v_expires;

  return jsonb_build_object('code', v_code, 'expires_at', v_expires);
end;
$$;

-- What the invite page shows before joining: the household's profiles and the
-- profile the invite is for. Null when the code is unknown, used, or expired.
create or replace function public.get_household_invite(p_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_invite public.household_invites;
begin
  if auth.uid() is null then
    return null;
  end if;
  select * into v_invite from public.household_invites i
    where i.code = upper(trim(p_code)) and i.used_at is null and i.expires_at > now();
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'member_name', (select m.name from public.members m where m.id = v_invite.member_id),
    'members', (select coalesce(jsonb_agg(m.name order by m.created_at), '[]'::jsonb)
                  from public.members m where m.user_id = v_invite.household_id),
    'own_household', v_invite.household_id = auth.uid()
  );
end;
$$;

create or replace function public.accept_household_invite(p_code text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_invite public.household_invites;
  v_current public.household_members;
  v_member uuid;
begin
  if v_me is null then
    raise exception 'Silakan masuk terlebih dahulu.' using hint = 'user_message';
  end if;

  select * into v_invite from public.household_invites i
    where i.code = upper(trim(p_code))
    for update;
  if not found or v_invite.used_at is not null or v_invite.expires_at <= now() then
    raise exception 'Kode undangan tidak berlaku. Minta kode baru kepada pemilik akun keluarga.'
      using hint = 'user_message';
  end if;
  if v_invite.household_id = v_me then
    raise exception 'Ini undangan dari akun Anda sendiri.' using hint = 'user_message';
  end if;

  select * into v_current from public.household_members hm where hm.user_id = v_me;
  if found and v_current.role = 'member' then
    raise exception 'Anda sudah bergabung dengan keluarga lain. Keluar dulu dari keluarga itu di Pengaturan.'
      using hint = 'user_message';
  end if;
  if exists (select 1 from public.household_members hm
             where hm.household_id = v_me and hm.user_id <> v_me) then
    raise exception 'Akun Anda sendiri sudah dipakai login lain. Keluarkan login itu dulu di Pengaturan.'
      using hint = 'user_message';
  end if;

  -- Link the profile unless another login took it in the meantime.
  v_member := v_invite.member_id;
  if v_member is not null and exists (
    select 1 from public.household_members hm
    where hm.household_id = v_invite.household_id and hm.member_id = v_member
  ) then
    v_member := null;
  end if;

  insert into public.household_members (user_id, household_id, role, member_id)
  values (v_me, v_invite.household_id, 'member', v_member)
  on conflict (user_id) do update
    set household_id = excluded.household_id, role = excluded.role,
        member_id = excluded.member_id, created_at = now();

  update public.household_invites set used_by = v_me, used_at = now() where id = v_invite.id;
end;
$$;

-- A login that joined goes back to its own (separate) account.
create or replace function public.leave_household()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.household_members
    set household_id = user_id, role = 'owner', member_id = null
    where user_id = auth.uid() and role = 'member';
  if not found then
    raise exception 'Pemilik akun keluarga tidak bisa keluar dari keluarganya sendiri.' using hint = 'user_message';
  end if;
end;
$$;

create or replace function public.remove_household_login(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_household_owner() then
    raise exception 'Hanya pemilik akun keluarga yang bisa mengeluarkan login.' using hint = 'user_message';
  end if;
  update public.household_members
    set household_id = user_id, role = 'owner', member_id = null
    where user_id = p_user_id and household_id = auth.uid() and role = 'member';
  if not found then
    raise exception 'Login ini tidak terdaftar di keluarga Anda.' using hint = 'user_message';
  end if;
end;
$$;

-- Links (or unlinks, with null) the caller's login to a profile of its household.
create or replace function public.set_my_member(p_member_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_household uuid := public.household_id();
begin
  if p_member_id is not null then
    if not exists (select 1 from public.members m where m.id = p_member_id and m.user_id = v_household) then
      raise exception 'Profil tidak ditemukan.' using hint = 'user_message';
    end if;
    if exists (select 1 from public.household_members hm
               where hm.household_id = v_household and hm.member_id = p_member_id
                 and hm.user_id <> auth.uid()) then
      raise exception 'Profil ini sudah dipakai login lain.' using hint = 'user_message';
    end if;
  end if;
  insert into public.household_members (user_id, household_id, role, member_id)
  values (auth.uid(), v_household, case when v_household = auth.uid() then 'owner' else 'member' end::public.household_role, p_member_id)
  on conflict (user_id) do update set member_id = excluded.member_id;
end;
$$;

-- The household's logins with their email (auth.users is not readable directly).
create or replace function public.household_logins()
returns table (user_id uuid, email text, role public.household_role, member_id uuid, joined_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select hm.user_id, u.email::text, hm.role, hm.member_id, hm.created_at
    from public.household_members hm
    join auth.users u on u.id = hm.user_id
    where hm.household_id = public.household_id()
    order by hm.role, hm.created_at
$$;

revoke execute on function public.create_household_invite(uuid) from public, anon;
revoke execute on function public.get_household_invite(text) from public, anon;
revoke execute on function public.accept_household_invite(text) from public, anon;
revoke execute on function public.leave_household() from public, anon;
revoke execute on function public.remove_household_login(uuid) from public, anon;
revoke execute on function public.set_my_member(uuid) from public, anon;
revoke execute on function public.household_logins() from public, anon;
grant execute on function public.create_household_invite(uuid) to authenticated;
grant execute on function public.get_household_invite(text) to authenticated;
grant execute on function public.accept_household_invite(text) to authenticated;
grant execute on function public.leave_household() to authenticated;
grant execute on function public.remove_household_login(uuid) to authenticated;
grant execute on function public.set_my_member(uuid) to authenticated;
grant execute on function public.household_logins() to authenticated;

-- -----------------------------------------------------------------------------
-- Bill reminders: push subscriptions per device
-- The bill-reminders edge function (service role) reads them; see the README.
-- -----------------------------------------------------------------------------
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint text not null unique check (length(endpoint) <= 1000),
  p256dh text not null check (length(p256dh) <= 200),
  auth text not null check (length(auth) <= 100),
  created_at timestamptz not null default now()
);

create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;

create policy "own push subscriptions" on public.push_subscriptions
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on public.push_subscriptions from anon, authenticated;
grant select, delete on public.push_subscriptions to authenticated;

-- One browser has one endpoint. When another account signs in on the same
-- browser and turns reminders on, the endpoint moves to that account.
create or replace function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Silakan masuk terlebih dahulu.' using hint = 'user_message';
  end if;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
end;
$$;

revoke execute on function public.save_push_subscription(text, text, text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text) to authenticated;
