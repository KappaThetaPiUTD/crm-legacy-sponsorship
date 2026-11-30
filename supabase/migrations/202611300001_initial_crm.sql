begin;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(full_name) between 1 and 120)
);

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  type text not null default 'Student organization',
  initials text not null default 'EG',
  semester text not null default 'Spring 2026' check (char_length(trim(semester)) between 1 and 80),
  goal numeric(14,2) not null default 20000 check (goal >= 0),
  legacy_snapshot jsonb,
  created_at timestamptz not null default now()
);

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  primary key (workspace_id, user_id)
);
create index workspace_members_user_idx on public.workspace_members(user_id);

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 160),
  initials text not null default '',
  contact_name text not null default '',
  email text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  unique (workspace_id, id),
  unique (workspace_id, name)
);

create table public.follow_ups (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  company_id uuid not null,
  task text not null check (char_length(trim(task)) between 1 and 1000),
  due_date date,
  due_label text not null default '',
  tone text not null default 'later' check (tone in ('today', 'tomorrow', 'later')),
  completed boolean not null default false,
  created_at timestamptz not null default now(),
  foreign key (workspace_id, company_id) references public.companies(workspace_id, id) on delete cascade
);

create table public.sponsorships (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  company_id uuid not null,
  title text not null check (char_length(trim(title)) between 1 and 160),
  stage text not null default 'Prospect' check (stage in ('Prospect', 'Contacted', 'In talks', 'Committed', 'Received')),
  amount numeric(14,2) not null default 0 check (amount >= 0),
  semester text not null check (char_length(trim(semester)) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (workspace_id, company_id) references public.companies(workspace_id, id) on delete cascade
);

create table public.renewals (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  company_id uuid not null,
  gave numeric(14,2) not null check (gave >= 0),
  period text not null,
  foreign key (workspace_id, company_id) references public.companies(workspace_id, id) on delete cascade
);

create table public.partnerships (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  company_id uuid not null,
  title text not null check (char_length(trim(title)) between 1 and 160),
  notes text not null default '',
  created_at timestamptz not null default now(),
  foreign key (workspace_id, company_id) references public.companies(workspace_id, id) on delete cascade
);

create table public.activity (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  entity text not null,
  entity_id uuid not null,
  action text not null,
  created_at timestamptz not null default now()
);
create index activity_workspace_date_idx on public.activity(workspace_id, created_at desc);

-- Membership is checked in the database, never from editable user metadata.
create function public.is_workspace_member(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.workspace_members where workspace_id = target and user_id = (select auth.uid()));
$$;
revoke all on function public.is_workspace_member(uuid) from public, anon;
grant execute on function public.is_workspace_member(uuid) to authenticated;

alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
create policy profiles_read on public.profiles for select to authenticated using (
  id = (select auth.uid()) or exists (
    select 1 from public.workspace_members m where m.user_id = profiles.id and public.is_workspace_member(m.workspace_id)
  )
);
create policy profiles_update on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy workspaces_read on public.workspaces for select to authenticated using (public.is_workspace_member(id));
create policy workspaces_update on public.workspaces for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy members_read on public.workspace_members for select to authenticated using (public.is_workspace_member(workspace_id));

-- Explicit grants also prevent owner/member changes through the browser API.
revoke all on public.profiles, public.workspaces, public.workspace_members from anon, authenticated;
grant select on public.profiles, public.workspaces, public.workspace_members to authenticated;
grant update(full_name) on public.profiles to authenticated;
grant update(name, type, initials, semester, goal) on public.workspaces to authenticated;

do $$
declare table_name text;
begin
  foreach table_name in array array['companies', 'follow_ups', 'sponsorships', 'renewals', 'partnerships'] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on public.%I from anon, authenticated', table_name);
    execute format('grant select, insert, update, delete on public.%I to authenticated', table_name);
    execute format('create policy workspace_access on public.%I for all to authenticated using (public.is_workspace_member(workspace_id)) with check (public.is_workspace_member(workspace_id))', table_name);
    execute format('create index %I on public.%I(workspace_id)', table_name || '_workspace_idx', table_name);
  end loop;
end $$;

alter table public.activity enable row level security;
revoke all on public.activity from anon, authenticated;
grant select on public.activity to authenticated;
create policy activity_read on public.activity for select to authenticated using (public.is_workspace_member(workspace_id));

create function public.record_crm_activity() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    -- Parent workspace/account deletion must not recreate a cascading child row.
    if not exists(select 1 from public.workspaces where id = old.workspace_id) then return old; end if;
    insert into public.activity(workspace_id, actor_id, entity, entity_id, action)
    values (old.workspace_id, auth.uid(), tg_table_name, old.id, lower(tg_op));
    return old;
  end if;
  insert into public.activity(workspace_id, actor_id, entity, entity_id, action)
  values (new.workspace_id, auth.uid(), tg_table_name, new.id, lower(tg_op));
  return new;
end $$;
revoke all on function public.record_crm_activity() from public, anon, authenticated;

create function public.stamp_sponsorship() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;
revoke all on function public.stamp_sponsorship() from public, anon, authenticated;
create trigger stamp_sponsorship before update on public.sponsorships for each row execute function public.stamp_sponsorship();

do $$
declare table_name text;
begin
  foreach table_name in array array['companies', 'follow_ups', 'sponsorships', 'renewals', 'partnerships'] loop
    execute format('create trigger crm_activity after insert or update or delete on public.%I for each row execute function public.record_crm_activity()', table_name);
  end loop;
end $$;

-- One atomic, idempotent onboarding operation. An account never joins a workspace by name.
create function public.create_workspace(p_name text, p_import_existing boolean default true) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := auth.uid();
  workspace uuid;
  company uuid;
  item jsonb;
  snapshot jsonb := '{"followUps":[{"id":"f1","company":"Texas Instruments","initials":"TI","task":"Send revised Gold tier proposal","due":"Due today","tone":"today"},{"id":"f2","company":"Raising Cane''s","initials":"RC","task":"Follow up with Jamie about catering","due":"Due tomorrow","tone":"tomorrow"},{"id":"f3","company":"Capital Factory","initials":"CF","task":"Schedule intro call with Rachel","due":"Fri, Apr 18","tone":"later"}],"navCounts":{"pipeline":10,"partnerships":2,"followUps":4},"org":{"name":"Kappa Theta Pi","type":"Student organization","initials":"KΘΠ"},"pipeline":[{"stage":"Prospect","count":2,"amount":7500,"color":"#64748b"},{"stage":"Contacted","count":2,"amount":1750,"color":"#2563eb"},{"stage":"In talks","count":2,"amount":5500,"color":"#d97706"},{"stage":"Committed","count":2,"amount":4500,"color":"#7c3aed"},{"stage":"Received","count":2,"amount":11250,"color":"#16a34a"}],"renewalTotal":6,"renewals":[{"company":"PepsiCo","initials":"PE","gave":2500,"when":"Fall 2025"},{"company":"State Farm","initials":"SF","gave":1000,"when":"Spring 2025"},{"company":"JPMorgan Chase","initials":"JC","gave":750,"when":"Fall 2025"}],"semester":"Spring 2026","stats":{"received":11250,"receivedChange":18.4,"committed":15750,"awaiting":4500,"activeRequests":10,"movedThisWeek":4,"allTime":48650,"sponsorCount":32,"goal":20000},"user":{"name":"Andrew John","role":"Pledge","initials":"AJ"}}'::jsonb;
begin
  if caller is null then raise exception 'Sign in first'; end if;
  if p_name is null or char_length(trim(p_name)) not between 1 and 120 then raise exception 'Organization name must be 1–120 characters'; end if;
  perform pg_advisory_xact_lock(hashtextextended(caller::text, 0));
  select id into workspace from public.workspaces where owner_id = caller;
  if workspace is not null then return workspace; end if;
  insert into public.profiles(id, full_name)
  select caller, left(coalesce(nullif(trim(raw_user_meta_data->>'full_name'), ''), 'Member'), 120) from auth.users where id = caller
  on conflict (id) do nothing;
  insert into public.workspaces(owner_id, name, initials, legacy_snapshot)
  values(caller, trim(p_name), case when p_import_existing and trim(p_name) = snapshot->'org'->>'name' then snapshot->'org'->>'initials' else upper(left(trim(p_name), 2)) end, case when p_import_existing then snapshot else null end)
  returning id into workspace;
  insert into public.workspace_members(workspace_id, user_id, role) values(workspace, caller, 'owner');
  if p_import_existing then
    for item in select value from jsonb_array_elements(snapshot->'followUps') loop
      insert into public.companies(workspace_id, name, initials) values(workspace, item->>'company', item->>'initials') returning id into company;
      insert into public.follow_ups(workspace_id, company_id, task, due_label, tone)
      values(workspace, company, item->>'task', item->>'due', item->>'tone');
    end loop;
    for item in select value from jsonb_array_elements(snapshot->'renewals') loop
      insert into public.companies(workspace_id, name, initials) values(workspace, item->>'company', item->>'initials') returning id into company;
      insert into public.renewals(workspace_id, company_id, gave, period)
      values(workspace, company, (item->>'gave')::numeric, item->>'when');
    end loop;
  end if;
  return workspace;
end $$;
revoke all on function public.create_workspace(text, boolean) from public, anon;
grant execute on function public.create_workspace(text, boolean) to authenticated;

commit;
