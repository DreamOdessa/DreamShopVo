-- Editorial entries contain only store-authored, public-ready copy. Drafts are admin-only.
create table public.store_editorial_entries (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'recipe' check (kind in ('recipe', 'serving')),
  title text not null check (char_length(btrim(title)) between 3 and 100),
  description text not null check (char_length(btrim(description)) between 3 and 400),
  ingredients text[] not null default '{}' check (cardinality(ingredients) <= 25 and array_position(ingredients, null) is null),
  steps text[] not null default '{}' check (cardinality(steps) <= 25 and array_position(steps, null) is null),
  serving_tip text not null default '' check (char_length(serving_tip) <= 650),
  category_id uuid references public.categories(id) on delete set null,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (kind <> 'recipe' or (cardinality(ingredients) > 0 and cardinality(steps) > 0)),
  check (kind <> 'serving' or char_length(btrim(serving_tip)) > 0),
  check (char_length(array_to_string(ingredients, E'\n')) <= 3000),
  check (char_length(array_to_string(steps, E'\n')) <= 5000)
);
alter table public.store_editorial_entries enable row level security;
revoke all on public.store_editorial_entries from public, anon, authenticated;
grant select on public.store_editorial_entries to anon, authenticated;
grant insert, update, delete on public.store_editorial_entries to authenticated;

create policy "Published store editorial is public"
on public.store_editorial_entries for select to anon, authenticated using (published);

create policy "Only admins manage store editorial"
on public.store_editorial_entries for all to authenticated
using ((select public.is_admin())) with check ((select public.is_admin()));

create index store_editorial_published_recent_idx
on public.store_editorial_entries (created_at desc, id) where published;
create index store_editorial_category_idx
on public.store_editorial_entries (category_id) where category_id is not null;

create trigger store_editorial_entries_set_updated_at
before update on public.store_editorial_entries
for each row execute function public.set_updated_at();
