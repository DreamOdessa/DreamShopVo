begin;

set local lock_timeout = '10s';
set local statement_timeout = '2min';

insert into public.site_settings (key, value, is_public) values
  ('community.reviews', 'false', true),
  ('community.review_photos', 'false', true),
  ('community.restock', 'false', true)
on conflict (key) do nothing;

create function public.community_feature_enabled(p_key text)
returns boolean
language sql stable security invoker set search_path = ''
as $$
  select exists (
    select 1 from public.site_settings
    where key = p_key and is_public and value = 'true'::jsonb
    and key in ('community.reviews', 'community.review_photos', 'community.restock')
  );
$$;
revoke all on function public.community_feature_enabled(text) from public;
grant execute on function public.community_feature_enabled(text) to anon, authenticated;

create table public.product_reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  body text not null check (length(btrim(body)) between 10 and 1200),
  has_photo boolean not null default false,
  moderation_status text not null default 'pending'
    check (moderation_status in ('pending', 'published', 'rejected')),
  created_at timestamptz not null default now(),
  unique (user_id, product_id)
);
create index product_reviews_moderation_idx
  on public.product_reviews (moderation_status, created_at);
create index product_reviews_product_published_idx
  on public.product_reviews (product_id, created_at desc)
  where moderation_status = 'published';
alter table public.product_reviews enable row level security;

revoke all on public.product_reviews from public, anon, authenticated;
-- Customer IDs are never part of the public/authenticated review read model.
grant select (id, product_id, rating, body, has_photo, moderation_status, created_at)
  on public.product_reviews to anon, authenticated;
grant insert (id, product_id, rating, body, has_photo)
  on public.product_reviews to authenticated;
grant update (moderation_status), delete on public.product_reviews to authenticated;

create policy product_reviews_read_published
on public.product_reviews for select to anon, authenticated
using (
  moderation_status = 'published'
  and (select public.community_feature_enabled('community.reviews'))
  and exists (
    select 1 from public.products p join public.categories c on c.id = p.category_id
    where p.id = product_id and p.is_active and c.is_active
  )
);
create policy product_reviews_read_own_or_admin
on public.product_reviews for select to authenticated
using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy product_reviews_insert_delivered_customer
on public.product_reviews for insert to authenticated
with check (
  user_id = (select auth.uid()) and moderation_status = 'pending'
  and (select public.community_feature_enabled('community.reviews'))
  and (not has_photo or (select public.community_feature_enabled('community.review_photos')))
  and exists (
    select 1 from public.orders o join public.order_items i on i.order_id = o.id
    where o.user_id = (select auth.uid()) and o.status = 'delivered'
      and i.product_id = product_reviews.product_id
  )
  and exists (
    select 1 from public.products p join public.categories c on c.id = p.category_id
    where p.id = product_reviews.product_id and p.is_active and c.is_active
  )
);
create policy product_reviews_admin_moderate
on public.product_reviews for update to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));
create policy product_reviews_delete_own
on public.product_reviews for delete to authenticated
using (user_id = (select auth.uid()));

-- Scoped lookup avoids granting clients SELECT on author IDs just to find their own row.
create function public.my_product_review(p_product_id uuid)
returns table (id uuid, moderation_status text, has_photo boolean)
language sql stable security definer set search_path = ''
as $$
  select r.id, r.moderation_status, r.has_photo
  from public.product_reviews r
  where auth.uid() is not null and r.user_id = auth.uid() and r.product_id = p_product_id;
$$;
revoke all on function public.my_product_review(uuid) from public;
grant execute on function public.my_product_review(uuid) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-review-photos', 'product-review-photos', false, 524288, array['image/webp'])
on conflict (id) do nothing;

-- The object name is a review ID, not an account ID. These narrowly scoped checks
-- do not reveal private review metadata; public access requires explicit moderation.
create function public.review_photo_allowed(p_name text, p_action text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((
    select case p_action
      when 'insert' then
        r.user_id = auth.uid() and r.moderation_status = 'pending'
        and public.community_feature_enabled('community.reviews')
        and public.community_feature_enabled('community.review_photos')
      when 'delete' then r.user_id = auth.uid()
      when 'select' then
        r.user_id = auth.uid() or public.is_admin()
        or (r.moderation_status = 'published' and p.is_active and c.is_active
          and public.community_feature_enabled('community.reviews')
          and public.community_feature_enabled('community.review_photos'))
      else false
    end
    from public.product_reviews r join public.products p on p.id = r.product_id
    join public.categories c on c.id = p.category_id
    where r.id = case when p_name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$'
      then left(p_name, 36)::uuid else null end
    and r.has_photo
  ), false);
$$;
revoke all on function public.review_photo_allowed(text, text) from public;
grant execute on function public.review_photo_allowed(text, text) to anon, authenticated;

create policy product_review_photos_select_visible
on storage.objects for select to anon, authenticated
using (bucket_id = 'product-review-photos' and public.review_photo_allowed(name, 'select'));
create policy product_review_photos_insert_own
on storage.objects for insert to authenticated
with check (bucket_id = 'product-review-photos' and public.review_photo_allowed(name, 'insert'));
create policy product_review_photos_delete_own
on storage.objects for delete to authenticated
using (bucket_id = 'product-review-photos' and public.review_photo_allowed(name, 'delete'));

create table public.product_restock_subscriptions (
  product_id uuid not null references public.products(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (product_id, user_id)
);
create index product_restock_subscriptions_user_idx
  on public.product_restock_subscriptions (user_id, product_id);
alter table public.product_restock_subscriptions enable row level security;
revoke all on public.product_restock_subscriptions from public, anon, authenticated;
grant select (product_id), insert (product_id), delete
  on public.product_restock_subscriptions to authenticated;

create policy product_restock_read_own
on public.product_restock_subscriptions for select to authenticated
using (user_id = (select auth.uid()));
create policy product_restock_insert_own_unavailable
on public.product_restock_subscriptions for insert to authenticated
with check (
  user_id = (select auth.uid())
  and (select public.community_feature_enabled('community.restock'))
  and exists (
    select 1 from public.products p join public.categories c on c.id = p.category_id
    where p.id = product_id and p.is_active and c.is_active
      and (not p.in_stock or coalesce(p.stock_quantity, 1) = 0)
  )
);
create policy product_restock_delete_own
on public.product_restock_subscriptions for delete to authenticated
using (user_id = (select auth.uid()));

-- One-shot in-app notices only. Delivery and consumption are in the inventory
-- transaction; failures cannot silently consume a subscription.
create function public.notify_product_restock()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if not (
    new.is_active and new.in_stock and coalesce(new.stock_quantity, 1) > 0
    and not (old.is_active and old.in_stock and coalesce(old.stock_quantity, 1) > 0)
    and public.community_feature_enabled('community.restock')
    and exists (select 1 from public.categories where id = new.category_id and is_active)
  ) then return new;
  end if;

  with subscribers as (
    delete from public.product_restock_subscriptions where product_id = new.id
    returning user_id
  )
  insert into public.notifications (user_id, type, title, body, data, product_id)
  select user_id, 'system', 'Товар знову в наявності',
    format('«%s» знову доступний у каталозі.', new.name),
    jsonb_build_object('kind', 'product_restock', 'product_slug', new.slug), new.id
  from subscribers;
  return new;
end;
$$;
revoke all on function public.notify_product_restock() from public;
create trigger products_notify_restock
after update of in_stock, stock_quantity, is_active on public.products
for each row execute function public.notify_product_restock();

commit;
