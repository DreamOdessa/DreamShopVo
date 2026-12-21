-- Run after applying all migrations. All modifications roll back.
begin;

do $$
begin
  if exists (select 1 from public.loyalty_program_settings where enabled or tiers <> '[]'::jsonb) then
    raise exception 'Loyalty must start disabled without fictional tiers';
  end if;
  if has_table_privilege('anon', 'public.loyalty_program_settings', 'select') then
    raise exception 'Anonymous visitors must not read loyalty settings';
  end if;
end;
$$;

set local role authenticated;
select set_config('request.jwt.claims', '{"app_metadata":{"role":"customer"}}', true);
do $$
declare
  touched integer;
begin
  if exists (select 1 from public.loyalty_program_settings) then
    raise exception 'Disabled tiers are private';
  end if;
  update public.loyalty_program_settings set enabled = true;
  get diagnostics touched = row_count;
  if touched <> 0 then
    raise exception 'A customer must not change settings';
  end if;
end;
$$;

select set_config('request.jwt.claims', '{"app_metadata":{"role":"admin"}}', true);
do $$
begin
  begin
    update public.loyalty_program_settings set enabled = true;
    raise exception 'An empty program must not be enabled';
  exception when check_violation then
    null;
  end;
  begin
    update public.loyalty_program_settings
    set tiers = '[{"name":"Test A","orders":4,"benefit":"test"},{"name":"Test B","orders":2,"benefit":"test"}]';
    raise exception 'Non-increasing thresholds must not be accepted';
  exception when check_violation then
    null;
  end;
  begin
    update public.loyalty_program_settings
    set tiers = '[{"name":"Test A","orders":null,"benefit":"test"}]';
    raise exception 'A malformed threshold must not be accepted';
  exception when check_violation then
    null;
  end;
  update public.loyalty_program_settings
  set enabled = true, tiers = '[{"name":"Test A","orders":4,"benefit":"test"}]';
end;
$$;

select set_config('request.jwt.claims', '{"app_metadata":{"role":"customer"}}', true);
do $$
begin
  if not exists (select 1 from public.loyalty_program_settings where enabled) then
    raise exception 'Authenticated customers must see the enabled program';
  end if;
end;
$$;

rollback;
