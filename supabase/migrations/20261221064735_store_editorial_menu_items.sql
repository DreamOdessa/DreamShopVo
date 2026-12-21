begin;

set local lock_timeout = '10s';
set local statement_timeout = '2min';

-- Keep the check private: it validates bounded inline data without consulting
-- any catalog rows, and must not be callable as a PostgREST RPC.
create function dreamshop_private.valid_editorial_linked_products(products jsonb)
returns boolean
language plpgsql
immutable
strict
set search_path = ''
as $$
declare
  item jsonb;
  product_key text;
  amount numeric;
  seen text[] := '{}';
begin
  if jsonb_typeof(products) <> 'array' then
    return false;
  end if;
  if jsonb_array_length(products) > 25 then
    return false;
  end if;

  for item in select value from jsonb_array_elements(products) loop
    if jsonb_typeof(item) <> 'object' then
      return false;
    end if;
    if item - array['product_id','quantity','label'] <> '{}'::jsonb
      or jsonb_typeof(item -> 'product_id') is distinct from 'string'
      or jsonb_typeof(item -> 'quantity') is distinct from 'number' then
      return false;
    end if;

    product_key := lower(item ->> 'product_id');
    if product_key !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
      or product_key = any(seen) then
      return false;
    end if;
    seen := array_append(seen, product_key);

    amount := (item ->> 'quantity')::numeric;
    if amount < 1 or amount > 99 or amount <> trunc(amount) then
      return false;
    end if;

    if item ? 'label' and (
      jsonb_typeof(item -> 'label') is distinct from 'string'
      or char_length(item ->> 'label') not between 1 and 160
      or (item ->> 'label') !~ '[^[:space:]]'
      or item ->> 'label' <> btrim(item ->> 'label')
    ) then
      return false;
    end if;
  end loop;
  return true;
end;
$$;

revoke all on function dreamshop_private.valid_editorial_linked_products(jsonb) from public, anon, authenticated;
grant execute on function dreamshop_private.valid_editorial_linked_products(jsonb) to authenticated, service_role;

-- Existing RLS policies continue to cover the new fields. Only admins may
-- write them; published rows alone are visible to public readers.
alter table public.store_editorial_entries
  add column photo_object_key text
    constraint store_editorial_photo_is_worker_object check (
      photo_object_key is null or photo_object_key ~
        '^categories/[0-9]{4}/(0[1-9]|1[0-2])/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}[.](avif|jpg|png|webp)$'
    ),
  add column linked_products jsonb not null default '[]'::jsonb
    constraint store_editorial_linked_products_shape
      check (dreamshop_private.valid_editorial_linked_products(linked_products));

comment on column public.store_editorial_entries.linked_products is
  'Editorial links with package counts. Resolve products using public catalog RLS; archive or deletion may leave a harmless unresolved reference.';
comment on column public.store_editorial_entries.photo_object_key is
  'Relative object key from authenticated Worker category-scope image uploads.';

commit;
