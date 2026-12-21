-- Isolated tests of both order RPCs and the quote customers see. No permanent writes.
begin;

insert into auth.users (id, email, raw_app_meta_data) values
  ('d1000000-0000-4000-8000-000000000001','discount-smoke@example.test','{"role":"customer"}');
update public.profiles set discount_percent = 50 where id = 'd1000000-0000-4000-8000-000000000001';
insert into public.categories (id, name, slug, is_active)
values ('d1100000-0000-4000-8000-000000000001','Discount category','discount-test-category',true);
insert into public.products (id, category_id, name, slug, price, is_active, stock_quantity)
values
  ('d1200000-0000-4000-8000-000000000001','d1100000-0000-4000-8000-000000000001','Eligible','discount-test-eligible',0.05,true,20),
  ('d1200000-0000-4000-8000-000000000002','d1100000-0000-4000-8000-000000000001','Excluded','discount-test-excluded',100,true,20);
update public.products set exclude_from_discounts = true where id = 'd1200000-0000-4000-8000-000000000002';

insert into public.store_promotions (kind, label, code, percent, product_ids, enabled)
values
  ('code','Test code','EXCLUSIONS80',80,'{}',true),
  ('bundle','Includes an excluded product',null,100,
   '{d1200000-0000-4000-8000-000000000001,d1200000-0000-4000-8000-000000000002}',true);
update public.site_settings set value = 'true'::jsonb where key = 'promotions.bundles_enabled';

set local request.jwt.claim.sub = 'd1000000-0000-4000-8000-000000000001';
set local request.jwt.claims = '{"app_metadata":{"role":"customer"}}';
set local role authenticated;
do $$
declare
  eligible_id uuid := 'd1200000-0000-4000-8000-000000000001';
  mixed jsonb := '[{"productId":"d1200000-0000-4000-8000-000000000001","quantity":3},{"productId":"d1200000-0000-4000-8000-000000000002","quantity":1}]';
  blocked jsonb := '[{"productId":"d1200000-0000-4000-8000-000000000002","quantity":1}]';
  v2_token uuid := 'd1300000-0000-4000-8000-000000000001';
  legacy_token uuid := 'd1300000-0000-4000-8000-000000000002';
  result record;
  v2_order uuid;
begin
  -- A customer can see but cannot change a product's eligibility.
  update public.products set exclude_from_discounts = true where id = eligible_id;
  if exists (select 1 from public.products where id = eligible_id and exclude_from_discounts) then
    raise exception 'Customer changed the catalog discount exclusion';
  end if;

  select * into result from public.quote_store_order(mixed,'');
  if result.item_subtotal is distinct from 100.15 or result.savings is distinct from 0.06
    or result.merchandise_total is distinct from 100.09 or result.discount_source is distinct from 'personal'
  then
    raise exception 'Personal discount did not honor per-unit rounding or bundle exclusions: %', result;
  end if;

  select * into result from public.create_order(
    mixed,'Test','Buyer','+380501234567','Одеса','post_office','1A','',true,
    'cash_on_delivery',false,'',legacy_token);
  if result.total is distinct from 100.09 then
    raise exception 'Legacy order did not honor exclusions: %', result;
  end if;

  select * into result from public.quote_store_order(mixed,'EXCLUSIONS80');
  if result.savings is distinct from 0.12 or result.merchandise_total is distinct from 100.03
    or result.discount_source is distinct from 'code'
  then
    raise exception 'Legacy typed code did not honor exclusions: %', result;
  end if;

  perform public.claim_store_promo_code('EXCLUSIONS80');
  select * into result from public.quote_store_order(mixed,'');
  if result.savings is distinct from 0.12 or result.merchandise_total is distinct from 100.03
    or result.discount_source is distinct from 'code'
  then
    raise exception 'Claimed code stacked or did not honor exclusions: %', result;
  end if;

  select * into result from public.quote_store_order(blocked,'');
  if result.savings is distinct from 0 or result.merchandise_total is distinct from 100
    or result.discount_source is distinct from 'none'
  then
    raise exception 'Excluded-only cart was discounted: %', result;
  end if;

  begin
    perform public.create_order_with_promotions(
      mixed,'Test','Buyer','+380501234567','Одеса','post_office','1A','',true,
      'cash_on_delivery',false,'',v2_token,'',20.03);
    raise exception using errcode = 'ZX001', message = 'Incorrect stale quote was accepted';
  exception when raise_exception then
    if sqlerrm is distinct from 'Checkout quote changed' then raise; end if;
  end;

  select * into result from public.create_order_with_promotions(
    mixed,'Test','Buyer','+380501234567','Одеса','post_office','1A','',true,
    'cash_on_delivery',false,'',v2_token,'',100.03);
  v2_order := result.order_id;
  if v2_order is null or result.total is distinct from 100.03 then
    raise exception 'V2 order did not honor exclusions: %', result;
  end if;

  select * into result from public.create_order_with_promotions(
    mixed,'Test','Buyer','+380501234567','Одеса','post_office','1A','',true,
    'cash_on_delivery',false,'',v2_token,'',100.03);
  if result.order_id is distinct from v2_order then
    raise exception 'V2 order retry wrote a second order';
  end if;
end;
$$;
reset role;

select 1 / case when count(*) = 2 and sum(discount_amount) = 0.18 and sum(total) = 200.12 then 1 else 0 end
  as both_checkout_paths_snapshot_discounts
from public.orders where checkout_token in ('d1300000-0000-4000-8000-000000000001','d1300000-0000-4000-8000-000000000002');

rollback;
