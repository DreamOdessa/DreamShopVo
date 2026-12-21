-- Isolated fixtures; run on a throwaway database after all migrations.
begin;
select set_config('request.jwt.claims','{"sub":"d4100000-0000-4000-8000-000000000001","app_metadata":{"role":"admin"}}',true);
set local role authenticated;
insert into public.store_editorial_entries (id,kind,title,description,serving_tip)
values ('d4200000-0000-4000-8000-000000000001','serving','Ідея подачі','Опис ідеї подачі','Подайте з льодом');
insert into public.store_editorial_entries (id,kind,title,description,ingredients,steps)
values ('d4200000-0000-4000-8000-000000000002','recipe','Рецепт','Опис тестового рецепта',array['лід'],array['змішати']);
select 1 / case when count(*) = 2 then 1 else 0 end as admin_sees_drafts
from public.store_editorial_entries where id in ('d4200000-0000-4000-8000-000000000001','d4200000-0000-4000-8000-000000000002');
update public.store_editorial_entries set published=true where id='d4200000-0000-4000-8000-000000000001';
reset role;
select set_config('request.jwt.claims','{}',true);
set local role anon;
select 1 / case when count(*) = 1 and bool_and(published) then 1 else 0 end as guest_only_sees_published
from public.store_editorial_entries where id in ('d4200000-0000-4000-8000-000000000001','d4200000-0000-4000-8000-000000000002');
reset role;
select set_config('request.jwt.claims','{"sub":"d4100000-0000-4000-8000-000000000003","app_metadata":{"role":"customer"}}',true);
set local role authenticated;
do $test$
begin
  update public.store_editorial_entries set published=false
  where id='d4200000-0000-4000-8000-000000000001';
  if found then raise exception 'customer updated a published article'; end if;
  delete from public.store_editorial_entries where id='d4200000-0000-4000-8000-000000000001';
  if found then raise exception 'customer deleted a published article'; end if;
  begin
    insert into public.store_editorial_entries (kind,title,description,serving_tip) values ('serving','Test customer','Private editorial','Finish');
    raise exception 'customer inserted a recipe';
  exception when insufficient_privilege then null;
  end;
end;
$test$;
reset role;
select set_config('request.jwt.claims','{"sub":"d4100000-0000-4000-8000-000000000001","app_metadata":{"role":"admin"}}',true);
set local role authenticated;
update public.store_editorial_entries set published=false where id='d4200000-0000-4000-8000-000000000001';
delete from public.store_editorial_entries where id='d4200000-0000-4000-8000-000000000001';
select 1 / case when count(*) = 0 then 1 else 0 end as admin_deleted_entry
from public.store_editorial_entries where id='d4200000-0000-4000-8000-000000000001';
reset role;
rollback;
