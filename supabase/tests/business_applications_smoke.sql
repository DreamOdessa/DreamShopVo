-- Isolated Postgres only: all fixture data below is rolled back.
begin;

insert into auth.users (id, email, raw_app_meta_data) values
  ('b1000000-0000-4000-8000-000000000001','business-buyer@example.test','{"role":"customer"}'),
  ('b1000000-0000-4000-8000-000000000002','another-business@example.test','{"role":"customer"}'),
  ('b1000000-0000-4000-8000-000000000003','business-admin@example.test','{"role":"admin"}');
update public.profiles set discount_percent = 25
where id = 'b1000000-0000-4000-8000-000000000002';

insert into public.categories (id, name, slug, is_active) values
  ('b1100000-0000-4000-8000-000000000001','Business category','business-test-category',true);
insert into public.products (id, category_id, name, slug, price, is_active, stock_quantity) values
  ('b1200000-0000-4000-8000-000000000001','b1100000-0000-4000-8000-000000000001','Business product','business-test-product',100,true,12);

select set_config('test.business_fields', '{"venue_name":"Кафе Тест","venue_type":"Кав’ярня","city":"Одеса","address":"вул. Тестова, 1","audience":"Відвідувачі кав’ярні","contact_name":"Іван Тест","contact_phone":"+380000000000","contact_email":"contact@example.test","website":"https://example.test","notes":"10 упаковок щомісяця","consent":true}', true);

set local role anon;
do $$
begin
  if has_table_privilege(current_user, 'public.business_applications', 'SELECT')
    or has_function_privilege(current_user, 'public.submit_business_application(jsonb)', 'EXECUTE') then
    raise exception 'Guests can access applications';
  end if;
end;
$$;
reset role;

set local request.jwt.claim.sub = 'b1000000-0000-4000-8000-000000000001';
set local request.jwt.claims = '{"app_metadata":{"role":"customer"}}';
set local role authenticated;

do $$
declare
  fields jsonb := current_setting('test.business_fields')::jsonb;
  result uuid;
begin
  begin
    perform public.submit_business_application(fields - 'consent');
    raise exception 'Missing consent accepted';
  exception when invalid_parameter_value then null;
  end;

  select public.submit_business_application(fields ||
    '{"user_id":"b1000000-0000-4000-8000-000000000002","status":"approved","discount_percent":100}') into result;
  perform set_config('test.application_one', result::text, true);

  if (select count(*) from public.business_applications
      where id = result and status = 'pending' and discount_percent is null and user_id = auth.uid()) <> 1 then
    raise exception 'Application missing or passed over authorization boundary';
  end if;

  begin
    perform public.submit_business_application(fields);
    raise exception 'Duplicate application accepted';
  exception when unique_violation then null;
  end;

  begin
    perform public.moderate_business_application(result, 'approved', 99);
    raise exception 'Applicant could approve their own application';
  exception when insufficient_privilege then null;
  end;

  if has_table_privilege(current_user, 'public.business_applications', 'UPDATE')
    or has_function_privilege(current_user, 'public.claim_business_application_notifications(integer)', 'EXECUTE')
    or has_function_privilege(current_user, 'public.complete_business_application_notification(uuid,uuid,boolean)', 'EXECUTE') then
    raise exception 'Customer can change protected application or Telegram state';
  end if;
end;
$$;
reset role;

set local request.jwt.claim.sub = 'b1000000-0000-4000-8000-000000000002';
set local role authenticated;
do $$
begin
  if exists (select 1 from public.business_applications) then
    raise exception 'Other customer can read application';
  end if;

  perform set_config('test.application_two',
    public.submit_business_application(current_setting('test.business_fields')::jsonb)::text, true);
end;
$$;
reset role;

set local role service_role;
do $$
declare first_claim record;
begin
  select * into first_claim from public.claim_business_application_notifications(1);
  if first_claim.application_id is distinct from current_setting('test.application_one')::uuid
    or first_claim.attempts is distinct from 1 or first_claim.application_number is null then
    raise exception 'First notification did not claim expected event';
  end if;
  perform set_config('test.lease_one', first_claim.claim_token::text, true);
  if not public.complete_business_application_notification(first_claim.application_id, first_claim.claim_token, false) then
    raise exception 'Active notification could not schedule retry';
  end if;
  if exists (select 1 from public.claim_business_application_notifications(12)
      where application_id = first_claim.application_id) then
    raise exception 'Failed notification immediately redelivered instead of waiting';
  end if;
end;
$$;
reset role;

-- The second worker dropped after claiming the second row; its lease expired.
update public.business_applications
set notification_lease_until = now() - interval '1 second'
where id = current_setting('test.application_two')::uuid;

set local role service_role;
do $$
declare stale_retry record;
begin
  select * into stale_retry from public.claim_business_application_notifications(1);
  if stale_retry.application_id is distinct from current_setting('test.application_two')::uuid
    or stale_retry.attempts is distinct from 2 then
    raise exception 'Abandoned notification did not recover on lease expiry';
  end if;
  if not public.complete_business_application_notification(stale_retry.application_id, stale_retry.claim_token, true) then
    raise exception 'Recovered notification could not be acknowledged';
  end if;
end;
$$;
reset role;

update public.business_applications
set notify_after = now() - interval '1 second'
where id = current_setting('test.application_one')::uuid;

set local role service_role;
do $$
declare retry record;
begin
  select * into retry from public.claim_business_application_notifications(1);
  if retry.application_id is distinct from current_setting('test.application_one')::uuid
    or retry.attempts is distinct from 2 then
    raise exception 'Notification retry did not claim eligible application';
  end if;
  if public.complete_business_application_notification(retry.application_id,
    current_setting('test.lease_one')::uuid, true) then
    raise exception 'Stale worker acknowledged a newer lease';
  end if;
  if not public.complete_business_application_notification(retry.application_id, retry.claim_token, true) then
    raise exception 'Delivery could not be acknowledged';
  end if;
end;
$$;
reset role;

set local request.jwt.claim.sub = 'b1000000-0000-4000-8000-000000000003';
set local request.jwt.claims = '{"app_metadata":{"role":"admin"}}';
set local role authenticated;
do $$
declare
  first_application uuid := current_setting('test.application_one')::uuid;
  second_application uuid := current_setting('test.application_two')::uuid;
begin
  if (select count(*) from public.business_applications) <> 2 then
    raise exception 'Administrator cannot read the queue';
  end if;
  begin
    perform public.moderate_business_application(first_application, 'approved', 101);
    raise exception 'Invalid discount accepted';
  exception when invalid_parameter_value then null;
  end;

  perform public.moderate_business_application(first_application, 'approved', 17, 'Схвалено');
  perform public.moderate_business_application(second_application, 'rejected', null, 'Потрібні уточнення');

  begin
    perform public.moderate_business_application(first_application, 'rejected');
    raise exception 'An already reviewed request was not protected';
  exception when no_data_found then null;
  end;

  if (select discount_percent from public.profiles where id = 'b1000000-0000-4000-8000-000000000002') is distinct from 25 then
    raise exception 'Rejection changed the customer discount';
  end if;
end;
$$;
reset role;

set local request.jwt.claim.sub = 'b1000000-0000-4000-8000-000000000001';
set local request.jwt.claims = '{"app_metadata":{"role":"customer"}}';
set local role authenticated;
do $$
declare
  quote record;
begin
  if not exists (select 1 from public.business_applications where status = 'approved'
      and discount_percent = 17 and notification_status = 'sent') then
    raise exception 'Applicant cannot see their approved and notified application';
  end if;
  select * into quote from public.quote_store_order(
    '[{"productId":"b1200000-0000-4000-8000-000000000001","quantity":2}]', '');
  if quote.savings is distinct from 34 or quote.merchandise_total is distinct from 166
    or quote.discount_source is distinct from 'personal' then
    raise exception 'Approved business discount was not applied by checkout';
  end if;
end;
$$;
reset role;

set local request.jwt.claim.sub = 'b1000000-0000-4000-8000-000000000002';
set local role authenticated;
select set_config('test.resubmitted_application',
  public.submit_business_application(current_setting('test.business_fields')::jsonb)::text, true);
reset role;

set local request.jwt.claim.sub = 'b1000000-0000-4000-8000-000000000003';
set local request.jwt.claims = '{"app_metadata":{"role":"admin"}}';
set local role authenticated;
select public.moderate_business_application(current_setting('test.resubmitted_application')::uuid, 'approved', 10);
select 1 / case when (select discount_percent from public.profiles
  where id = 'b1000000-0000-4000-8000-000000000002') = 25 then 1 else 0 end
  as approval_preserves_better_existing_discount;

rollback;
