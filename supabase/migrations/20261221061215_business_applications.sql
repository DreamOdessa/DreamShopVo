begin;

set local lock_timeout = '10s';
set local statement_timeout = '2min';

create table public.business_applications (
  id uuid primary key default gen_random_uuid(),
  application_number bigint generated always as identity unique,
  user_id uuid not null references public.profiles(id) on delete cascade,
  venue_name text not null check (char_length(venue_name) between 2 and 160),
  venue_type text not null check (char_length(venue_type) between 2 and 100),
  city text not null check (char_length(city) between 2 and 100),
  address text not null check (char_length(address) between 4 and 300),
  audience text not null check (char_length(audience) between 2 and 1000),
  contact_name text not null check (char_length(contact_name) between 2 and 160),
  contact_phone text not null check (
    char_length(contact_phone) between 6 and 40
    and contact_phone ~ '^[+0-9(). -]+$'
    and length(regexp_replace(contact_phone, '[^0-9]', '', 'g')) between 6 and 20
  ),
  contact_email text check (
    char_length(contact_email) <= 254
    and contact_email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'
  ),
  website text check (char_length(website) <= 500),
  notes text check (char_length(notes) <= 2000),
  consent boolean not null check (consent),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  discount_percent integer check (discount_percent between 1 and 100),
  reviewer_note text check (char_length(reviewer_note) <= 1000),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  notification_status text not null default 'pending' check (notification_status in ('pending', 'sending', 'sent')),
  notification_attempts integer not null default 0,
  notify_after timestamptz not null default now(),
  notification_lease_id uuid,
  notification_lease_until timestamptz,
  notified_at timestamptz,
  check ((status = 'approved') = (discount_percent is not null)),
  check ((status = 'pending') = (reviewed_at is null)),
  check ((notification_status = 'sending') = (notification_lease_id is not null)),
  check ((notification_status = 'sending') = (notification_lease_until is not null)),
  check ((notification_status = 'sent') = (notified_at is not null))
);

create unique index business_applications_one_open_per_customer
  on public.business_applications (user_id) where status in ('pending', 'approved');
create index business_applications_customer_history
  on public.business_applications (user_id, created_at desc);
create index business_applications_review_queue
  on public.business_applications (status, created_at desc);
create index business_applications_notification_queue
  on public.business_applications (notify_after, application_number)
  where notification_status in ('pending', 'sending');

alter table public.business_applications enable row level security;
revoke all on public.business_applications from public, anon, authenticated, service_role;
grant select on public.business_applications to authenticated;

create policy "Applicants and administrators read business applications"
on public.business_applications for select to authenticated
using (user_id = (select auth.uid()) or (select public.is_admin()));

create function public.submit_business_application(fields jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  applicant uuid := auth.uid();
  result uuid;
begin
  if applicant is null then
    raise exception using errcode = '42501', message = 'Authentication required';
  end if;
  if jsonb_typeof(fields) is distinct from 'object' or fields -> 'consent' is distinct from 'true'::jsonb then
    raise exception using errcode = '22023', message = 'Business application consent is required';
  end if;

  if octet_length(fields::text) > 20000 or exists (
    select 1
    from unnest(array['venue_name','venue_type','city','address','audience','contact_name','contact_phone']) key
    where jsonb_typeof(fields -> key) is distinct from 'string'
  ) or exists (
    select 1 from unnest(array['contact_email','website','notes']) key
    where jsonb_typeof(fields -> key) not in ('string','null')
  ) then
    raise exception using errcode = '22023', message = 'Invalid business application data';
  end if;

  perform public.ensure_my_profile();
  -- Serialize submissions for a single customer, without locking unrelated accounts.
  perform 1 from public.profiles p where p.id = applicant and p.role <> 'admin' for update;
  if not found then
    raise exception using errcode = '42501', message = 'Customer profile is required';
  end if;
  if exists (
    select 1 from public.business_applications a
    where a.user_id = applicant and a.status in ('pending', 'approved')
  ) then
    raise exception using errcode = '23505', message = 'A pending or approved application already exists';
  end if;
  if (select count(*) from public.business_applications a
      where a.user_id = applicant and a.created_at >= now() - interval '24 hours') >= 3 then
    raise exception using errcode = '22023', message = 'Daily business application limit reached';
  end if;

  insert into public.business_applications (
    user_id, venue_name, venue_type, city, address, audience, contact_name, contact_phone,
    contact_email, website, notes, consent
  ) values (
    applicant, btrim(fields ->> 'venue_name'), btrim(fields ->> 'venue_type'),
    btrim(fields ->> 'city'), btrim(fields ->> 'address'), btrim(fields ->> 'audience'),
    btrim(fields ->> 'contact_name'), btrim(fields ->> 'contact_phone'),
    nullif(btrim(fields ->> 'contact_email'), ''), nullif(btrim(fields ->> 'website'), ''),
    nullif(btrim(fields ->> 'notes'), ''), true
  )
  returning id into result;
  return result;
end;
$$;

create function public.moderate_business_application(
  application_id uuid,
  decision text,
  percent integer default null,
  note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  reviewer uuid := auth.uid();
  applicant uuid;
begin
  if reviewer is null or not public.is_admin() then
    raise exception using errcode = '42501', message = 'Administrator access is required';
  end if;
  if decision is null or decision not in ('approved', 'rejected')
    or (decision = 'approved' and (percent is null or percent not between 1 and 100))
    or (decision = 'rejected' and percent is not null)
    or char_length(btrim(note)) > 1000
  then
    raise exception using errcode = '22023', message = 'Invalid moderation decision or discount';
  end if;

  perform public.ensure_my_profile();

  update public.business_applications a
  set status = decision,
      discount_percent = case when decision = 'approved' then percent else null end,
      reviewer_note = nullif(btrim(note), ''),
      reviewed_at = now(),
      reviewed_by = reviewer
  where a.id = application_id and a.status = 'pending'
  returning a.user_id into applicant;

  if not found then
    raise exception using errcode = 'P0002', message = 'Pending business application not found';
  end if;

  if decision = 'approved' then
    -- Use the existing account discount used by server-side checkout.
    -- Never lower a customer's existing discount when accepting an application.
    update public.profiles p
    set discount_percent = greatest(p.discount_percent, percent)
    where p.id = applicant and p.role <> 'admin';

    if not found then
      raise exception using errcode = 'P0002', message = 'Customer profile not found';
    end if;
  end if;
end;
$$;

create function public.claim_business_application_notifications(p_limit integer default 8)
returns table (application_id uuid, application_number bigint, claim_token uuid, attempts integer)
language sql
security definer
set search_path = ''
as $$
  with eligible as (
    select a.id
    from public.business_applications a
    where a.notify_after <= now()
      and (a.notification_status = 'pending' or
        (a.notification_status = 'sending' and a.notification_lease_until <= now()))
    order by a.notify_after, a.application_number
    limit greatest(0, least(coalesce(p_limit, 8), 20))
    for update skip locked
  )
  update public.business_applications a
  set notification_status = 'sending',
      notification_attempts = a.notification_attempts + 1,
      notification_lease_until = now() + interval '2 minutes',
      notification_lease_id = gen_random_uuid()
  from eligible e
  where a.id = e.id
  returning a.id, a.application_number, a.notification_lease_id, a.notification_attempts;
$$;

create function public.complete_business_application_notification(
  p_application_id uuid,
  p_claim_token uuid,
  p_sent boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_sent is null then
    return false;
  end if;

  update public.business_applications a
  set notification_status = case when p_sent then 'sent' else 'pending' end,
      notified_at = case when p_sent then now() else null end,
      notification_lease_until = null,
      notification_lease_id = null,
      notify_after = case when p_sent then now() else
        now() + make_interval(mins => (1 << least(a.notification_attempts, 6))) end
  where a.id = p_application_id
    and a.notification_status = 'sending'
    and a.notification_lease_id = p_claim_token;

  return found;
end;
$$;

revoke all on function public.submit_business_application(jsonb) from public, anon, authenticated, service_role;
revoke all on function public.moderate_business_application(uuid, text, integer, text) from public, anon, authenticated, service_role;
revoke all on function public.claim_business_application_notifications(integer) from public, anon, authenticated, service_role;
revoke all on function public.complete_business_application_notification(uuid, uuid, boolean) from public, anon, authenticated, service_role;
grant execute on function public.submit_business_application(jsonb) to authenticated;
grant execute on function public.moderate_business_application(uuid, text, integer, text) to authenticated;
grant execute on function public.claim_business_application_notifications(integer) to service_role;
grant execute on function public.complete_business_application_notification(uuid, uuid, boolean) to service_role;

commit;
