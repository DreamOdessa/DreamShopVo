-- Run only against a disposable database with bootstrap and migrations applied.
begin;

insert into public.categories (id,name,slug) values
  ('726ecc09-a509-4084-a55c-0300da000001','Test media order','test-media-order');
insert into public.products (id,category_id,name,slug,price) values
  ('726ecc09-a509-4084-a55c-0300da000002','726ecc09-a509-4084-a55c-0300da000001','Test media','test-media',1);
insert into public.product_media (id,product_id,object_key,kind,mime_type,alt_text,sort_order) values
  ('726ecc09-a509-4084-a55c-0300da000003','726ecc09-a509-4084-a55c-0300da000002','test-photo-a','main','image/webp','A',0),
  ('726ecc09-a509-4084-a55c-0300da000004','726ecc09-a509-4084-a55c-0300da000002','test-photo-b','gallery','image/webp','B',1);

set local role anon;
select 1 / case when not has_function_privilege('public.reorder_product_media(uuid,smallint,smallint,text,text)', 'EXECUTE') then 1 else 0 end
  as anonymous_cannot_reorder;
reset role;

set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000001","app_metadata":{"role":"customer"}}';
set local role authenticated;
do $$
begin
  perform public.reorder_product_media('726ecc09-a509-4084-a55c-0300da000002',0::smallint,1::smallint,'test-photo-a','test-photo-b');
  raise exception 'Expected regular customer to be denied';
exception when insufficient_privilege then
  null;
end;
$$;
reset role;

set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000002","app_metadata":{"role":"admin"}}';
set local role authenticated;
select 1 / case when public.reorder_product_media('726ecc09-a509-4084-a55c-0300da000002',0::smallint,1::smallint,'test-photo-a','test-photo-b') then 1 else 0 end
  as swap_updates_both_slots;
select 1 / case when not public.reorder_product_media('726ecc09-a509-4084-a55c-0300da000002',0::smallint,1::smallint,'test-photo-a','test-photo-b') then 1 else 0 end
  as rejects_stale_source;
select 1 / case when public.reorder_product_media('726ecc09-a509-4084-a55c-0300da000002',1::smallint,2::smallint,'test-photo-a',null) then 1 else 0 end
  as supports_move_to_empty_slot;
select 1 / case when count(*) = 2 then 1 else 0 end as preserves_ids_keys_alt_and_primary_role
  from public.product_media
  where product_id = '726ecc09-a509-4084-a55c-0300da000002'
    and ((id = '726ecc09-a509-4084-a55c-0300da000003' and object_key = 'test-photo-a' and alt_text = 'A' and sort_order = 2 and kind = 'gallery')
      or (id = '726ecc09-a509-4084-a55c-0300da000004' and object_key = 'test-photo-b' and alt_text = 'B' and sort_order = 0 and kind = 'main'));
rollback;
