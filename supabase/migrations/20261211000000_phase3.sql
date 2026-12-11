-- =============================================================================
-- Lumbung — Phase 3: receipt photos, activity log, backup restore.
--
-- Reports, exports, backup downloads, and the PIN lock run in the app and need
-- no schema of their own.
--
-- Conventions (same as earlier migrations):
--   * user_id defaults to auth.uid(), RLS everywhere
--   * composite foreign keys (id, user_id) keep references inside one account
--   * errors meant for the user are raised with hint = 'user_message'
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Receipt photos
-- Files live in the private "receipts" bucket under "<user id>/<file>";
-- a transaction keeps the path of its photo.
-- -----------------------------------------------------------------------------
alter table public.transactions
  add column receipt_path text
    check (receipt_path is null or length(receipt_path) <= 300);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Each account reads and writes only its own folder.
create policy "own receipts: read" on storage.objects
  for select to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "own receipts: upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "own receipts: delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- -----------------------------------------------------------------------------
-- Activity log: who added, changed, or deleted what.
-- Rows are written by triggers. The app sends the member using the device in
-- the x-lumbung-member request header; the name is copied so the entry still
-- reads correctly after that member is renamed or deleted.
-- -----------------------------------------------------------------------------
create table public.activity_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  member_id uuid,
  member_name text,
  action text not null check (action in ('insert', 'update', 'delete', 'restore')),
  -- Table name of the changed row, or 'backup' for a restore.
  entity text not null check (length(entity) between 1 and 40),
  entity_id uuid,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now(),
  constraint activity_log_member_fk foreign key (member_id, user_id)
    references public.members (id, user_id) on delete set null (member_id)
);

create index activity_log_user_created_idx on public.activity_log (user_id, created_at desc);
create index activity_log_member_idx on public.activity_log (member_id);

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

  begin
    v_header := current_setting('request.headers', true)::jsonb ->> 'x-lumbung-member';
  exception when others then
    v_header := null;
  end;
  if v_header ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    -- Only a member of the same account counts. A member deleted by this very
    -- statement is no longer visible here, so it is not referenced.
    select m.id, m.name into v_member, v_member_name
      from public.members m
      where m.id = v_header::uuid and m.user_id = v_user;
  end if;

  insert into public.activity_log
    (user_id, member_id, member_name, action, entity, entity_id, old_data, new_data)
  values
    (v_user, v_member, v_member_name, lower(tg_op), tg_table_name,
     coalesce(v_new ->> 'id', v_old ->> 'id')::uuid, v_old, v_new);

  return null;
end;
$$;

revoke execute on function public.log_activity() from public, anon, authenticated;

create trigger transactions_log_activity
  after insert or update or delete on public.transactions
  for each row execute function public.log_activity();
create trigger wallets_log_activity
  after insert or update or delete on public.wallets
  for each row execute function public.log_activity();
create trigger categories_log_activity
  after insert or update or delete on public.categories
  for each row execute function public.log_activity();
create trigger members_log_activity
  after insert or update or delete on public.members
  for each row execute function public.log_activity();
create trigger settings_log_activity
  after update on public.settings
  for each row execute function public.log_activity();
create trigger budgets_log_activity
  after insert or update or delete on public.budgets
  for each row execute function public.log_activity();
create trigger savings_goals_log_activity
  after insert or update or delete on public.savings_goals
  for each row execute function public.log_activity();
create trigger savings_entries_log_activity
  after insert or update or delete on public.savings_entries
  for each row execute function public.log_activity();
create trigger recurring_transactions_log_activity
  after insert or update or delete on public.recurring_transactions
  for each row execute function public.log_activity();
create trigger debts_log_activity
  after insert or update or delete on public.debts
  for each row execute function public.log_activity();
create trigger debt_payments_log_activity
  after insert or update or delete on public.debt_payments
  for each row execute function public.log_activity();
create trigger balance_adjustments_log_activity
  after insert or update or delete on public.balance_adjustments
  for each row execute function public.log_activity();

alter table public.activity_log enable row level security;

create policy "own activity: read" on public.activity_log
  for select to authenticated
  using (user_id = (select auth.uid()));

-- The app writes one row itself: the restore entry (see restore_backup).
create policy "own activity: restore entry" on public.activity_log
  for insert to authenticated
  with check (user_id = (select auth.uid()) and action = 'restore');

revoke all on public.activity_log from anon, authenticated;
grant select, insert on public.activity_log to authenticated;

-- -----------------------------------------------------------------------------
-- Restore a backup made by the app (Pengaturan → Cadangan data).
-- Replaces ALL data of the signed-in account in one transaction: either the
-- whole backup is restored or nothing changes.
-- Every row gets a new id, so a backup can also be restored into another
-- account without clashing with the rows it came from.
-- security invoker: RLS still limits every statement to the caller's rows.
-- -----------------------------------------------------------------------------
create or replace function public.restore_backup(p_data jsonb, p_member_name text default null)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_tables jsonb;
  v_map jsonb;
  v_counts jsonb;
begin
  if v_user is null then
    raise exception 'Silakan masuk terlebih dahulu.' using hint = 'user_message';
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
           -- Photos are not inside the backup; keep a path only if it is in this account's folder.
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

revoke execute on function public.restore_backup(jsonb, text) from public, anon;
grant execute on function public.restore_backup(jsonb, text) to authenticated;
