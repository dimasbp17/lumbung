-- =============================================================================
-- Lumbung, Phase 5: split transactions, installment loans, assets (net worth)
-- and what the cash flow projection needs.
--
-- Conventions (as in earlier phases):
--   * amounts are BIGINT Rupiah; user_id is the household id (household_id())
--   * RLS on every table; composite (id, user_id) foreign keys keep references
--     inside one household
--   * errors meant for the user carry hint = 'user_message'
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Split transactions: one purchase spread over several categories.
-- Every part is an ordinary transaction row; the parts share a split_id. Wallet
-- balances, budgets and reports therefore need no change.
-- -----------------------------------------------------------------------------
alter table public.transactions
  add column split_id uuid,
  add constraint transactions_split_not_transfer check (split_id is null or type <> 'transfer');

create index transactions_split_idx on public.transactions (split_id) where split_id is not null;

-- -----------------------------------------------------------------------------
-- Installment loans (KPR, vehicle, credit card installments, paylater, ...)
-- -----------------------------------------------------------------------------
create type public.loan_kind as enum ('mortgage', 'vehicle', 'credit_card', 'paylater', 'personal', 'other');

create table public.loans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default public.household_id() references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 60),
  kind public.loan_kind not null default 'other',
  lender text check (lender is null or length(trim(lender)) between 1 and 60),
  installment_amount bigint not null check (installment_amount > 0),
  term_months smallint not null check (term_months between 1 and 360),
  -- Due date of installment no. 1; the others fall on the same day of later months.
  first_due_date date not null,
  -- Installments paid before the loan was recorded in Lumbung.
  paid_before smallint not null default 0 check (paid_before >= 0),
  -- Installments are paid from this wallet and recorded under this category.
  wallet_id uuid not null,
  category_id uuid not null,
  note text check (note is null or length(note) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  constraint loans_paid_before_within_term check (paid_before <= term_months),
  constraint loans_wallet_fk foreign key (wallet_id, user_id)
    references public.wallets (id, user_id) on delete restrict,
  constraint loans_category_fk foreign key (category_id, user_id)
    references public.categories (id, user_id) on delete restrict
);

create index loans_user_idx on public.loans (user_id);
create index loans_wallet_idx on public.loans (wallet_id);
create index loans_category_idx on public.loans (category_id);

create trigger loans_updated_at
  before update on public.loans
  for each row execute function public.set_updated_at();

create or replace function public.check_loan_category_type()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select c.type from public.categories c where c.id = new.category_id) <> 'expense' then
    raise exception 'Cicilan hanya bisa dicatat dengan kategori pengeluaran.'
      using errcode = 'check_violation', hint = 'user_message';
  end if;
  return new;
end;
$$;

create trigger loans_check_category_type
  before insert or update on public.loans
  for each row execute function public.check_loan_category_type();

-- A loan payment is an expense transaction pointing at the loan.
alter table public.transactions
  add column loan_id uuid,
  add constraint transactions_loan_fk foreign key (loan_id, user_id)
    references public.loans (id, user_id) on delete set null (loan_id),
  add constraint transactions_loan_is_expense check (loan_id is null or type = 'expense');

create index transactions_loan_idx on public.transactions (loan_id) where loan_id is not null;

-- Every loan has exactly one bill, so reminders, "Tagihan terdekat" and the
-- push notifications cover installments without extra code.
alter table public.recurring_transactions
  add column loan_id uuid,
  add constraint recurring_transactions_id_user_key unique (id, user_id),
  add constraint recurring_loan_fk foreign key (loan_id, user_id)
    references public.loans (id, user_id) on delete cascade;

create unique index recurring_loan_idx on public.recurring_transactions (loan_id) where loan_id is not null;

-- The bill a transaction was recorded from. The cash flow projection leaves
-- these out of the average daily spending, since bills are projected on their
-- own dates.
alter table public.transactions
  add column recurring_id uuid,
  add constraint transactions_recurring_fk foreign key (recurring_id, user_id)
    references public.recurring_transactions (id, user_id) on delete set null (recurring_id);

create index transactions_recurring_idx on public.transactions (recurring_id) where recurring_id is not null;

-- Earlier versions did not store the link. A recorded bill copied its note (or
-- else its name) into the transaction, so match on that, plus type, category
-- and wallet. When two bills match, either one is fine: only "came from a
-- bill" matters. Filling in the link is not a change anyone made, so it stays
-- out of the activity log.
select set_config('lumbung.skip_activity', 'on', false);

update public.transactions t
  set recurring_id = m.recurring_id
  from (
    select distinct on (t2.id) t2.id as transaction_id, r.id as recurring_id
      from public.transactions t2
      join public.recurring_transactions r
        on r.user_id = t2.user_id
       and r.type = t2.type
       and r.category_id is not distinct from t2.category_id
       and r.wallet_id = t2.wallet_id
       and t2.note = coalesce(nullif(trim(r.note), ''), r.name)
      order by t2.id, r.created_at
  ) m
  where t.id = m.transaction_id;

select set_config('lumbung.skip_activity', 'off', false);

-- Points the loan's bill at the first unpaid installment.
create or replace function public.sync_loan_schedule(p_loan_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  l public.loans;
  v_paid integer;
begin
  select * into l from public.loans where id = p_loan_id;
  if not found then
    return;
  end if;
  select l.paid_before + count(*) into v_paid from public.transactions t where t.loan_id = p_loan_id;

  update public.recurring_transactions
    set next_date = (l.first_due_date + make_interval(months => least(v_paid, l.term_months)))::date
    where loan_id = p_loan_id;
end;
$$;

create or replace function public.transactions_sync_loan()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op <> 'INSERT' and old.loan_id is not null then
    perform public.sync_loan_schedule(old.loan_id);
  end if;
  if tg_op <> 'DELETE' and new.loan_id is not null
     and (tg_op = 'INSERT' or new.loan_id is distinct from old.loan_id) then
    perform public.sync_loan_schedule(new.loan_id);
  end if;
  return null;
end;
$$;

create trigger transactions_sync_loan
  after insert or delete or update of loan_id on public.transactions
  for each row execute function public.transactions_sync_loan();

-- Creates or updates a loan together with its bill.
create or replace function public.save_loan(p_id uuid, p_loan jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  l public.loans;
begin
  if p_id is null then
    insert into public.loans
      (name, kind, lender, installment_amount, term_months, first_due_date, paid_before,
       wallet_id, category_id, note)
    values
      (trim(p_loan ->> 'name'), (p_loan ->> 'kind')::public.loan_kind,
       nullif(trim(p_loan ->> 'lender'), ''), (p_loan ->> 'installment_amount')::bigint,
       (p_loan ->> 'term_months')::smallint, (p_loan ->> 'first_due_date')::date,
       coalesce((p_loan ->> 'paid_before')::smallint, 0), (p_loan ->> 'wallet_id')::uuid,
       (p_loan ->> 'category_id')::uuid, nullif(trim(p_loan ->> 'note'), ''))
    returning * into l;
  else
    update public.loans set
      name = trim(p_loan ->> 'name'),
      kind = (p_loan ->> 'kind')::public.loan_kind,
      lender = nullif(trim(p_loan ->> 'lender'), ''),
      installment_amount = (p_loan ->> 'installment_amount')::bigint,
      term_months = (p_loan ->> 'term_months')::smallint,
      first_due_date = (p_loan ->> 'first_due_date')::date,
      paid_before = coalesce((p_loan ->> 'paid_before')::smallint, 0),
      wallet_id = (p_loan ->> 'wallet_id')::uuid,
      category_id = (p_loan ->> 'category_id')::uuid,
      note = nullif(trim(p_loan ->> 'note'), '')
    where id = p_id
    returning * into l;
    if not found then
      raise exception 'Cicilan tidak ditemukan.' using hint = 'user_message';
    end if;
  end if;

  insert into public.recurring_transactions
    (loan_id, name, type, amount, category_id, wallet_id, frequency, interval_count,
     start_date, next_date, end_date)
  values
    (l.id, l.name, 'expense', l.installment_amount, l.category_id, l.wallet_id, 'monthly', 1,
     l.first_due_date, l.first_due_date,
     (l.first_due_date + make_interval(months => l.term_months - 1))::date)
  on conflict (loan_id) where loan_id is not null do update set
    name = excluded.name,
    amount = excluded.amount,
    category_id = excluded.category_id,
    wallet_id = excluded.wallet_id,
    start_date = excluded.start_date,
    end_date = excluded.end_date,
    is_active = true;

  perform public.sync_loan_schedule(l.id);
  return l.id;
end;
$$;

create view public.loan_totals
with (security_invoker = true)
as
select
  l.id as loan_id,
  l.user_id,
  count(t.id)::integer as payments,
  coalesce(sum(t.amount), 0)::bigint as paid_amount
from public.loans l
left join public.transactions t on t.loan_id = l.id and t.user_id = l.user_id
group by l.id, l.user_id;

-- Recording a bill now also stores where the transaction came from. For a
-- loan's bill the schedule follows the payments (transactions_sync_loan), so
-- next_date is not moved here.
create or replace function public.record_recurring_transaction(
  p_id uuid,
  p_date date,
  p_amount bigint default null,
  p_recorded_by uuid default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  r public.recurring_transactions;
  v_id uuid;
begin
  select * into r from public.recurring_transactions where id = p_id for update;
  if not found then
    raise exception 'Tagihan tidak ditemukan.' using hint = 'user_message';
  end if;

  insert into public.transactions
    (type, amount, date, category_id, wallet_id, to_wallet_id, note, recorded_by,
     recurring_id, loan_id)
  values
    (r.type, coalesce(p_amount, r.amount), p_date, r.category_id, r.wallet_id,
     r.to_wallet_id, coalesce(nullif(trim(r.note), ''), r.name), p_recorded_by,
     r.id, r.loan_id)
  returning id into v_id;

  if r.loan_id is null then
    update public.recurring_transactions
      set next_date = public.next_recurrence_date(start_date, frequency, interval_count, next_date)
      where id = p_id;
  end if;

  return v_id;
end;
$$;

create or replace function public.skip_recurring_transaction(p_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if exists (select 1 from public.recurring_transactions where id = p_id and loan_id is not null) then
    raise exception 'Cicilan tidak bisa dilewati. Catat pembayarannya, atau ubah data cicilan di halaman Cicilan.'
      using hint = 'user_message';
  end if;
  update public.recurring_transactions
    set next_date = public.next_recurrence_date(start_date, frequency, interval_count, next_date)
    where id = p_id;
  if not found then
    raise exception 'Tagihan tidak ditemukan.' using hint = 'user_message';
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- Saving the parts of a split transaction in one go.
-- p_rows: every part as it should be stored, each with its id (the app picks
-- ids for new parts). Rows listed in p_old_ids but missing from p_rows are
-- deleted. Sending the same call twice changes nothing the second time, so
-- the offline outbox can retry it safely.
-- -----------------------------------------------------------------------------
create or replace function public.save_transaction_group(p_old_ids uuid[], p_rows jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) = 0 then
    raise exception 'Transaksi tidak lengkap.' using hint = 'user_message';
  end if;

  delete from public.transactions
    where id = any(coalesce(p_old_ids, '{}'))
      and id not in (select (e ->> 'id')::uuid from jsonb_array_elements(p_rows) e);

  insert into public.transactions
    (id, type, amount, date, category_id, wallet_id, to_wallet_id, note, recorded_by,
     receipt_path, split_id)
  select (e ->> 'id')::uuid, (e ->> 'type')::public.transaction_type, (e ->> 'amount')::bigint,
         (e ->> 'date')::date, (e ->> 'category_id')::uuid, (e ->> 'wallet_id')::uuid,
         (e ->> 'to_wallet_id')::uuid, nullif(e ->> 'note', ''), (e ->> 'recorded_by')::uuid,
         nullif(e ->> 'receipt_path', ''), (e ->> 'split_id')::uuid
    from jsonb_array_elements(p_rows) e
  on conflict (id) do update set
    type = excluded.type,
    amount = excluded.amount,
    date = excluded.date,
    category_id = excluded.category_id,
    wallet_id = excluded.wallet_id,
    to_wallet_id = excluded.to_wallet_id,
    note = excluded.note,
    recorded_by = excluded.recorded_by,
    receipt_path = excluded.receipt_path,
    split_id = excluded.split_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Assets outside the wallets (gold, funds, property, ...) and their value over
-- time. The current value is the latest one recorded.
-- -----------------------------------------------------------------------------
create type public.asset_kind as enum ('gold', 'investment', 'stock', 'deposit', 'property', 'vehicle', 'other');

create table public.assets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default public.household_id() references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 60),
  kind public.asset_kind not null default 'other',
  note text check (note is null or length(note) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create index assets_user_idx on public.assets (user_id);

create trigger assets_updated_at
  before update on public.assets
  for each row execute function public.set_updated_at();

create table public.asset_values (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default public.household_id() references auth.users (id) on delete cascade,
  asset_id uuid not null,
  value bigint not null check (value >= 0),
  date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- One value per day; recording again on the same day replaces it.
  unique (asset_id, date),
  constraint asset_values_asset_fk foreign key (asset_id, user_id)
    references public.assets (id, user_id) on delete cascade
);

create index asset_values_asset_idx on public.asset_values (asset_id, date desc);

create trigger asset_values_updated_at
  before update on public.asset_values
  for each row execute function public.set_updated_at();

create view public.asset_current_values
with (security_invoker = true)
as
select distinct on (v.asset_id)
  v.asset_id, v.user_id, v.value, v.date
from public.asset_values v
order by v.asset_id, v.date desc;

-- Creates an asset together with its first value.
create or replace function public.create_asset(
  p_name text,
  p_kind public.asset_kind,
  p_note text,
  p_value bigint,
  p_date date
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into public.assets (name, kind, note)
  values (trim(p_name), p_kind, nullif(trim(p_note), ''))
  returning id into v_id;
  insert into public.asset_values (asset_id, value, date) values (v_id, p_value, p_date);
  return v_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Net worth at the end of each of the last p_months months (the current month
-- ends today, WIB). Each part is computed from the records dated up to then:
--   wallets      initial balances + every money movement into/out of wallets
--   savings      deposits − withdrawals of savings goals
--   assets       latest value of every asset
--   receivables  money lent and not yet repaid
--   payables     money borrowed and not yet repaid
--   loans        installments still to pay (installment × remaining count);
--                a loan counts from one month before its first due date
-- Net worth = wallets + savings + assets + receivables − payables − loans.
-- -----------------------------------------------------------------------------
create or replace function public.net_worth_history(p_months integer default 12)
returns table (
  month_end date,
  wallets bigint,
  savings bigint,
  assets bigint,
  receivables bigint,
  payables bigint,
  loans bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  with today as (
    select (now() at time zone 'Asia/Jakarta')::date as d
  ),
  months as (
    select least(
             (date_trunc('month', t.d::timestamp) - make_interval(months => g) + interval '1 month' - interval '1 day')::date,
             t.d
           ) as d
      from today t, generate_series(0, least(greatest(coalesce(p_months, 12), 1), 60) - 1) g
  )
  select
    m.d,
    (
      (select coalesce(sum(w.initial_balance), 0) from public.wallets w)
      + (select coalesce(sum(case t.type when 'income' then t.amount when 'expense' then -t.amount else 0 end), 0)
           from public.transactions t where t.date <= m.d)
      - (select coalesce(sum(e.amount), 0)
           from public.savings_entries e where e.wallet_id is not null and e.date <= m.d)
      + (select coalesce(sum(case when d.direction = 'payable' then d.amount else -d.amount end), 0)
           from public.debts d where d.wallet_id is not null and d.date <= m.d)
      + (select coalesce(sum(case when d.direction = 'payable' then -p.amount else p.amount end), 0)
           from public.debt_payments p join public.debts d on d.id = p.debt_id
           where p.wallet_id is not null and p.date <= m.d)
      + (select coalesce(sum(a.amount), 0) from public.balance_adjustments a where a.date <= m.d)
    )::bigint,
    (select coalesce(sum(e.amount), 0) from public.savings_entries e where e.date <= m.d)::bigint,
    (select coalesce(sum(x.value), 0)
       from (select distinct on (v.asset_id) v.value
               from public.asset_values v
               where v.date <= m.d
               order by v.asset_id, v.date desc) x)::bigint,
    (select coalesce(sum(greatest(d.amount - (select coalesce(sum(p.amount), 0)
                                                from public.debt_payments p
                                                where p.debt_id = d.id and p.date <= m.d), 0)), 0)
       from public.debts d where d.direction = 'receivable' and d.date <= m.d)::bigint,
    (select coalesce(sum(greatest(d.amount - (select coalesce(sum(p.amount), 0)
                                                from public.debt_payments p
                                                where p.debt_id = d.id and p.date <= m.d), 0)), 0)
       from public.debts d where d.direction = 'payable' and d.date <= m.d)::bigint,
    (select coalesce(sum(l.installment_amount * greatest(
              l.term_months
              -- installments paid before Lumbung whose due date had passed by then
              - (select count(*) from generate_series(0, l.paid_before - 1) k
                  where (l.first_due_date + make_interval(months => k))::date <= m.d)
              - (select count(*) from public.transactions t where t.loan_id = l.id and t.date <= m.d),
              0)), 0)
       from public.loans l
       where m.d >= (l.first_due_date - interval '1 month')::date)::bigint
  from months m
  order by m.d;
$$;

-- -----------------------------------------------------------------------------
-- Activity log for the new tables
-- -----------------------------------------------------------------------------
create trigger loans_log_activity
  after insert or update or delete on public.loans
  for each row execute function public.log_activity();
create trigger assets_log_activity
  after insert or update or delete on public.assets
  for each row execute function public.log_activity();
create trigger asset_values_log_activity
  after insert or update or delete on public.asset_values
  for each row execute function public.log_activity();

-- -----------------------------------------------------------------------------
-- Backups: the new tables and columns. Same function as phase 4, extended.
-- Bills now keep their id mapping, because transactions point at them.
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
-- Row level security & grants
-- -----------------------------------------------------------------------------
alter table public.loans enable row level security;
alter table public.assets enable row level security;
alter table public.asset_values enable row level security;

create policy "household loans" on public.loans
  for all to authenticated
  using (user_id = (select public.household_id()))
  with check (user_id = (select public.household_id()));
create policy "household assets" on public.assets
  for all to authenticated
  using (user_id = (select public.household_id()))
  with check (user_id = (select public.household_id()));
create policy "household asset values" on public.asset_values
  for all to authenticated
  using (user_id = (select public.household_id()))
  with check (user_id = (select public.household_id()));

revoke all on public.loans, public.assets, public.asset_values from anon;
revoke all on public.loan_totals, public.asset_current_values from anon;
grant select, insert, update, delete on public.loans, public.assets, public.asset_values to authenticated;
grant select on public.loan_totals, public.asset_current_values to authenticated;

-- sync_loan_schedule runs with the caller's rights from save_loan and the
-- transactions trigger, so the caller needs to be allowed to execute it.
revoke execute on function public.sync_loan_schedule(uuid) from public, anon;
revoke execute on function public.transactions_sync_loan() from public, anon, authenticated;
revoke execute on function public.save_loan(uuid, jsonb) from public, anon;
revoke execute on function public.save_transaction_group(uuid[], jsonb) from public, anon;
revoke execute on function public.create_asset(text, public.asset_kind, text, bigint, date) from public, anon;
revoke execute on function public.net_worth_history(integer) from public, anon;
revoke execute on function public.check_loan_category_type() from public, anon, authenticated;
grant execute on function public.sync_loan_schedule(uuid) to authenticated;
grant execute on function public.save_loan(uuid, jsonb) to authenticated;
grant execute on function public.save_transaction_group(uuid[], jsonb) to authenticated;
grant execute on function public.create_asset(text, public.asset_kind, text, bigint, date) to authenticated;
grant execute on function public.net_worth_history(integer) to authenticated;
