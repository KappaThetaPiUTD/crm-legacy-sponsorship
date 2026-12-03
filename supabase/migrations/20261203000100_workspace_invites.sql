-- Invite people to a workspace by email.
-- Owners add an email; when that person signs in with a confirmed account using
-- the same email, accept_workspace_invites() adds them as a member.

create function public.is_workspace_owner(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.workspace_members
    where workspace_id = target and user_id = (select auth.uid()) and role = 'owner'
  );
$$;
revoke all on function public.is_workspace_owner(uuid) from public, anon;
grant execute on function public.is_workspace_owner(uuid) to authenticated;

create table public.workspace_invites (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  email text not null check (
    email = lower(btrim(email))
    and char_length(email) <= 254
    and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
  ),
  invited_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (workspace_id, email)
);

alter table public.workspace_invites enable row level security;
revoke all on public.workspace_invites from anon, authenticated;
grant select, insert, delete on public.workspace_invites to authenticated;

create policy invites_read on public.workspace_invites for select to authenticated
  using (public.is_workspace_owner(workspace_id));
create policy invites_insert on public.workspace_invites for insert to authenticated
  with check (public.is_workspace_owner(workspace_id) and invited_by = (select auth.uid()));
create policy invites_delete on public.workspace_invites for delete to authenticated
  using (public.is_workspace_owner(workspace_id));

-- Called by the app after sign-in. Only confirmed emails can claim an invite.
create function public.accept_workspace_invites() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := auth.uid();
  caller_email text;
  joined integer;
begin
  if caller is null then raise exception 'Sign in first'; end if;
  select lower(btrim(email)) into caller_email
  from auth.users where id = caller and email_confirmed_at is not null;
  if caller_email is null then return 0; end if;
  if not exists (select 1 from public.workspace_invites where email = caller_email) then return 0; end if;

  insert into public.profiles(id, full_name)
  select caller, left(coalesce(nullif(trim(raw_user_meta_data->>'full_name'), ''), 'Member'), 120)
  from auth.users where id = caller
  on conflict (id) do nothing;

  with accepted as (
    delete from public.workspace_invites where email = caller_email returning workspace_id
  )
  insert into public.workspace_members(workspace_id, user_id, role)
  select distinct workspace_id, caller, 'member' from accepted
  on conflict (workspace_id, user_id) do nothing;
  get diagnostics joined = row_count;
  return joined;
end $$;
revoke all on function public.accept_workspace_invites() from public, anon;
grant execute on function public.accept_workspace_invites() to authenticated;
