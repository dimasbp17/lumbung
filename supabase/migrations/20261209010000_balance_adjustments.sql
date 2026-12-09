-- =============================================================================
-- Balance adjustments ("Cocokkan saldo")
--
-- Recorded balances drift from reality: small change nobody keeps, rounding,
-- fees nobody noted. A balance adjustment brings a wallet back to its real
-- balance. It lives in its own table so it changes the wallet balance only:
-- it is never counted as income, expense, budget usage, or in category charts.
-- =============================================================================

create table public.balance_adjustments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  wallet_id uuid not null,
  -- Real balance minus the recorded balance at that moment (never 0).
  amount bigint not null check (amount <> 0),
  date date not null,
  note text check (note is null or length(note) <= 200),
  recorded_by uuid,
  created_at timestamptz not null default now(),
  constraint balance_adjustments_wallet_fk foreign key (wallet_id, user_id)
    references public.wallets (id, user_id) on delete cascade,
  constraint balance_adjustments_recorded_by_fk foreign key (recorded_by, user_id)
    references public.members (id, user_id) on delete set null (recorded_by)
);

create index balance_adjustments_wallet_idx on public.balance_adjustments (wallet_id, created_at desc);
create index balance_adjustments_recorded_by_idx on public.balance_adjustments (recorded_by);

-- -----------------------------------------------------------------------------
-- Wallet balances: same as the phase 2 view, plus balance adjustments
-- -----------------------------------------------------------------------------
create or replace view public.wallet_balances
with (security_invoker = true)
as
with movements as (
  select t.wallet_id, t.user_id,
         case when t.type = 'income' then t.amount else -t.amount end as delta
    from public.transactions t
  union all
  select t.to_wallet_id, t.user_id, t.amount
    from public.transactions t
    where t.type = 'transfer'
  union all
  -- Deposit takes money out of the wallet; withdrawal puts it back.
  select e.wallet_id, e.user_id, -e.amount
    from public.savings_entries e
    where e.wallet_id is not null
  union all
  -- Borrowing brings money in; lending sends it out.
  select d.wallet_id, d.user_id,
         case when d.direction = 'payable' then d.amount else -d.amount end
    from public.debts d
    where d.wallet_id is not null
  union all
  -- Paying a debt sends money out; being repaid brings it in.
  select p.wallet_id, p.user_id,
         case when d.direction = 'payable' then -p.amount else p.amount end
    from public.debt_payments p
    join public.debts d on d.id = p.debt_id
    where p.wallet_id is not null
  union all
  -- Balance adjustments move the balance by their signed amount.
  select a.wallet_id, a.user_id, a.amount
    from public.balance_adjustments a
)
select
  w.id as wallet_id,
  w.user_id,
  (w.initial_balance + coalesce(sum(m.delta), 0))::bigint as balance
from public.wallets w
left join movements m on m.wallet_id = w.id and m.user_id = w.user_id
group by w.id, w.user_id, w.initial_balance;

-- -----------------------------------------------------------------------------
-- Reconcile: record whatever difference makes the wallet match p_actual_balance.
-- The difference is computed here, from the balance at this moment, so a stale
-- balance on the client cannot produce a wrong adjustment.
-- security invoker: RLS still decides which wallet the caller may touch.
-- -----------------------------------------------------------------------------
create or replace function public.reconcile_wallet_balance(
  p_wallet_id uuid,
  p_actual_balance bigint,
  p_date date,
  p_note text default null,
  p_recorded_by uuid default null
)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_balance bigint;
  v_diff bigint;
begin
  if p_actual_balance is null or p_date is null then
    raise exception 'Saldo sebenarnya dan tanggal wajib diisi.'
      using errcode = 'check_violation', hint = 'user_message';
  end if;

  -- Locks the wallet so two reconciliations of it cannot apply the same difference twice.
  perform 1 from public.wallets w where w.id = p_wallet_id for update;
  if not found then
    raise exception 'Dompet tidak ditemukan.' using hint = 'user_message';
  end if;

  select b.balance into v_balance from public.wallet_balances b where b.wallet_id = p_wallet_id;
  v_diff := p_actual_balance - coalesce(v_balance, 0);

  if v_diff <> 0 then
    insert into public.balance_adjustments (wallet_id, amount, date, note, recorded_by)
    values (p_wallet_id, v_diff, p_date, nullif(trim(p_note), ''), p_recorded_by);
  end if;

  return v_diff;
end;
$$;

-- -----------------------------------------------------------------------------
-- Row Level Security and Data API privileges
-- -----------------------------------------------------------------------------
alter table public.balance_adjustments enable row level security;

create policy "own balance adjustments" on public.balance_adjustments
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on public.balance_adjustments from anon, authenticated;
-- No update: a wrong adjustment is deleted (or reconciled again), never edited.
grant select, insert, delete on public.balance_adjustments to authenticated;

revoke execute on function public.reconcile_wallet_balance(uuid, bigint, date, text, uuid) from public, anon;
grant execute on function public.reconcile_wallet_balance(uuid, bigint, date, text, uuid) to authenticated;
