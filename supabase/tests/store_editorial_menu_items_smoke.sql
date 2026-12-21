-- Isolated fixtures; run on a throwaway database after all migrations.
begin;
select set_config('request.jwt.claims','{"sub":"d4100000-0000-4000-8000-000000000001","app_metadata":{"role":"admin"}}',true);
set local role authenticated;

insert into public.store_editorial_entries (
  id,kind,title,description,ingredients,steps,photo_object_key,linked_products
) values (
  'd4600000-0000-4000-8000-000000000001','recipe','Коктейль','Із сиропом і льодом',
  array['лід'],array['Змішати'],
  'categories/2026/12/adc10000-0000-4000-8000-000000000001.webp',
  '[{"product_id":"adc20000-0000-4000-8000-000000000001","quantity":2,"label":"Сироп"}]'
);
insert into public.store_editorial_entries (kind,title,description,steps,linked_products)
values ('recipe','Коктейль із сиропом','Рецепт із прив’язаним інгредієнтом',array['Змішати'],
  '[{"product_id":"adc20000-0000-4000-8000-000000000001","quantity":1}]');
do $test$
begin
  begin
    insert into public.store_editorial_entries (kind,title,description,steps)
    values ('recipe','Без інгредієнтів','Некоректний рецепт',array['Змішати']);
    raise exception 'recipe without any ingredients was accepted';
  exception when check_violation then null;
  end;
end;
$test$;
insert into public.store_editorial_entries (id,kind,title,description,serving_tip)
values ('d4600000-0000-4000-8000-000000000002','serving','Ідея подачі','Опис матеріалу','Подайте з льодом');
select 1 / case when linked_products = '[]' and photo_object_key is null then 1 else 0 end as legacy_defaults
from public.store_editorial_entries where id='d4600000-0000-4000-8000-000000000002';

do $test$
declare
  invalid_link jsonb;
begin
  foreach invalid_link in array array[
    '{}'::jsonb, '[null]'::jsonb, '[{}]'::jsonb,
    '[{"product_id":"unknown","quantity":1}]'::jsonb,
    '[{"product_id":"adc20000-0000-4000-8000-000000000001","quantity":0}]'::jsonb,
    '[{"product_id":"adc20000-0000-4000-8000-000000000001","quantity":100}]'::jsonb,
    '[{"product_id":"adc20000-0000-4000-8000-000000000001","quantity":2.5}]'::jsonb,
    '[{"product_id":"adc20000-0000-4000-8000-000000000001","quantity":"1"}]'::jsonb,
    '[{"product_id":"adc20000-0000-4000-8000-000000000001","quantity":1,"label":null}]'::jsonb,
    '[{"product_id":"adc20000-0000-4000-8000-000000000001","quantity":1,"label":"  "}]'::jsonb,
    '[{"product_id":"adc20000-0000-4000-8000-000000000001","quantity":1,"internal_note":"disallowed"}]'::jsonb,
    '[{"product_id":"adc20000-0000-4000-8000-000000000001","quantity":1},{"product_id":"ADC20000-0000-4000-8000-000000000001","quantity":2}]'::jsonb
  ] loop
    begin
      update public.store_editorial_entries set linked_products=invalid_link where id='d4600000-0000-4000-8000-000000000001';
      raise exception 'invalid linked product accepted: %', invalid_link;
    exception when check_violation then null;
    end;
  end loop;
  begin
    update public.store_editorial_entries set photo_object_key='https://example.invalid/photo.png' where id='d4600000-0000-4000-8000-000000000001';
    raise exception 'external image URL accepted';
  exception when check_violation then null;
  end;
end;
$test$;

reset role;
select set_config('request.jwt.claims','{}',true);
set local role anon;
select 1 / case when count(*) = 0 then 1 else 0 end as draft_references_hidden
from public.store_editorial_entries where id='d4600000-0000-4000-8000-000000000001';

reset role;
select set_config('request.jwt.claims','{"sub":"d4100000-0000-4000-8000-000000000001","app_metadata":{"role":"admin"}}',true);
set local role authenticated;
update public.store_editorial_entries set published=true where id='d4600000-0000-4000-8000-000000000001';

reset role;
select set_config('request.jwt.claims','{}',true);
set local role anon;
select 1 / case when count(*) = 1 and bool_and(photo_object_key like 'categories/%' and linked_products -> 0 ->> 'quantity' = '2') then 1 else 0 end as guest_can_read_published_photo_and_products
from public.store_editorial_entries where id='d4600000-0000-4000-8000-000000000001';

reset role;
select set_config('request.jwt.claims','{"sub":"d4100000-0000-4000-8000-000000000003","app_metadata":{"role":"customer"}}',true);
set local role authenticated;
do $test$
begin
  update public.store_editorial_entries set linked_products='[]' where id='d4600000-0000-4000-8000-000000000001';
  if found then raise exception 'customer modified published links'; end if;
end;
$test$;
reset role;
rollback;
