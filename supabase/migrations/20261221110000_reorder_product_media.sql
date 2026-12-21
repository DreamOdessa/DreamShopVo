-- Swap or move two editable gallery slots in a single transaction. Files stay untouched.
create function public.reorder_product_media(
  p_product_id uuid,
  p_from_slot smallint,
  p_to_slot smallint,
  p_expected_source text,
  p_expected_target text
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_source public.product_media%rowtype;
  v_target public.product_media%rowtype;
begin
  if not (select public.is_admin()) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;

  if p_from_slot is null or p_to_slot is null
      or p_from_slot not between 0 and 2 or p_to_slot not between 0 and 2
      or p_from_slot = p_to_slot or p_expected_source is null then
    return false;
  end if;

  perform 1 from public.products where id = p_product_id for no key update;
  if not found then return false; end if;

  -- Serialize existing-slot edits with any replacement/removal of those rows.
  perform 1 from public.product_media
    where product_id = p_product_id and sort_order in (p_from_slot, p_to_slot)
    order by sort_order for update;

  select * into v_source from public.product_media
    where product_id = p_product_id and sort_order = p_from_slot;
  select * into v_target from public.product_media
    where product_id = p_product_id and sort_order = p_to_slot;

  if v_source.object_key is distinct from p_expected_source
      or v_target.object_key is distinct from p_expected_target then
    return false;
  end if;

  v_source.sort_order := p_to_slot;
  v_source.kind := (case when p_to_slot = 0 then 'main' else 'gallery' end)::public.media_kind;

  if v_target.id is null then
    update public.product_media
      set sort_order = v_source.sort_order, kind = v_source.kind
      where id = v_source.id;
  else
    -- The slot and main-photo indexes are non-deferrable, and every write is
    -- limited to slots 0–2. Reinsert the two locked rows in this transaction,
    -- preserving their IDs, object keys, metadata and timestamps.
    v_target.sort_order := p_from_slot;
    v_target.kind := (case when p_from_slot = 0 then 'main' else 'gallery' end)::public.media_kind;
    delete from public.product_media where id in (v_source.id, v_target.id);
    insert into public.product_media select (v_source).*;
    insert into public.product_media select (v_target).*;
  end if;

  return true;
end;
$$;

revoke all on function public.reorder_product_media(uuid, smallint, smallint, text, text)
  from public, anon;
grant execute on function public.reorder_product_media(uuid, smallint, smallint, text, text)
  to authenticated;
