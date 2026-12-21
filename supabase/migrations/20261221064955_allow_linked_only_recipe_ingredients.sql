begin;

set local lock_timeout = '10s';
set local statement_timeout = '2min';

alter table public.store_editorial_entries
  add constraint store_editorial_recipe_requires_ingredients_and_steps
    check (
      kind <> 'recipe' or (
        cardinality(steps) > 0 and
        (cardinality(ingredients) > 0 or jsonb_array_length(linked_products) > 0)
      )
    ),
  drop constraint store_editorial_entries_check;

commit;
