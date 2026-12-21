-- Run after all migrations against an isolated database; the fixtures roll back.
begin;

insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data)
values ('a0000000-0000-4000-8000-000000000001', 'promotions-customer@example.test', '{"role":"customer"}', '{}');

update public.profiles set discount_percent = 10
where id = 'a0000000-0000-4000-8000-000000000001';

insert into public.categories (id, name, slug, is_active)
values ('a0100000-0000-4000-8000-000000000001', 'Promotions test', 'promotions-test', true);

insert into public.products (id, category_id, name, slug, price, is_active, stock_quantity)
values
  ('a0200000-0000-4000-8000-000000000001','a0100000-0000-4000-8000-000000000001','One','promo-test-one',100,true,20),
  ('a0200000-0000-4000-8000-000000000002','a0100000-0000-4000-8000-000000000001','Two','promo-test-two',50,true,20),
  ('a0200000-0000-4000-8000-000000000003','a0100000-0000-4000-8000-000000000001','Three','promo-test-three',80,true,0);

insert into public.store_promotions (kind, label, code, percent, product_ids, enabled, ends_at)
values
  ('code','Active test code','SMOKE30',30,'{}',true,null),
  ('code','Draft code','DRAFT100',100,'{}',false,null),
  ('code','Expired code','EXPIRED100',100,'{}',true,now() - interval '1 day'),
  ('bundle','Test bundle',null,20,'{a0200000-0000-4000-8000-000000000001,a0200000-0000-4000-8000-000000000002}',true,null);

set local role anon;
select 1 / case when count(*) = 0 then 1 else 0 end as bundles_hidden_by_default
from public.store_promotions;
reset role;
update public.site_settings set value = 'true'::jsonb where key = 'promotions.bundles_enabled';
set local role anon;
select 1 / case when count(*) = 1 and bool_and(code is null) then 1 else 0 end as only_public_bundle_visible
from public.store_promotions;
select 1 / case when not has_function_privilege(current_user, 'public.quote_store_order(jsonb,text)','EXECUTE')
  then 1 else 0 end as anonymous_cannot_quote;

reset role;
set local request.jwt.claim.sub = 'a0000000-0000-4000-8000-000000000001';
set local request.jwt.claims = '{"sub":"a0000000-0000-4000-8000-000000000001","app_metadata":{"role":"customer"}}';
set local role authenticated;

select 1 / case when count(*) = 0 then 1 else 0 end as customer_cannot_list_codes
from public.store_promotions where code is not null;

do $$
declare
  items jsonb := '[{"productId":"a0200000-0000-4000-8000-000000000001","quantity":2},{"productId":"a0200000-0000-4000-8000-000000000002","quantity":1}]';
  result record;
  order_id_first uuid;
begin
  begin
    insert into public.store_promotions (kind,label,code,percent,enabled) values ('code','Unauthorized','UNAUTHORIZED',100,true);
    raise exception 'Customer created a promotion';
  exception when insufficient_privilege then null;
  end;

  select * into result from public.quote_store_order(items, '');
  if result.item_subtotal <> 250 or result.savings <> 30 or result.merchandise_total <> 220 or result.discount_source <> 'bundle' then
    raise exception 'Bundle incorrectly stacks, applies to extra items, or misses matched set';
  end if;

  select * into result from public.quote_store_order(items, ' smoke30 ');
  if result.savings <> 75 or result.merchandise_total <> 175 or result.discount_source <> 'code' then
    raise exception 'Promo code quote did not select exactly the best current discount';
  end if;

  begin
    perform public.quote_store_order(items, 'EXPIRED100');
    raise exception using errcode = 'ZX001', message = 'Expired promotion applied';
  exception when raise_exception then
    if sqlerrm <> 'Promotion code is unavailable' then raise; end if;
  end;
  begin
    perform public.quote_store_order(items, 'DRAFT100');
    raise exception using errcode = 'ZX001', message = 'Draft promotion applied';
  exception when raise_exception then
    if sqlerrm <> 'Promotion code is unavailable' then raise; end if;
  end;
  begin
    perform public.quote_store_order('[{"productId":"a0200000-0000-4000-8000-000000000003","quantity":1}]', '');
    raise exception using errcode = 'ZX001', message = 'Unavailable item quoted';
  exception when raise_exception then
    if sqlerrm <> 'One or more products are unavailable' then raise; end if;
  end;

  begin
    perform public.create_order_with_promotions(
      items,'Test','Customer','+380501234567','Одеса','post_office','1A','',true,
      'cash_on_delivery',false,'','a0500000-0000-4000-8000-000000000001','SMOKE30',100
    );
    raise exception using errcode = 'ZX001', message = 'Wrong expected total accepted';
  exception when raise_exception then
    if sqlerrm <> 'Checkout quote changed' then raise; end if;
  end;

  select * into result from public.create_order_with_promotions(
    items,'Test','Customer','+380501234567','Одеса','post_office','1A','',true,
    'cash_on_delivery',false,'','a0500000-0000-4000-8000-000000000001','SMOKE30',175
  );
  order_id_first := result.order_id;
  if order_id_first is null or result.total <> 175 then raise exception 'Promo order charged the wrong total'; end if;

  select * into result from public.create_order_with_promotions(
    items,'Test','Customer','+380501234567','Одеса','post_office','1A','',true,
    'cash_on_delivery',false,'','a0500000-0000-4000-8000-000000000001','SMOKE30',175
  );
  if result.order_id is distinct from order_id_first then raise exception 'Checkout retry created another order'; end if;
end;
$$;

reset role;
select 1 / case when stock_quantity = 18 then 1 else 0 end as reserved_once
from public.products where id = 'a0200000-0000-4000-8000-000000000001';
select 1 / case when count(*) = 1 and min(discount_amount) = 75 and min(total) = 175 then 1 else 0 end as recorded_discount
from public.orders where checkout_token = 'a0500000-0000-4000-8000-000000000001';

rollback;
