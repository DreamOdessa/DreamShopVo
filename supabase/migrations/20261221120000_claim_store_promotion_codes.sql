begin;

set local lock_timeout = '10s';
set local statement_timeout = '2min';

-- Codes can be enabled independently. Bundles remain off until deliberately configured.
insert into public.site_settings (key, value, is_public)
values ('promotions.bundles_enabled', 'false'::jsonb, true)
on conflict (key) do nothing;

drop policy public_active_bundles on public.store_promotions;
create policy public_active_bundles on public.store_promotions
for select to anon, authenticated
using (
  kind = 'bundle' and enabled
  and (starts_at is null or starts_at <= now())
  and (ends_at is null or ends_at > now())
  and exists (
    select 1 from public.site_settings setting
    where setting.key = 'promotions.bundles_enabled'
      and setting.value = 'true'::jsonb
  )
);

-- Store the relationship, not a second copy of the redeemable code.
create table dreamshop_private.claimed_store_promotion_codes (
  user_id uuid not null references auth.users(id) on delete cascade,
  promotion_id uuid not null references public.store_promotions(id) on delete cascade,
  claimed_at timestamptz not null default now(),
  primary key (user_id, promotion_id)
);
create index claimed_store_promotion_codes_promotion_idx
  on dreamshop_private.claimed_store_promotion_codes (promotion_id);
alter table dreamshop_private.claimed_store_promotion_codes enable row level security;
revoke all on dreamshop_private.claimed_store_promotion_codes from public, anon, authenticated;

create table dreamshop_private.store_promotion_claim_limits (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_started_at timestamptz not null,
  attempts integer not null check (attempts between 1 and 21)
);
alter table dreamshop_private.store_promotion_claim_limits enable row level security;
revoke all on dreamshop_private.store_promotion_claim_limits from public, anon, authenticated;

create function public.claim_store_promo_code(p_code text)
returns table(label text, percent integer, ends_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_attempted_at timestamptz := clock_timestamp();
  v_attempts integer;
  v_code text;
  v_offer public.store_promotions%rowtype;
begin
  if v_user is null then
    raise exception using errcode = '42501', message = 'Authentication is required';
  end if;

  -- Account-scoped, atomic and bounded. An unavailable code returns no rows so
  -- failed attempts count, rather than rolling back the limiter with an exception.
  insert into dreamshop_private.store_promotion_claim_limits as claim_limit
    (user_id, window_started_at, attempts)
  values (v_user, v_attempted_at, 1)
  on conflict (user_id) do update
    set window_started_at = case
        when claim_limit.window_started_at <= excluded.window_started_at - interval '1 minute'
          then excluded.window_started_at else claim_limit.window_started_at end,
        attempts = case
        when claim_limit.window_started_at <= excluded.window_started_at - interval '1 minute'
          then 1 else least(21, claim_limit.attempts + 1) end
  returning claim_limit.attempts into v_attempts;

  if v_attempts > 20 or p_code is null or octet_length(p_code) > 128 then
    return;
  end if;
  v_code := upper(btrim(p_code));
  if v_code !~ '^[A-Z0-9-]{6,32}$' then
    return;
  end if;

  select offer.* into v_offer
  from public.store_promotions offer
  where offer.kind = 'code' and offer.code = v_code and offer.enabled
    and (offer.starts_at is null or offer.starts_at <= now())
    and (offer.ends_at is null or offer.ends_at > now());
  if not found then
    return;
  end if;

  insert into dreamshop_private.claimed_store_promotion_codes (user_id, promotion_id)
  values (v_user, v_offer.id)
  on conflict (user_id, promotion_id) do nothing;

  return query select v_offer.label, v_offer.percent, v_offer.ends_at;
end;
$$;

revoke all on function public.claim_store_promo_code(text) from public, anon, authenticated;
grant execute on function public.claim_store_promo_code(text) to authenticated;

create function public.get_claimed_store_promo_codes()
returns table(label text, percent integer, ends_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select offer.label, offer.percent, offer.ends_at
  from dreamshop_private.claimed_store_promotion_codes claimed
  join public.store_promotions offer on offer.id = claimed.promotion_id
  where claimed.user_id = (select auth.uid())
    and offer.kind = 'code' and offer.enabled
    and (offer.starts_at is null or offer.starts_at <= now())
    and (offer.ends_at is null or offer.ends_at > now())
  order by offer.percent desc, claimed.claimed_at, offer.id;
$$;

revoke all on function public.get_claimed_store_promo_codes() from public, anon, authenticated;
grant execute on function public.get_claimed_store_promo_codes() to authenticated;

create or replace function dreamshop_private.store_order_quote(p_items jsonb, p_promotion_code text)
returns table (
  item_subtotal numeric,
  savings numeric,
  merchandise_total numeric,
  discount_source text,
  discount_label text
)
language plpgsql
stable
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_ids uuid[];
  v_count integer;
  v_found integer;
  v_subtotal numeric;
  v_savings numeric;
  v_candidate numeric;
  v_kind text := 'none';
  v_label text;
  v_code text := upper(btrim(coalesce(p_promotion_code, '')));
  v_offer public.store_promotions%rowtype;
begin
  if v_user is null then
    raise exception using errcode = '42501', message = 'Authentication is required';
  end if;

  if jsonb_typeof(p_items) is distinct from 'array' then
    raise exception using errcode = '22023', message = 'Order items are invalid';
  end if;

  if jsonb_array_length(p_items) not between 1 and 50 or exists (
    select 1 from jsonb_array_elements(p_items) as item
    where jsonb_typeof(item) is distinct from 'object'
      or coalesce(item ->> 'productId', '') !~
         '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$'
      or jsonb_typeof(item -> 'quantity') is distinct from 'number'
      or coalesce(item ->> 'quantity', '') !~ '^[0-9]{1,2}$'
      or coalesce(item ->> 'quantity', '') = '0'
  ) then
    raise exception using errcode = '22023', message = 'Order items are invalid';
  end if;

  select array_agg(distinct (item ->> 'productId')::uuid), count(*)
  into v_ids, v_count
  from jsonb_array_elements(p_items) as item;

  if cardinality(v_ids) <> v_count then
    raise exception using errcode = '22023', message = 'Duplicate products are not allowed';
  end if;

  select sum(product.price * (item ->> 'quantity')::integer), count(*)
  into v_subtotal, v_found
  from jsonb_array_elements(p_items) as item
  join public.products product on product.id = (item ->> 'productId')::uuid
  join public.categories category on category.id = product.category_id
  where product.is_active and product.in_stock and category.is_active
    and (product.stock_quantity is null or product.stock_quantity >= (item ->> 'quantity')::integer);

  if v_found <> v_count then
    raise exception using errcode = 'P0001', message = 'One or more products are unavailable';
  end if;

  select round(v_subtotal * coalesce(profile.discount_percent, 0) / 100, 2)
  into v_savings from public.profiles profile where profile.id = v_user;
  v_savings := coalesce(v_savings, 0);
  if v_savings > 0 then
    v_kind := 'personal';
    v_label := 'Персональна знижка';
  end if;

  for v_offer in
    select * from public.store_promotions offer
    where offer.kind = 'bundle' and offer.enabled
      and exists (select 1 from public.site_settings setting
        where setting.key = 'promotions.bundles_enabled'
          and setting.value = 'true'::jsonb)
      and (offer.starts_at is null or offer.starts_at <= now())
      and (offer.ends_at is null or offer.ends_at > now())
      and offer.product_ids <@ v_ids
    order by offer.id
  loop
    -- A set qualifies once per order. Apply its rate to one of each named product,
    -- not to other cart lines; overlapping offers do not accumulate.
    select round(sum(product.price) * v_offer.percent / 100, 2)
    into v_candidate from public.products product where product.id = any(v_offer.product_ids);
    if v_candidate > v_savings then
      v_savings := v_candidate;
      v_kind := 'bundle';
      v_label := v_offer.label;
    end if;
  end loop;

  -- Account-linked codes never enter the browser checkout payload.
  select offer.* into v_offer
  from dreamshop_private.claimed_store_promotion_codes claimed
  join public.store_promotions offer on offer.id = claimed.promotion_id
  where claimed.user_id = v_user
    and offer.kind = 'code' and offer.enabled
    and (offer.starts_at is null or offer.starts_at <= now())
    and (offer.ends_at is null or offer.ends_at > now())
  order by offer.percent desc, claimed.claimed_at, offer.id
  limit 1;

  if found then
    v_candidate := round(v_subtotal * v_offer.percent / 100, 2);
    if v_candidate > v_savings then
      v_savings := v_candidate;
      v_kind := 'code';
      v_label := v_offer.label;
    end if;
  end if;

  if v_code <> '' then
    -- Typed checkout codes belong only to the legacy bundle rollout, not the
    -- account-coupon launch. New redemptions go through the claim limiter.
    if not exists (select 1 from public.site_settings setting
      where setting.key = 'promotions.bundles_enabled' and setting.value = 'true'::jsonb)
    then
      raise exception using errcode = 'P0001', message = 'Promotion code is unavailable';
    end if;
    if v_code !~ '^[A-Z0-9-]{6,32}$' then
      raise exception using errcode = 'P0001', message = 'Promotion code is unavailable';
    end if;
    select * into v_offer from public.store_promotions offer
    where offer.kind = 'code' and offer.code = v_code and offer.enabled
      and (offer.starts_at is null or offer.starts_at <= now())
      and (offer.ends_at is null or offer.ends_at > now());
    if not found then
      raise exception using errcode = 'P0001', message = 'Promotion code is unavailable';
    end if;
    v_candidate := round(v_subtotal * v_offer.percent / 100, 2);
    if v_candidate > v_savings then
      v_savings := v_candidate;
      v_kind := 'code';
      v_label := v_offer.label;
    end if;
  end if;

  return query select v_subtotal, v_savings, v_subtotal - v_savings, v_kind, v_label;
end;
$$;

-- Both quote_store_order and create_order_with_promotions use the same calculation.
revoke all on function dreamshop_private.store_order_quote(jsonb, text) from public, anon, authenticated;

commit;
