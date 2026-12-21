begin;

set local lock_timeout = '10s';
set local statement_timeout = '2min';

create schema if not exists dreamshop_private;
revoke all on schema dreamshop_private from public;

create table public.store_promotions (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('code', 'bundle')),
  label text not null check (length(btrim(label)) between 2 and 100),
  code text unique,
  percent integer not null check (percent between 1 and 100),
  product_ids uuid[] not null default '{}',
  enabled boolean not null default false,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  check (starts_at is null or ends_at is null or starts_at < ends_at),
  check (
    (kind = 'code' and code is not null and code ~ '^[A-Z0-9-]{6,32}$' and cardinality(product_ids) = 0)
    or (kind = 'bundle' and code is null and cardinality(product_ids) between 2 and 6
        and array_position(product_ids, null) is null)
  )
);

alter table public.store_promotions enable row level security;
revoke all on public.store_promotions from public, anon, authenticated;
grant select on public.store_promotions to anon;
grant select, insert, update on public.store_promotions to authenticated;

create policy public_active_bundles on public.store_promotions
for select to anon, authenticated
using (kind = 'bundle' and enabled and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now()));

create policy admins_read_promotions on public.store_promotions
for select to authenticated using ((select public.is_admin()));

create policy admins_insert_promotions on public.store_promotions
for insert to authenticated with check ((select public.is_admin()));

create policy admins_update_promotions on public.store_promotions
for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- Notice that codes are never exposed through a public SELECT policy. This internal
-- calculation is accessible only to the two vetted checkout functions below.
create function dreamshop_private.store_order_quote(p_items jsonb, p_promotion_code text)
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

  if v_code <> '' then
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

revoke all on function dreamshop_private.store_order_quote(jsonb, text) from public, anon, authenticated;

create function public.quote_store_order(p_items jsonb, p_promotion_code text)
returns table (
  item_subtotal numeric,
  savings numeric,
  merchandise_total numeric,
  discount_source text,
  discount_label text
)
language sql
stable
security definer
set search_path = ''
as $$
  select * from dreamshop_private.store_order_quote(p_items, p_promotion_code)
$$;

revoke all on function public.quote_store_order(jsonb, text) from public, anon;
grant execute on function public.quote_store_order(jsonb, text) to authenticated;

-- Keep the existing checkout entry point working for old clients and for a
-- deployment without promotions enabled. The v2 checkout follows the same
-- reservation, idempotency, order-item snapshot, and outbox contracts.
create function public.create_order_with_promotions(
  p_items jsonb,
  p_customer_first_name text,
  p_customer_last_name text,
  p_customer_phone text,
  p_delivery_city text,
  p_delivery_method public.delivery_method,
  p_delivery_details text,
  p_establishment_name text,
  p_is_private_person boolean,
  p_payment_method public.payment_method,
  p_contact_for_clarification boolean,
  p_customer_note text,
  p_checkout_token uuid,
  p_promotion_code text,
  p_expected_total numeric
)
returns table (
  order_id uuid,
  order_number bigint,
  total numeric
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_order_id uuid;
  v_order_number bigint;
  v_subtotal numeric(12, 2);
  v_discount_amount numeric(12, 2) := 0;
  v_total numeric(12, 2);
  v_item_count integer;
  v_product_count integer;
begin
  if v_user_id is null then
    raise exception using
      errcode = '42501',
      message = 'Authentication is required';
  end if;

  if p_checkout_token is null then
    raise exception using
      errcode = '22023',
      message = 'Checkout token is required';
  end if;

  if p_payment_method = 'card_online' then
    raise exception using
      errcode = '0A000',
      message = 'Online card payments are unavailable';
  end if;

  select
    existing_order.id,
    existing_order.order_number,
    existing_order.total
  into v_order_id, v_order_number, v_total
  from public.orders as existing_order
  where existing_order.user_id = v_user_id
    and existing_order.checkout_token = p_checkout_token;

  if v_order_id is not null then
    return query
    select v_order_id, v_order_number, v_total;
    return;
  end if;

  if jsonb_typeof(p_items) is distinct from 'array' then
    raise exception using
      errcode = '22023',
      message = 'Order items are invalid';
  end if;

  if jsonb_array_length(p_items) not between 1 and 50 then
    raise exception using
      errcode = '22023',
      message = 'Order items are invalid';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_items) as item
    where jsonb_typeof(item) <> 'object'
      or coalesce(item ->> 'productId', '') !~
        '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$'
      or jsonb_typeof(item -> 'quantity') is distinct from 'number'
      or coalesce(item ->> 'quantity', '') !~ '^[0-9]{1,2}$'
      or coalesce(item ->> 'quantity', '') = '0'
  ) then
    raise exception using
      errcode = '22023',
      message = 'Order items are invalid';
  end if;

  select count(*), count(distinct (item ->> 'productId')::uuid)
  into v_item_count, v_product_count
  from jsonb_array_elements(p_items) as item;

  if v_item_count <> v_product_count then
    raise exception using
      errcode = '22023',
      message = 'Duplicate products are not allowed';
  end if;

  if length(btrim(coalesce(p_customer_first_name, ''))) not between 2 and 80
    or length(btrim(coalesce(p_customer_last_name, ''))) not between 2 and 80
    or btrim(coalesce(p_customer_phone, '')) !~ '^\+[0-9]{10,15}$'
    or length(btrim(coalesce(p_delivery_city, ''))) not between 2 and 120
    or length(btrim(coalesce(p_delivery_details, ''))) not between 2 and 500
    or length(btrim(coalesce(p_establishment_name, ''))) > 160
    or length(btrim(coalesce(p_customer_note, ''))) > 1000
  then
    raise exception using
      errcode = '22023',
      message = 'Order details are invalid';
  end if;

  -- Match the existing insertion trigger's lock order: order owner before stock.
  perform pg_advisory_xact_lock(hashtextextended(v_user_id::text, 0));

  -- Freeze current product prices until their order items have been captured.
  -- A stable lock order keeps simultaneous multi-product checkouts consistent.
  perform product.id
  from public.products product
  where product.id in (
    select (item ->> 'productId')::uuid from jsonb_array_elements(p_items) as item
  )
  order by product.id
  for update;

  -- Another request may have completed this token while these locks were pending.
  select existing_order.id, existing_order.order_number, existing_order.total
    into v_order_id, v_order_number, v_total
  from public.orders existing_order
  where existing_order.user_id = v_user_id and existing_order.checkout_token = p_checkout_token;

  if v_order_id is not null then
    return query select v_order_id, v_order_number, v_total;
    return;
  end if;

  select quote.item_subtotal, quote.savings, quote.merchandise_total
    into v_subtotal, v_discount_amount, v_total
  from dreamshop_private.store_order_quote(p_items, p_promotion_code) quote;

  if p_expected_total is distinct from v_total then
    raise exception using errcode = 'P0001', message = 'Checkout quote changed';
  end if;

  v_order_id := null;

  insert into public.orders as created_order (
    user_id,
    checkout_token,
    subtotal,
    discount_amount,
    delivery_amount,
    total,
    customer_first_name,
    customer_last_name,
    customer_phone,
    delivery_city,
    delivery_method,
    delivery_details,
    establishment_name,
    is_private_person,
    payment_method,
    contact_for_clarification,
    customer_note
  )
  values (
    v_user_id,
    p_checkout_token,
    v_subtotal,
    v_discount_amount,
    0,
    v_total,
    btrim(p_customer_first_name),
    btrim(p_customer_last_name),
    btrim(p_customer_phone),
    btrim(p_delivery_city),
    p_delivery_method,
    btrim(p_delivery_details),
    nullif(btrim(coalesce(p_establishment_name, '')), ''),
    coalesce(p_is_private_person, true),
    p_payment_method,
    coalesce(p_contact_for_clarification, false),
    nullif(btrim(coalesce(p_customer_note, '')), '')
  )
  on conflict (user_id, checkout_token)
    where checkout_token is not null
    do nothing
  returning
    created_order.id,
    created_order.order_number,
    created_order.total
  into v_order_id, v_order_number, v_total;

  if v_order_id is null then
    return query
    select
      existing_order.id,
      existing_order.order_number,
      existing_order.total
    from public.orders as existing_order
    where existing_order.user_id = v_user_id
      and existing_order.checkout_token = p_checkout_token;
    return;
  end if;

  insert into public.order_items (
    order_id,
    product_id,
    product_name,
    product_slug,
    product_image_object_key,
    unit_price,
    quantity
  )
  select
    v_order_id,
    product.id,
    product.name,
    product.slug,
    media.object_key,
    product.price,
    requested.quantity
  from (
    select
      (item ->> 'productId')::uuid as product_id,
      (item ->> 'quantity')::integer as quantity
    from jsonb_array_elements(p_items) as item
  ) as requested
  join public.products as product
    on product.id = requested.product_id
  left join lateral (
    select product_media.object_key
    from public.product_media
    where product_media.product_id = product.id
    order by
      case when product_media.kind = 'main' then 0 else 1 end,
      product_media.sort_order,
      product_media.id
    limit 1
  ) as media on true;

  insert into public.integration_outbox (
    event_type,
    aggregate_id,
    payload
  )
  values (
    'order.created',
    v_order_id,
    jsonb_build_object(
      'order_id', v_order_id,
      'order_number', v_order_number
    )
  );

  return query
  select v_order_id, v_order_number, v_total;
end;
$$;

revoke all on function public.create_order_with_promotions(
  jsonb,
  text,
  text,
  text,
  text,
  public.delivery_method,
  text,
  text,
  boolean,
  public.payment_method,
  boolean,
  text,
  uuid, text, numeric
) from public, anon;

grant execute on function public.create_order_with_promotions(
  jsonb,
  text,
  text,
  text,
  text,
  public.delivery_method,
  text,
  text,
  boolean,
  public.payment_method,
  boolean,
  text,
  uuid, text, numeric
) to authenticated;

commit;
