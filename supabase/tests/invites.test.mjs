import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

const database = new PGlite()
const owner = '11111111-1111-4111-8111-111111111111'
const invitee = '22222222-2222-4222-8222-222222222222'
const unconfirmed = '33333333-3333-4333-8333-333333333333'
const outsider = '44444444-4444-4444-8444-444444444444'
let workspace

async function asUser(id) {
  await database.exec('reset role; set role authenticated;')
  await database.query("select set_config('request.jwt.claim.sub', $1, false)", [id])
}
async function one(sql, params = []) { return (await database.query(sql, params)).rows[0] }
const count = async (sql, params) => (await one(sql, params)).count

before(async () => {
  // Minimal Supabase auth contract, including email confirmation.
  await database.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create schema auth;
    create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz, raw_user_meta_data jsonb default '{}');
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
  `)
  await database.query(
    `insert into auth.users(id, email, email_confirmed_at, raw_user_meta_data) values
      ($1, 'owner@utdallas.edu', now(), '{"full_name":"Owner"}'),
      ($2, 'New.Member@UTDallas.edu', now(), '{"full_name":"New Member"}'),
      ($3, 'pending@utdallas.edu', null, '{"full_name":"Pending"}'),
      ($4, 'outsider@utdallas.edu', now(), '{"full_name":"Outsider"}')`,
    [owner, invitee, unconfirmed, outsider],
  )
  for (const file of ['202611300001_initial_crm.sql', '20261203000100_workspace_invites.sql']) {
    await database.exec(await readFile(new URL(`../migrations/${file}`, import.meta.url), 'utf8'))
  }
  await asUser(owner)
  workspace = (await one("select public.create_workspace('Kappa Theta Pi', false) as id")).id
})
after(async () => { await database.close() })

test('an owner can invite by email and see pending invites', async () => {
  await asUser(owner)
  await database.query('insert into workspace_invites(workspace_id, email) values ($1, $2), ($1, $3)', [workspace, 'new.member@utdallas.edu', 'pending@utdallas.edu'])
  assert.equal(await count('select count(*)::int as count from workspace_invites'), 2)
})

test('invites reject bad or non-lowercase emails and duplicates', async () => {
  await asUser(owner)
  await assert.rejects(database.query('insert into workspace_invites(workspace_id, email) values ($1, $2)', [workspace, 'not-an-email']), /check constraint/)
  await assert.rejects(database.query('insert into workspace_invites(workspace_id, email) values ($1, $2)', [workspace, 'Mixed@Case.edu']), /check constraint/)
  await assert.rejects(database.query('insert into workspace_invites(workspace_id, email) values ($1, $2)', [workspace, 'new.member@utdallas.edu']), /duplicate key/)
})

test('non-owners cannot read, add or remove invites', async () => {
  await asUser(outsider)
  assert.equal(await count('select count(*)::int as count from workspace_invites'), 0)
  await assert.rejects(database.query('insert into workspace_invites(workspace_id, email) values ($1, $2)', [workspace, 'sneaky@utdallas.edu']), /row-level security/)
  const removed = await database.query('delete from workspace_invites returning id')
  assert.equal(removed.rows.length, 0)
  assert.equal(await one('select public.accept_workspace_invites() as n').then((r) => r.n), 0)
  assert.equal(await count('select count(*)::int as count from workspaces'), 0)
})

test('an unconfirmed email cannot claim an invite', async () => {
  await asUser(unconfirmed)
  assert.equal((await one('select public.accept_workspace_invites() as n')).n, 0)
  assert.equal(await count('select count(*)::int as count from workspaces'), 0)
})

test('the invited person joins as a member on sign-in, matching email case-insensitively', async () => {
  await asUser(invitee)
  assert.equal((await one('select public.accept_workspace_invites() as n')).n, 1)
  assert.equal((await one('select id from workspaces')).id, workspace)
  assert.equal((await one('select role from workspace_members where user_id = $1', [invitee])).role, 'member')
  assert.equal((await one('select full_name from profiles where id = $1', [invitee])).full_name, 'New Member')
  assert.equal((await one('select public.accept_workspace_invites() as n')).n, 0)
})

test('a member who is not the owner still cannot manage invites', async () => {
  await asUser(invitee)
  assert.equal(await count('select count(*)::int as count from workspace_invites'), 0)
  await assert.rejects(database.query('insert into workspace_invites(workspace_id, email) values ($1, $2)', [workspace, 'friend@utdallas.edu']), /row-level security/)
})

test('accepted invites are removed and owners can cancel the rest', async () => {
  await asUser(owner)
  assert.deepEqual((await database.query('select email from workspace_invites')).rows, [{ email: 'pending@utdallas.edu' }])
  await database.query('delete from workspace_invites where email = $1', ['pending@utdallas.edu'])
  assert.equal(await count('select count(*)::int as count from workspace_invites'), 0)
})
