-- Isolated test database only; fixtures are rolled back.
begin;

insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
  ('b0000000-0000-4000-8000-000000000001','claim-buyer-one@example.test','{"role":"customer"}','{}'),
  ('b0000000-0000-4000-8000-000000000002','claim-buyer-two@example.test','{"role":"customer"}','{}');
update public.profiles set discount_percent = 5
where id = 'b0000000-0000-4000-8000-000000000001';

insert into public.categories (id, name, slug, is_active) values
  ('b0100000-0000-4000-8000-000000000001','Claim test','claim-test',true);
insert into public.products (id, category_id, name, slug, price, is_active, stock_quantity) values
  ('b0200000-0000-4000-8000-000000000001','b0100000-0000-4000-8000-000000000001','One','claim-test-one',100,true,12),
  ('b0200000-0000-4000-8000-000000000002','b0100000-0000-4000-8000-000000000001','Two','claim-test-two',50,true,12);

insert into public.store_promotions (kind, label, code, percent, product_ids, enabled, starts_at, ends_at) values
  ('code','Permanent test','CLAIM15',15,'{}',true,null,null),
  ('code','Limited test','CLAIM30',30,'{}',true,null,now()+interval '1 day'),
  ('code','Expired test','CLAIMEXP',90,'{}',true,null,now()-interval '1 day'),
  ('code','Future test','CLAIMFUT',90,'{}',true,now()+interval '1 day',null),
  ('code','Draft test','CLAIMDRAFT',90,'{}',false,null,null),
  ('bundle','No bundle test',null,70,'{b0200000-0000-4000-8000-000000000001,b0200000-0000-4000-8000-000000000002}',true,null,null);

set local role anon;
select 1 / case when not has_function_privilege(current_user, 'public.claim_store_promo_code(text)','EXECUTE')
  and not has_function_privilege(current_user, 'public.get_claimed_store_promo_codes()','EXECUTE')
  then 1 else 0 end as anonymous_cannot_claim_or_list;
select 1 / case when count(*) = 0 then 1 else 0 end as bundles_deferred
from public.store_promotions;
reset role;

set local request.jwt.claim.sub = 'b0000000-0000-4000-8000-000000000001';
set local request.jwt.claims = '{"sub":"b0000000-0000-4000-8000-000000000001","app_metadata":{"role":"customer"}}';
set local role authenticated;

do $$
declare
  items jsonb := '[{"productId":"b0200000-0000-4000-8000-000000000001","quantity":1},{"productId":"b0200000-0000-4000-8000-000000000002","quantity":1}]';
  result record;
  first_order uuid;
begin
  if exists(select 1 from public.get_claimed_store_promo_codes()) then
    raise exception 'Unexpected claim before redemption';
  end if;

  select * into result from public.quote_store_order(items, '');
  if result.savings is distinct from 7.50 or result.discount_source is distinct from 'personal' then
    raise exception 'Deferred bundle affected a coupon-launch checkout';
  end if;

  if exists(select 1 from public.claim_store_promo_code('CLAIMEXP'))
    or exists(select 1 from public.claim_store_promo_code('CLAIMFUT'))
    or exists(select 1 from public.claim_store_promo_code('CLAIMDRAFT'))
    or exists(select 1 from public.claim_store_promo_code('!'))
  then
    raise exception 'Unavailable code was claimed';
  end if;

  select * into result from public.claim_store_promo_code(' claim15 ');
  if result.percent is distinct from 15 or result.ends_at is not null then
    raise exception 'Permanent code failed';
  end if;
  perform public.claim_store_promo_code('CLAIM15');
  select * into result from public.claim_store_promo_code('CLAIM30');
  if result.percent is distinct from 30 or result.ends_at is null then
    raise exception 'Temporary code failed';
  end if;
  if (select count(*) from public.get_claimed_store_promo_codes()) <> 2 then
    raise exception 'Claims are missing or not idempotent';
  end if;

  select * into result from public.quote_store_order(items, '');
  if result.savings is distinct from 45 or result.merchandise_total is distinct from 105
    or result.discount_source is distinct from 'code' or result.discount_label is distinct from 'Limited test'
  then
    raise exception 'Automatic quote failed to pick the best claimed code';
  end if;
  begin
    perform public.quote_store_order(items, 'CLAIM15');
    raise exception using errcode='ZX001', message='Manual checkout bypassed claim-only mode';
  exception when raise_exception then
    if sqlerrm <> 'Promotion code is unavailable' then raise; end if;
  end;

  select * into result from public.create_order_with_promotions(
    items,'Test','Buyer','+380501234567','Одеса','post_office','1A','',true,
    'cash_on_delivery',false,'','b0500000-0000-4000-8000-000000000001','',105
  );
  first_order := result.order_id;
  if first_order is null or result.total is distinct from 105 then
    raise exception 'Automatic order discount failed';
  end if;
  select * into result from public.create_order_with_promotions(
    items,'Test','Buyer','+380501234567','Одеса','post_office','1A','',true,
    'cash_on_delivery',false,'','b0500000-0000-4000-8000-000000000001','',105
  );
  if result.order_id is distinct from first_order then
    raise exception 'Order retry changed the order';
  end if;
end;
$$;

reset role;
update public.store_promotions set ends_at = now()-interval '1 second' where code = 'CLAIM30';
select 1 / case when count(*) = 1 and min(discount_amount) = 45 and min(total) = 105 then 1 else 0 end as recorded_discount
from public.orders where checkout_token = 'b0500000-0000-4000-8000-000000000001';
select 1 / case when stock_quantity = 11 then 1 else 0 end as stock_reserved_once
from public.products where id = 'b0200000-0000-4000-8000-000000000001';

set local role authenticated;
do $$
declare
  items jsonb := '[{"productId":"b0200000-0000-4000-8000-000000000001","quantity":1},{"productId":"b0200000-0000-4000-8000-000000000002","quantity":1}]';
  result record;
begin
  if (select count(*) from public.get_claimed_store_promo_codes()) <> 1 then
    raise exception 'Expired code remains visible';
  end if;
  select * into result from public.quote_store_order(items, '');
  if result.savings is distinct from 22.50 then
    raise exception 'Expired code still applies';
  end if;
  begin
    perform public.create_order_with_promotions(
      items,'Test','Buyer','+380501234567','Одеса','post_office','1A','',true,
      'cash_on_delivery',false,'','b0500000-0000-4000-8000-000000000002','',105
    );
    raise exception using errcode='ZX001', message='Stale expected amount was taken';
  exception when raise_exception then
    if sqlerrm <> 'Checkout quote changed' then raise; end if;
  end;
end;
$$;
reset role;

update public.store_promotions set enabled=false where code='CLAIM15';
set local role authenticated;
select 1 / case when count(*) = 0 then 1 else 0 end as disabled_code_not_listed
from public.get_claimed_store_promo_codes();
select 1 / case when savings=5 and discount_source='personal' then 1 else 0 end as disabled_code_not_applied
from public.quote_store_order('[{"productId":"b0200000-0000-4000-8000-000000000001","quantity":1}]', '');
reset role;
update public.store_promotions set enabled=true where code='CLAIM15';

set local request.jwt.claim.sub = 'b0000000-0000-4000-8000-000000000002';
set local request.jwt.claims = '{"sub":"b0000000-0000-4000-8000-000000000002","app_metadata":{"role":"customer"}}';
set local role authenticated;
select 1 / case when count(*) = 0 then 1 else 0 end as second_buyer_cannot_list_claims
from public.get_claimed_store_promo_codes();
select 1 / case when savings=0 then 1 else 0 end as second_buyer_no_inherited_discount
from public.quote_store_order('[{"productId":"b0200000-0000-4000-8000-000000000001","quantity":1}]', '');
select 1 / case when count(*) = 0 then 1 else 0 end as buyer_cannot_list_raw_code
from public.store_promotions where code is not null;
do $$
begin
  for step in 1..20 loop
    perform public.claim_store_promo_code('INVALIDCODE');
  end loop;
  if exists (select 1 from public.claim_store_promo_code('CLAIM15')) then
    raise exception 'Claim attempt limit did not take effect';
  end if;
end;
$$;

reset role;
update dreamshop_private.store_promotion_claim_limits
set window_started_at = now() - interval '2 minutes'
where user_id='b0000000-0000-4000-8000-000000000002';
set local role authenticated;
select 1 / case when count(*) = 1 then 1 else 0 end as limit_expires
from public.claim_store_promo_code('CLAIM15');

rollback;
