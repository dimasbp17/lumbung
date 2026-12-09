-- =============================================================================
-- Guard next_recurrence_date against unbounded loops.
--
-- The function is callable by any signed-in user through the Data API
-- (rpc/next_recurrence_date), because record_recurring_transaction and
-- skip_recurring_transaction run as security invoker and need it.
-- The interval_count check on recurring_transactions does not cover direct
-- calls: p_interval = 0 or a negative value never advances the date, and a
-- huge date range runs millions of iterations. Either one held a database
-- connection until statement_timeout.
--
-- Same signature, so existing grants and callers are unchanged.
-- =============================================================================

create or replace function public.next_recurrence_date(
  p_start date,
  p_frequency public.recurrence_frequency,
  p_interval integer,
  p_after date
)
returns date
language plpgsql
immutable
set search_path = ''
as $$
declare
  -- 5000 occurrences is about 96 years of weekly bills, far beyond real use.
  max_steps constant integer := 5000;
  k integer := 0;
  d date := p_start;
begin
  -- Same range as recurring_transactions.interval_count.
  if p_interval is null or p_interval < 1 or p_interval > 12 then
    raise exception 'Interval pengulangan tidak valid.'
      using errcode = 'check_violation', hint = 'user_message';
  end if;

  while d <= p_after loop
    k := k + 1;
    if k > max_steps then
      raise exception 'Rentang tanggal tagihan terlalu jauh.'
        using errcode = 'check_violation', hint = 'user_message';
    end if;
    d := case p_frequency
      when 'weekly' then p_start + k * 7 * p_interval
      when 'monthly' then (p_start + make_interval(months => k * p_interval))::date
      else (p_start + make_interval(years => k * p_interval))::date
    end;
  end loop;
  return d;
end;
$$;
