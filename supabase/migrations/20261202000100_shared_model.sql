-- Add the shared CRM model after the deployed workspace-based initial migration.
-- Preserve existing fields, workspace policies, onboarding, and sponsorship records.
begin;
do $$
begin
  if to_regclass('public.workspaces') is null or to_regclass('public.workspace_members') is null
     or to_regclass('public.follow_ups') is null then
    raise exception 'Apply 202611300001_initial_crm.sql before the shared model migration';
  end if;
end $$;

alter table public.companies
  add column industry text,
  add column website text,
  add column archived_at timestamptz,
  add column contact_phone text,
  add column updated_at timestamptz not null default now();

create type public.pipeline_stage as enum ('prospect','contacted','in_talks','committed','received');
create type public.sponsor_tier as enum ('unknown','bronze','silver','gold','partner');

create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  company_id uuid not null,
  name text not null check (length(btrim(name)) > 0),
  title text,
  email text,
  phone text,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (workspace_id,company_id) references public.companies(workspace_id,id)
);

create table public.semesters (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null check (length(btrim(name)) > 0),
  starts_on date not null,
  ends_on date not null,
  fundraising_goal numeric(12,2) not null default 0
    check (fundraising_goal >= 0 and fundraising_goal < 10000000000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id,id),
  unique (workspace_id,name),
  check (ends_on >= starts_on)
);

create table public.sponsorship_requests (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  company_id uuid not null,
  semester_id uuid not null,
  owner_id uuid,
  stage public.pipeline_stage not null default 'prospect',
  amount numeric(12,2) not null default 0 check (amount >= 0 and amount < 10000000000),
  tier public.sponsor_tier not null default 'unknown',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (workspace_id,company_id) references public.companies(workspace_id,id),
  foreign key (workspace_id,semester_id) references public.semesters(workspace_id,id),
  foreign key (workspace_id,owner_id) references public.workspace_members(workspace_id,user_id)
    on delete set null (owner_id)
);

-- Extend the existing task table without replacing its API or access policies.
alter table public.follow_ups
  add column assignee_id uuid,
  add column completed_at timestamptz,
  add column updated_at timestamptz not null default now(),
  add foreign key (workspace_id,assignee_id) references public.workspace_members(workspace_id,user_id)
    on delete set null (assignee_id);
-- The original schema did not record completion times. Leave old timestamps
-- unknown rather than inventing them. Reopening always clears the timestamp.
alter table public.follow_ups add constraint follow_up_completion_consistent
  check (completed or completed_at is null);

create index contacts_company_idx on public.contacts(workspace_id,company_id);
create index requests_company_semester_idx on public.sponsorship_requests(workspace_id,company_id,semester_id);
create index requests_semester_stage_idx on public.sponsorship_requests(workspace_id,semester_id,stage);
create index requests_owner_idx on public.sponsorship_requests(workspace_id,owner_id);
create index follow_ups_assignee_due_idx on public.follow_ups(workspace_id,assignee_id,due_date) where not completed;
create index companies_name_idx on public.companies(workspace_id,lower(name));

-- Copy actual contact details without inventing requests or historical amounts.
insert into public.contacts(workspace_id,company_id,name,email,phone,notes)
select workspace_id,id,coalesce(nullif(btrim(contact_name),''),name || ' contact'),
       nullif(email,''),contact_phone,'Imported from the original company contact fields.'
from public.companies
where nullif(btrim(contact_name),'') is not null or nullif(btrim(email),'') is not null;

create function public.touch_sponsorship_row()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end;
$$;
create function public.prepare_sponsorship_follow_up()
returns trigger language plpgsql set search_path = '' as $$
begin
  if not new.completed then new.completed_at = null;
  elsif tg_op = 'INSERT' then new.completed_at = now();
  elsif not old.completed then new.completed_at = now();
  else new.completed_at = old.completed_at; end if;
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['companies','contacts','semesters','sponsorship_requests','follow_ups'] loop
    execute format('create trigger shared_model_updated_at before update on public.%I for each row execute function public.touch_sponsorship_row()',t);
  end loop;
end $$;
create trigger follow_up_completion before insert or update on public.follow_ups
for each row execute function public.prepare_sponsorship_follow_up();
revoke all on function public.touch_sponsorship_row(),public.prepare_sponsorship_follow_up() from public,anon,authenticated;

-- New feature tables remain private until their UI integration and access
-- policies are reviewed. Existing CRM grants and policies remain unchanged.
do $$
declare t text;
begin
  foreach t in array array['contacts','semesters','sponsorship_requests'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on table public.%I from public,anon,authenticated',t);
  end loop;
end $$;
commit;
