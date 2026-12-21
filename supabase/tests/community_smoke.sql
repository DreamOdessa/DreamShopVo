-- Isolated fixtures; this script rolls back all rows and mock Storage grants.
begin;
grant usage on schema storage to anon, authenticated;
grant select on storage.objects to anon, authenticated;
grant insert, delete on storage.objects to authenticated;

insert into auth.users (id, email, raw_app_meta_data) values
  ('a1000000-0000-4000-8000-000000000001','community-buyer@example.test','{"role":"customer"}'),
  ('a1000000-0000-4000-8000-000000000002','community-other@example.test','{"role":"customer"}'),
  ('a1000000-0000-4000-8000-000000000003','community-moderator@example.test','{"role":"admin"}');
insert into public.categories (id,name,slug) values ('a2000000-0000-4000-8000-000000000001','Community category','community-test-category');
insert into public.products (id,category_id,name,slug,price,in_stock,stock_quantity) values
  ('a3000000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000001','Test Community Product','community-test-product',100,true,1);
insert into public.orders (id,user_id,status,subtotal,total,customer_first_name,customer_last_name,
  customer_phone,delivery_city,delivery_method,delivery_details,payment_method)
values ('a4000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-000000000001','delivered',100,100,
  'Test','Buyer','+380000000000','Київ','post_office','Тестове відділення','cash_on_delivery');
insert into public.order_items (order_id,product_id,product_name,unit_price,quantity)
values ('a4000000-0000-4000-8000-000000000001','a3000000-0000-4000-8000-000000000001','Test Community Product',100,1);

select set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"a1000000-0000-4000-8000-000000000001","app_metadata":{"role":"customer"}}',true);
set local role authenticated;
do $$
begin
  begin
    insert into public.product_restock_subscriptions(product_id) values ('a3000000-0000-4000-8000-000000000001');
    raise exception 'Feature default must deny subscriptions';
  exception when insufficient_privilege then null;
  end;
end;
$$;
reset role;

update public.site_settings set value = 'true'
where key in ('community.reviews','community.review_photos','community.restock');
set local role authenticated;
insert into public.product_reviews (id,product_id,rating,body,has_photo) values
  ('a5000000-0000-4000-8000-000000000001','a3000000-0000-4000-8000-000000000001',5,'Test review for a delivered product.',true);
insert into storage.objects (bucket_id,name)
values ('product-review-photos','a5000000-0000-4000-8000-000000000001.webp');
insert into public.product_restock_subscriptions (product_id) values ('a3000000-0000-4000-8000-000000000001');
select 1 / case when count(*) = 1 then 1 else 0 end as buyer_owns_review
from public.my_product_review('a3000000-0000-4000-8000-000000000001');
update public.product_reviews set moderation_status = 'published'
where id = 'a5000000-0000-4000-8000-000000000001';
select 1 / case when moderation_status = 'pending' then 1 else 0 end as customer_cannot_moderate
from public.my_product_review('a3000000-0000-4000-8000-000000000001');
reset role;

select set_config('request.jwt.claim.sub','',true);
select set_config('request.jwt.claims','{}',true);
set local role anon;
select 1 / case when count(id) = 0 then 1 else 0 end as pending_review_hidden from public.product_reviews;
select 1 / case when count(name) = 0 then 1 else 0 end as pending_photo_hidden from storage.objects where bucket_id='product-review-photos';
reset role;

select set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"a1000000-0000-4000-8000-000000000002","app_metadata":{"role":"customer"}}',true);
set local role authenticated;
select 1 / case when count(product_id) = 0 then 1 else 0 end as other_customer_cannot_see_subscribers from public.product_restock_subscriptions;
select 1 / case when count(*) = 0 then 1 else 0 end as other_customer_cannot_see_owner_review
from public.my_product_review('a3000000-0000-4000-8000-000000000001');
do $$
begin
  begin
    insert into public.product_reviews (id,product_id,rating,body,has_photo) values
      ('a5000000-0000-4000-8000-000000000002','a3000000-0000-4000-8000-000000000001',4,'Reviewer without delivered order',false);
    raise exception 'Nonbuyer cannot submit';
  exception when insufficient_privilege then null;
  end;
end;
$$;
reset role;

select set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000003',true);
select set_config('request.jwt.claims','{"sub":"a1000000-0000-4000-8000-000000000003","app_metadata":{"role":"admin"}}',true);
set local role authenticated;
update public.product_reviews set moderation_status = 'published'
where id = 'a5000000-0000-4000-8000-000000000001';
reset role;

select set_config('request.jwt.claim.sub','',true);
select set_config('request.jwt.claims','{}',true);
set local role anon;
select 1 / case when count(id) = 1 then 1 else 0 end as published_review_visible from public.product_reviews;
select 1 / case when count(name) = 1 then 1 else 0 end as published_photo_visible from storage.objects where bucket_id='product-review-photos';
do $$
begin
  begin
    perform user_id from public.product_reviews;
    raise exception 'Viewer cannot access author identity';
  exception when insufficient_privilege then null;
  end;
end;
$$;
reset role;

update public.products set in_stock = true,stock_quantity = 1 where id = 'a3000000-0000-4000-8000-000000000001';
update public.products set stock_quantity = 2 where id = 'a3000000-0000-4000-8000-000000000001';
select 1 / case when count(*) = 1 then 1 else 0 end as one_restock_notice
from public.notifications where user_id = 'a1000000-0000-4000-8000-000000000001' and data->>'kind' = 'product_restock';
select 1 / case when count(*) = 0 then 1 else 0 end as subscription_consumed
from public.product_restock_subscriptions where product_id = 'a3000000-0000-4000-8000-000000000001';
rollback;
