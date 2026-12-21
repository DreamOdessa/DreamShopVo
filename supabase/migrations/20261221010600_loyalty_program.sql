-- Optional non-monetary recognition. No order, payment, discount or balance changes.
create function public.is_valid_loyalty_tiers(p_tiers jsonb)
returns boolean
language plpgsql
immutable
strict
set search_path = ''
as $$
declare
  tier jsonb;
  previous_threshold integer := -1;
  threshold integer;
begin
  if jsonb_typeof(p_tiers) <> 'array' then
    return false;
  end if;
  if jsonb_array_length(p_tiers) > 4 then
    return false;
  end if;

  for tier in select value from pg_catalog.jsonb_array_elements(p_tiers)
  loop
    if jsonb_typeof(tier) <> 'object'
      or not (tier ?& array['name', 'orders', 'benefit'])
      or tier - array['name', 'orders', 'benefit'] <> '{}'::jsonb
      or jsonb_typeof(tier -> 'name') <> 'string'
      or jsonb_typeof(tier -> 'benefit') <> 'string'
      or jsonb_typeof(tier -> 'orders') <> 'number'
      or char_length(btrim(tier ->> 'name')) not between 1 and 60
      or char_length(btrim(tier ->> 'benefit')) not between 1 and 400
      or tier ->> 'orders' !~ '^(0|[1-9][0-9]{0,5})$' then
      return false;
    end if;

    threshold := (tier ->> 'orders')::integer;
    if threshold <= previous_threshold then
      return false;
    end if;
    previous_threshold := threshold;
  end loop;
  return true;
end;
$$;

revoke all on function public.is_valid_loyalty_tiers(jsonb) from public;
grant execute on function public.is_valid_loyalty_tiers(jsonb) to authenticated;

create table public.loyalty_program_settings (
  singleton boolean primary key default true check (singleton),
  enabled boolean not null default false,
  tiers jsonb not null default '[]'::jsonb check (public.is_valid_loyalty_tiers(tiers)),
  check (not enabled or jsonb_array_length(tiers) > 0)
);

insert into public.loyalty_program_settings default values;

alter table public.loyalty_program_settings enable row level security;
revoke all on public.loyalty_program_settings from public, anon, authenticated;
grant select on public.loyalty_program_settings to authenticated;
grant update (enabled, tiers) on public.loyalty_program_settings to authenticated;

create policy loyalty_program_read on public.loyalty_program_settings
  for select to authenticated
  using (enabled or (select public.is_admin()));

create policy loyalty_program_admin_update on public.loyalty_program_settings
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create index orders_loyalty_delivered_user_idx on public.orders (user_id)
  where status = 'delivered';
