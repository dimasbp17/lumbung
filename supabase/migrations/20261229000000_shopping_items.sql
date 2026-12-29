-- =============================================================================
-- Lumbung: shopping list shared by the household.
--
-- One list per household. Items are only a checklist: they never touch wallet
-- balances, budgets or reports. They are left out of the activity log on
-- purpose, because ticking items in the store would bury the money changes.
-- =============================================================================

create table public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default public.household_id() references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 80),
  -- Free text, e.g. "2 kg" or "1 dus"
  quantity text check (quantity is null or length(trim(quantity)) between 1 and 30),
  -- Rupiah for the whole line, not per unit
  price bigint check (price is null or price > 0),
  is_checked boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index shopping_items_user_idx on public.shopping_items (user_id, created_at);

create trigger shopping_items_updated_at
  before update on public.shopping_items
  for each row execute function public.set_updated_at();

alter table public.shopping_items enable row level security;

create policy "household shopping items" on public.shopping_items
  for all to authenticated
  using (user_id = (select public.household_id()))
  with check (user_id = (select public.household_id()));

revoke all on public.shopping_items from anon;
grant select, insert, update, delete on public.shopping_items to authenticated;

-- -----------------------------------------------------------------------------
-- Backups: the new table. Same function as phase 5, extended.
-- -----------------------------------------------------------------------------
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
    delete from public.shopping_items where user_id = v_user;
    delete from public.asset_values where user_id = v_user;
    delete from public.assets where user_id = v_user;
    delete from public.debt_payments where user_id = v_user;
    delete from public.debts where user_id = v_user;
    delete from public.savings_entries where user_id = v_user;
    delete from public.savings_goals where user_id = v_user;
    delete from public.budgets where user_id = v_user;
    delete from public.balance_adjustments where user_id = v_user;
    delete from public.transactions where user_id = v_user;
    delete from public.recurring_transactions where user_id = v_user;
    delete from public.loans where user_id = v_user;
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

    insert into public.loans
      (id, name, kind, lender, installment_amount, term_months, first_due_date, paid_before,
       wallet_id, category_id, note, created_at)
    select (v_map ->> (e ->> 'id'))::uuid, e ->> 'name', (e ->> 'kind')::public.loan_kind,
           e ->> 'lender', (e ->> 'installment_amount')::bigint, (e ->> 'term_months')::smallint,
           (e ->> 'first_due_date')::date, coalesce((e ->> 'paid_before')::smallint, 0),
           (v_map ->> (e ->> 'wallet_id'))::uuid, (v_map ->> (e ->> 'category_id'))::uuid,
           e ->> 'note', coalesce((e ->> 'created_at')::timestamptz, now())
      from jsonb_array_elements(coalesce(v_tables -> 'loans', '[]')) e;

    insert into public.recurring_transactions
      (id, name, type, amount, category_id, wallet_id, to_wallet_id, note, frequency,
       interval_count, start_date, next_date, end_date, is_active, loan_id, created_at)
    select coalesce((v_map ->> (e ->> 'id'))::uuid, gen_random_uuid()), e ->> 'name',
           (e ->> 'type')::public.transaction_type, (e ->> 'amount')::bigint,
           (v_map ->> (e ->> 'category_id'))::uuid, (v_map ->> (e ->> 'wallet_id'))::uuid,
           (v_map ->> (e ->> 'to_wallet_id'))::uuid, e ->> 'note',
           (e ->> 'frequency')::public.recurrence_frequency,
           coalesce((e ->> 'interval_count')::smallint, 1),
           (e ->> 'start_date')::date, (e ->> 'next_date')::date, (e ->> 'end_date')::date,
           coalesce((e ->> 'is_active')::boolean, true),
           (v_map ->> (e ->> 'loan_id'))::uuid,
           coalesce((e ->> 'created_at')::timestamptz, now())
      from jsonb_array_elements(coalesce(v_tables -> 'recurring_transactions', '[]')) e;

    -- Loan payments move their bill to the next unpaid installment
    -- (transactions_sync_loan), which matches the saved next_date.
    insert into public.transactions
      (id, type, amount, date, category_id, wallet_id, to_wallet_id, note, recorded_by,
       receipt_path, split_id, loan_id, recurring_id, created_at)
    select (v_map ->> (e ->> 'id'))::uuid, (e ->> 'type')::public.transaction_type,
           (e ->> 'amount')::bigint, (e ->> 'date')::date,
           (v_map ->> (e ->> 'category_id'))::uuid, (v_map ->> (e ->> 'wallet_id'))::uuid,
           (v_map ->> (e ->> 'to_wallet_id'))::uuid, e ->> 'note',
           (v_map ->> (e ->> 'recorded_by'))::uuid,
           -- Photos are not inside the backup; keep a path only if it is in this household's folder.
           case when e ->> 'receipt_path' like v_user::text || '/%' then e ->> 'receipt_path' end,
           (e ->> 'split_id')::uuid,
           (v_map ->> (e ->> 'loan_id'))::uuid, (v_map ->> (e ->> 'recurring_id'))::uuid,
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

    insert into public.assets (id, name, kind, note, created_at)
    select (v_map ->> (e ->> 'id'))::uuid, e ->> 'name', (e ->> 'kind')::public.asset_kind,
           e ->> 'note', coalesce((e ->> 'created_at')::timestamptz, now())
      from jsonb_array_elements(coalesce(v_tables -> 'assets', '[]')) e;

    insert into public.asset_values (asset_id, value, date, created_at)
    select (v_map ->> (e ->> 'asset_id'))::uuid, (e ->> 'value')::bigint, (e ->> 'date')::date,
           coalesce((e ->> 'created_at')::timestamptz, now())
      from jsonb_array_elements(coalesce(v_tables -> 'asset_values', '[]')) e;

    insert into public.shopping_items (name, quantity, price, is_checked, created_at)
    select e ->> 'name', e ->> 'quantity', (e ->> 'price')::bigint,
           coalesce((e ->> 'is_checked')::boolean, false),
           coalesce((e ->> 'created_at')::timestamptz, now())
      from jsonb_array_elements(coalesce(v_tables -> 'shopping_items', '[]')) e;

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
