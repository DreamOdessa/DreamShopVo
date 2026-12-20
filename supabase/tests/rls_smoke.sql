\set ON_ERROR_STOP on

insert into auth.users (
  id,
  email,
  raw_app_meta_data,
  raw_user_meta_data
)
values (
  '00000000-0000-4000-8000-000000000001',
  'customer@example.test',
  '{"role":"customer"}',
  '{"first_name":"Customer"}'
);

insert into auth.users (
  id,
  email,
  raw_app_meta_data,
  raw_user_meta_data
)
values (
  '00000000-0000-4000-8000-000000000002',
  'admin@example.test',
  '{"role":"admin"}',
  '{"first_name":"Admin"}'
);

insert into public.categories (id, name, slug, is_active)
values
  ('10000000-0000-4000-8000-000000000001', 'Active', 'active', true),
  ('10000000-0000-4000-8000-000000000002', 'Draft', 'draft', false);

insert into public.products (
  category_id,
  name,
  slug,
  price,
  is_active,
  stock_quantity
)
values
  (
    '10000000-0000-4000-8000-000000000001',
    'Visible',
    'visible',
    10,
    true,
    2
  ),
  (
    '10000000-0000-4000-8000-000000000002',
    'Hidden',
    'hidden',
    20,
    false,
    null
  );

begin;
set local role anon;
select 1 / case when count(*) = 1 then 1 else 0 end
  as anon_sees_only_active_products
from public.products
where slug in ('visible', 'hidden');
select 1 / case when count(*) = 1 then 1 else 0 end
  as anon_sees_only_active_categories
from public.categories
where slug in ('active', 'draft');
rollback;

begin;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000001';
set local request.jwt.claims =
  '{"sub":"00000000-0000-4000-8000-000000000001","app_metadata":{"role":"customer"}}';
set local role authenticated;
select 1 / case when count(*) = 1 then 1 else 0 end
  as customer_sees_own_profile
from public.profiles;
select 1 / case when public.is_admin() = false then 1 else 0 end
  as customer_is_not_admin;
select 1 / case
  when has_table_privilege(current_user, 'public.orders', 'INSERT') = false
    then 1
  else 0
end as customer_cannot_insert_orders;
select 1 / case
  when has_column_privilege(current_user, 'public.profiles', 'role', 'UPDATE') = false
    then 1
  else 0
end as customer_cannot_change_role;
select 1 / case
  when has_column_privilege(current_user, 'public.profiles', 'phone', 'UPDATE') = false
    then 1
  else 0
end as customer_cannot_change_verified_phone;
select 1 / case
  when has_column_privilege(
    current_user,
    'public.profiles',
    'contact_phone',
    'UPDATE'
  ) = true
    then 1
  else 0
end as customer_can_change_contact_phone;
do $$
begin
  begin
    perform public.set_customer_discount(
      '00000000-0000-4000-8000-000000000001',
      10
    );

    raise exception 'Customer changed a protected discount';
  exception
    when insufficient_privilege then null;
  end;
end;
$$;
do $$
begin
  begin
    perform *
    from public.get_admin_customer_summary(
      '00000000-0000-4000-8000-000000000001'
    );

    raise exception 'Customer read protected customer statistics';
  exception
    when insufficient_privilege then null;
  end;
end;
$$;
do $$
begin
  begin
    perform * from public.get_admin_dashboard_summary();

    raise exception 'Customer read protected dashboard statistics';
  exception
    when insufficient_privilege then null;
  end;
end;
$$;
do $$
begin
  begin
    perform * from public.get_admin_order_summary(null, null, null);

    raise exception 'Customer read protected order statistics';
  exception
    when insufficient_privilege then null;
  end;
end;
$$;
do $$
begin
  begin
    perform public.set_product_stock(
      (select id from public.products where slug = 'visible'),
      2,
      4
    );

    raise exception 'Customer changed protected inventory';
  exception
    when insufficient_privilege then null;
  end;
end;
$$;
insert into public.wishlist_items (user_id, product_id)
values (
  '00000000-0000-4000-8000-000000000001',
  (select id from public.products where slug = 'visible')
);
select 1 / case
  when count(*) = 1 then 1
  else 0
end as customer_manages_own_wishlist
from public.wishlist_items;
do $$
begin
  begin
    insert into public.wishlist_items (user_id, product_id)
    values (
      '00000000-0000-4000-8000-000000000001',
      (select id from public.products where slug = 'visible')
    );

    raise exception 'Duplicate wishlist insert unexpectedly succeeded';
  exception
    when unique_violation then null;
  end;
end;
$$;
delete from public.wishlist_items
where user_id = '00000000-0000-4000-8000-000000000001';
insert into public.customer_addresses (
  id,
  user_id,
  first_name,
  last_name,
  phone,
  city,
  delivery_method,
  delivery_details,
  is_default
)
values (
  '30000000-0000-4000-8000-000000000001',
  '00000000-0000-4000-8000-000000000001',
  'Customer',
  'Example',
  '+380671234567',
  'Odesa',
  'post_office',
  'Відділення 1',
  true
);
update public.customer_addresses
set delivery_details = 'Відділення 2'
where id = '30000000-0000-4000-8000-000000000001';
select 1 / case
  when count(*) = 1 and min(delivery_details) = 'Відділення 2' then 1
  else 0
end as customer_manages_own_address
from public.customer_addresses;
select public.save_default_checkout_address(
  'Updated',
  'Customer',
  '+380931234567',
  'Kyiv',
  'post_office',
  'Відділення 7',
  null,
  true
);
select 1 / case
  when count(*) = 1
    and min(first_name) = 'Updated'
    and min(city) = 'Kyiv'
    and min(delivery_details) = 'Відділення 7' then 1
  else 0
end as customer_atomically_updates_default_address
from public.customer_addresses
where user_id = '00000000-0000-4000-8000-000000000001'
  and is_default;
delete from public.customer_addresses
where id = '30000000-0000-4000-8000-000000000001';
do $$
begin
  begin
    perform *
    from public.create_order(
      jsonb_build_array(
        jsonb_build_object(
          'productId',
          (select id from public.products where slug = 'visible'),
          'quantity',
          1
        )
      ),
      'Customer',
      'Example',
      '+380671234567',
      'Odesa',
      'post_office',
      'Відділення 1',
      null,
      true,
      'bank_transfer',
      false,
      null,
      '40000000-0000-4000-8000-000000000009'
    );

    raise exception using
      errcode = 'XX000',
      message = 'Checkout accepted an unconfigured payment method';
  exception
    when feature_not_supported then null;
  end;
end;
$$;
select 1 / case
  when count(*) = 1 then 1
  else 0
end as customer_creates_order_through_validated_function
from public.create_order(
  jsonb_build_array(
    jsonb_build_object(
      'productId',
      (select id from public.products where slug = 'visible'),
      'quantity',
      2
    )
  ),
  'Customer',
  'Example',
  '+380671234567',
  'Odesa',
  'post_office',
  'Відділення 1',
  null,
  true,
  'cash_on_delivery',
  false,
  null,
  '40000000-0000-4000-8000-000000000001'
);
select 1 / case
  when count(*) = 1 then 1
  else 0
end as repeated_checkout_returns_existing_order
from public.create_order(
  jsonb_build_array(
    jsonb_build_object(
      'productId',
      (select id from public.products where slug = 'visible'),
      'quantity',
      2
    )
  ),
  'Customer',
  'Example',
  '+380671234567',
  'Odesa',
  'post_office',
  'Відділення 1',
  null,
  true,
  'cash_on_delivery',
  false,
  null,
  '40000000-0000-4000-8000-000000000001'
);
select 1 / case
  when count(*) = 1
    and min(type) = 'new_order'
    and min(title) = 'Замовлення прийнято'
    and min(data ->> 'status') = 'pending' then 1
  else 0
end as created_order_notifies_customer_in_app
from public.notifications
where order_id = (
  select id
  from public.orders
  where checkout_token = '40000000-0000-4000-8000-000000000001'
);
select 1 / case
  when count(*) = 1 and min(total) = 20 then 1
  else 0
end as customer_reads_own_order
from public.orders;
select 1 / case
  when stock_quantity = 0 then 1
  else 0
end as checkout_reserves_available_inventory
from public.products
where slug = 'visible';
do $$
begin
  begin
    perform *
    from public.create_order(
      jsonb_build_array(
        jsonb_build_object(
          'productId',
          (select id from public.products where slug = 'visible'),
          'quantity',
          1
        )
      ),
      'Customer',
      'Example',
      '+380671234567',
      'Odesa',
      'post_office',
      'Відділення 1',
      null,
      true,
      'cash_on_delivery',
      false,
      null,
      '40000000-0000-4000-8000-000000000003'
    );

    raise exception using
      errcode = 'XX000',
      message = 'Checkout accepted more inventory than available';
  exception
    when sqlstate 'P0001' then null;
  end;
end;
$$;
select 1 / case
  when count(*) = 1 and bool_and(status = 'cancelled') then 1
  else 0
end as customer_cancels_own_pending_order
from public.cancel_own_order(
  (
    select id
    from public.orders
    where checkout_token = '40000000-0000-4000-8000-000000000001'
  )
);
select 1 / case
  when stock_quantity = 2 then 1
  else 0
end as customer_cancellation_restores_inventory
from public.products
where slug = 'visible';
do $$
begin
  begin
    perform *
    from public.cancel_own_order(
      (
        select id
        from public.orders
        where checkout_token = '40000000-0000-4000-8000-000000000001'
      )
    );

    raise exception using
      errcode = 'XX000',
      message = 'Cancelled order was cancelled twice';
  exception
    when check_violation then null;
  end;
end;
$$;
do $$
begin
  begin
    perform *
    from public.create_order(
      jsonb_build_array(
        jsonb_build_object(
          'productId',
          (select id from public.products where slug = 'visible'),
          'quantity',
          1
        )
      ),
      'Customer',
      'Example',
      '+380671234567',
      'Odesa',
      'post_office',
      'Відділення 1',
      null,
      true,
      'card_online',
      false,
      null,
      '40000000-0000-4000-8000-000000000002'
    );

    raise exception 'Unavailable online payment method was accepted';
  exception
    when sqlstate '0A000' then null;
  end;
end;
$$;
rollback;

insert into public.orders (
  id,
  user_id,
  subtotal,
  total,
  customer_first_name,
  customer_last_name,
  customer_phone,
  delivery_city,
  delivery_method,
  delivery_details,
  payment_method
)
values (
  '20000000-0000-4000-8000-000000000001',
  '00000000-0000-4000-8000-000000000001',
  10,
  10,
  'Customer',
  'Example',
  '+380671234567',
  'Odesa',
  'post_office',
  'Відділення 1',
  'cash_on_delivery'
);

insert into public.orders (
  id,
  user_id,
  subtotal,
  total,
  customer_first_name,
  customer_last_name,
  customer_phone,
  delivery_city,
  delivery_method,
  delivery_details,
  payment_method
)
values (
  '20000000-0000-4000-8000-000000000002',
  '00000000-0000-4000-8000-000000000001',
  10,
  10,
  'Customer',
  'Example',
  '+380671234567',
  'Odesa',
  'post_office',
  'Відділення 1',
  'cash_on_delivery'
);

insert into public.order_items (
  order_id,
  product_id,
  product_name,
  unit_price,
  quantity
)
values (
  '20000000-0000-4000-8000-000000000002',
  (select id from public.products where slug = 'visible'),
  'Visible',
  10,
  1
);

insert into public.integration_outbox (
  id,
  event_type,
  payload,
  attempts,
  last_error
)
overriding system value
values (
  900001,
  'rls-admin-retry-test',
  '{"source":"rls_smoke"}'::jsonb,
  10,
  'Simulated delivery failure'
);

begin;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000002';
set local request.jwt.claims = '{"app_metadata":{"role":"admin"}}';
set local role authenticated;
select 1 / case when public.is_admin() then 1 else 0 end as admin_is_admin;
select 1 / case
  when public.set_customer_discount(
    '00000000-0000-4000-8000-000000000001',
    12.5
  ) = 12.5 then 1
  else 0
end as admin_sets_customer_discount;
select 1 / case
  when discount_percent = 12.5 then 1
  else 0
end as customer_discount_is_persisted
from public.profiles
where id = '00000000-0000-4000-8000-000000000001';
select 1 / case when count(*) = 2 then 1 else 0 end
  as admin_sees_draft_products
from public.products
where slug in ('visible', 'hidden');
update public.orders
set status = 'cancelled'
where id = '20000000-0000-4000-8000-000000000002';
select 1 / case
  when stock_quantity = 2 then 1
  else 0
end as cancellation_restores_reserved_inventory
from public.products
where slug = 'visible';
select 1 / case
  when inventory_reserved = false then 1
  else 0
end as cancellation_cannot_restore_inventory_twice
from public.orders
where id = '20000000-0000-4000-8000-000000000002';
update public.orders
set status = 'processing'
where id = '20000000-0000-4000-8000-000000000001';
update public.orders
set
  status = 'shipped',
  tracking_number = '20400000000000'
where id = '20000000-0000-4000-8000-000000000001';
update public.orders
set status = 'delivered'
where id = '20000000-0000-4000-8000-000000000001';
select 1 / case
  when status = 'delivered' then 1
  else 0
end as admin_advances_order_through_valid_statuses
from public.orders
where id = '20000000-0000-4000-8000-000000000001';
select 1 / case
  when order_count = 2
    and delivered_order_count = 1
    and delivered_total = 10
    and discount_total = 0
    and last_order_at is not null then 1
  else 0
end as admin_reads_customer_summary
from public.get_admin_customer_summary(
  '00000000-0000-4000-8000-000000000001'
);
select 1 / case
  when pending_order_count = 0
    and processing_order_count = 0
    and orders_30d_count = 1
    and revenue_30d = 10
    and customer_count = 1
    and low_stock_count = 1
    and out_of_stock_count = 0 then 1
  else 0
end as admin_reads_dashboard_summary
from public.get_admin_dashboard_summary();
select 1 / case
  when order_count = 2
    and order_total = 10 then 1
  else 0
end as admin_reads_order_summary
from public.get_admin_order_summary(null, null, null);
select 1 / case
  when count(*) = 5
    and sum(order_count) = 2
    and max(order_count) filter (where status = 'cancelled') = 1
    and max(order_count) filter (where status = 'delivered') = 1 then 1
  else 0
end as admin_reads_order_status_counts
from public.get_admin_order_status_counts(null, null);
select 1 / case
  when public.set_product_stock(
    (select id from public.products where slug = 'visible'),
    2,
    4
  ) then 1
  else 0
end as admin_updates_current_inventory;
select 1 / case
  when stock_quantity = 4 and in_stock then 1
  else 0
end as inventory_update_is_synchronized
from public.products
where slug = 'visible';
select 1 / case
  when not public.set_product_stock(
    (select id from public.products where slug = 'visible'),
    2,
    8
  ) then 1
  else 0
end as stale_inventory_update_is_rejected;
insert into public.products (
  id,
  category_id,
  name,
  slug,
  price,
  is_active,
  stock_quantity
)
values (
  '30000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000001',
  'Admin media slot test',
  'admin-media-slot-test',
  10,
  true,
  1
);
insert into public.product_media (
  product_id,
  object_key,
  kind,
  mime_type,
  sort_order
)
values
  (
    '30000000-0000-4000-8000-000000000001',
    'tests/admin-media-slot-0.jpg',
    'main',
    'image/jpeg',
    0
  ),
  (
    '30000000-0000-4000-8000-000000000001',
    'tests/admin-media-slot-1.jpg',
    'gallery',
    'image/jpeg',
    1
  ),
  (
    '30000000-0000-4000-8000-000000000001',
    'tests/admin-media-slot-2.jpg',
    'gallery',
    'image/jpeg',
    2
  );
select 1 / case
  when count(*) = 3 then 1
  else 0
end as admin_can_save_exactly_three_product_media_slots
from public.product_media
where product_id = '30000000-0000-4000-8000-000000000001';
do $$
begin
  begin
    insert into public.product_media (
      product_id,
      object_key,
      kind,
      mime_type,
      sort_order
    )
    values (
      '30000000-0000-4000-8000-000000000001',
      'tests/admin-media-slot-3.jpg',
      'gallery',
      'image/jpeg',
      3
    );

    raise exception 'A fourth product media slot was accepted';
  exception
    when check_violation then null;
  end;
end;
$$;
insert into public.categories (
  id,
  name,
  slug,
  is_active,
  sort_order
)
values (
  '40000000-0000-4000-8000-000000000001',
  'Admin CRUD category',
  'admin-crud-category',
  false,
  10
);
update public.categories
set
  is_active = true,
  name = 'Admin CRUD category updated'
where id = '40000000-0000-4000-8000-000000000001';
insert into public.products (
  id,
  category_id,
  name,
  slug,
  price,
  is_active,
  stock_quantity
)
values (
  '40000000-0000-4000-8000-000000000002',
  '40000000-0000-4000-8000-000000000001',
  'Admin CRUD product',
  'admin-crud-product',
  10,
  false,
  1
);
update public.products
set
  is_active = true,
  price = 12.5
where id = '40000000-0000-4000-8000-000000000002';
select 1 / case
  when (
    select name = 'Admin CRUD category updated' and is_active
    from public.categories
    where id = '40000000-0000-4000-8000-000000000001'
  ) and (
    select price = 12.5 and is_active
    from public.products
    where id = '40000000-0000-4000-8000-000000000002'
  ) then 1
  else 0
end as admin_can_create_and_update_catalog_records;
delete from public.products
where id = '40000000-0000-4000-8000-000000000002';
delete from public.categories
where id = '40000000-0000-4000-8000-000000000001';
select 1 / case
  when not exists (
    select 1
    from public.categories
    where id = '40000000-0000-4000-8000-000000000001'
  ) and not exists (
    select 1
    from public.products
    where id = '40000000-0000-4000-8000-000000000002'
  ) then 1
  else 0
end as admin_can_delete_catalog_records;
select 1 / case
  when count(*) = 4 then 1
  else 0
end as status_changes_notify_customer
from public.notifications
where order_id = '20000000-0000-4000-8000-000000000001';
do $$
begin
  begin
    update public.orders
    set status = 'processing'
    where id = '20000000-0000-4000-8000-000000000001';

    raise exception 'Invalid terminal status transition was accepted';
  exception
    when check_violation then null;
  end;
end;
$$;
select 1 / case
  when public.retry_admin_integration_event(900001) then 1
  else 0
end as admin_retries_failed_integration_event;
select 1 / case
  when not public.retry_admin_integration_event(900001) then 1
  else 0
end as integration_retry_is_idempotent;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000001';
set local request.jwt.claims =
  '{"sub":"00000000-0000-4000-8000-000000000001","app_metadata":{"role":"customer"}}';
select 1 / case
  when count(*) = 6 then 1
  else 0
end as customer_reads_own_notifications
from public.notifications;
update public.notifications
set read_at = now();
select 1 / case
  when count(*) = 6 and bool_and(read_at is not null) then 1
  else 0
end as customer_marks_own_notifications_read
from public.notifications;
select 1 / case
  when has_column_privilege(
    current_user,
    'public.notifications',
    'title',
    'UPDATE'
  ) = false then 1
  else 0
end as customer_cannot_edit_notification_content;
rollback;

select 1 / case
  when count(*) >= 16 and bool_and(relrowsecurity) then 1
  else 0
end
  as every_public_table_has_rls
from pg_class
where relnamespace = 'public'::regnamespace
  and relkind = 'r';

select 1 / case when count(*) = 0 then 1 else 0 end
  as service_tables_have_no_client_grants
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name in (
    'telegram_registration_challenges',
    'integration_outbox'
  )
  and grantee in ('anon', 'authenticated');

select 1 / case
  when not has_function_privilege(
      'anon',
      'public.consume_telegram_registration_challenge(bytea)',
      'EXECUTE'
    )
    and not has_function_privilege(
      'authenticated',
      'public.consume_telegram_registration_challenge(bytea)',
      'EXECUTE'
    ) then 1
  else 0
end as clients_cannot_consume_telegram_challenges;

select 1 / case
  when not has_function_privilege(
      'anon',
      'public.create_telegram_registration_challenge(bytea,bigint,bigint,text,timestamp with time zone)',
      'EXECUTE'
    )
    and not has_function_privilege(
      'authenticated',
      'public.create_telegram_registration_challenge(bytea,bigint,bigint,text,timestamp with time zone)',
      'EXECUTE'
    ) then 1
  else 0
end as clients_cannot_create_telegram_challenges;

select 1 / case
  when not has_function_privilege(
      'anon',
      'public.create_order(jsonb,text,text,text,text,public.delivery_method,text,text,boolean,public.payment_method,boolean,text,uuid)',
      'EXECUTE'
    )
    and has_function_privilege(
      'authenticated',
      'public.create_order(jsonb,text,text,text,text,public.delivery_method,text,text,boolean,public.payment_method,boolean,text,uuid)',
      'EXECUTE'
    ) then 1
  else 0
end as only_authenticated_clients_can_create_orders;

select 1 / case
  when not has_function_privilege(
      'anon',
      'public.save_default_checkout_address(text,text,text,text,public.delivery_method,text,text,boolean)',
      'EXECUTE'
    )
    and has_function_privilege(
      'authenticated',
      'public.save_default_checkout_address(text,text,text,text,public.delivery_method,text,text,boolean)',
      'EXECUTE'
    ) then 1
  else 0
end as only_authenticated_clients_can_save_checkout_address;

select 1 / case
  when not has_function_privilege(
      'anon',
      'public.cancel_own_order(uuid)',
      'EXECUTE'
    )
    and has_function_privilege(
      'authenticated',
      'public.cancel_own_order(uuid)',
      'EXECUTE'
    ) then 1
  else 0
end as only_authenticated_clients_can_cancel_own_orders;

select 1 / case
  when to_regprocedure(
    'public.create_order(jsonb,text,text,text,text,public.delivery_method,text,text,boolean,public.payment_method,boolean,text)'
  ) is null then 1
  else 0
end as legacy_order_function_is_removed;

select 1 / case
  when not has_function_privilege(
      'anon',
      'public.reserve_order_item_inventory()',
      'EXECUTE'
    )
    and not has_function_privilege(
      'authenticated',
      'public.reserve_order_item_inventory()',
      'EXECUTE'
    )
    and not has_function_privilege(
      'anon',
      'public.restore_cancelled_order_inventory()',
      'EXECUTE'
    )
    and not has_function_privilege(
      'authenticated',
      'public.restore_cancelled_order_inventory()',
      'EXECUTE'
    )
    and not has_function_privilege(
      'anon',
      'public.enqueue_cancelled_order_event()',
      'EXECUTE'
    )
    and not has_function_privilege(
      'authenticated',
      'public.enqueue_cancelled_order_event()',
      'EXECUTE'
    )
    and not has_function_privilege(
      'anon',
      'public.enforce_order_creation_rate_limit()',
      'EXECUTE'
    )
    and not has_function_privilege(
      'authenticated',
      'public.enforce_order_creation_rate_limit()',
      'EXECUTE'
    ) then 1
  else 0
end as clients_cannot_call_inventory_triggers;

select 1 / case
  when not has_function_privilege(
      'anon',
      'public.claim_integration_events(text,integer)',
      'EXECUTE'
    )
    and not has_function_privilege(
      'authenticated',
      'public.claim_integration_events(text,integer)',
      'EXECUTE'
    )
    and has_function_privilege(
      'service_role',
      'public.claim_integration_events(text,integer)',
      'EXECUTE'
    ) then 1
  else 0
end as only_service_role_can_claim_integration_events;

begin;
set local role service_role;
select public.create_telegram_registration_challenge(
  decode(repeat('ab', 32), 'hex'),
  123456789,
  123456789,
  '+380000000000',
  now() + interval '10 minutes'
);
select 1 / case when count(*) = 1 then 1 else 0 end
  as service_role_consumes_challenge_once
from public.consume_telegram_registration_challenge(
  decode(repeat('ab', 32), 'hex')
);
select 1 / case when count(*) = 0 then 1 else 0 end
  as consumed_challenge_cannot_be_reused
from public.consume_telegram_registration_challenge(
  decode(repeat('ab', 32), 'hex')
);
rollback;

select 1 / case when count(*) = 1 then 1 else 0 end
  as avatar_bucket_has_expected_upload_limits
from storage.buckets
where id = 'avatars'
  and public = true
  and file_size_limit = 3145728
  and allowed_mime_types @> array['image/jpeg', 'image/png', 'image/webp']
  and cardinality(allowed_mime_types) = 3;

select 1 / case when count(*) = 3 then 1 else 0 end
  as avatar_storage_policies_are_installed
from pg_policies
where schemaname = 'storage' and tablename = 'objects'
  and policyname in ('avatars_public_read', 'avatars_insert_own', 'avatars_update_own');
