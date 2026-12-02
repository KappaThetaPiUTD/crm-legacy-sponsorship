import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

const database = new PGlite()
const alice = '11111111-1111-4111-8111-111111111111'
const bob = '22222222-2222-4222-8222-222222222222'
let aliceWorkspace, bobWorkspace, aliceCompany
async function asUser(id, role = 'authenticated') {
  await database.exec(`reset role; set role ${role};`)
  await database.query("select set_config('request.jwt.claim.sub', $1, false)", [id || ''])
}
async function one(sql, params = []) { return (await database.query(sql, params)).rows[0] }

before(async () => {
  // Minimal Supabase auth contract; the actual migration runs unchanged in PostgreSQL.
  await database.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create schema auth;
    create table auth.users (id uuid primary key, raw_user_meta_data jsonb default '{}');
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
  `)
  await database.query('insert into auth.users(id, raw_user_meta_data) values ($1, $2), ($3, $4)', [alice, {full_name: 'Alice'}, bob, {full_name: 'Bob', role: 'owner'}])
  const migrations = new URL('../migrations/', import.meta.url)
  for (const file of (await readdir(migrations)).filter(file => file.endsWith('.sql')).sort()) {
    await database.exec(await readFile(new URL(file, migrations), 'utf8'))
  }
})
after(async () => { await database.close() })

test('onboarding imports existing data atomically and is idempotent', async () => {
  await asUser(alice)
  aliceWorkspace = (await one("select public.create_workspace('Kappa Theta Pi', true) as id")).id
  assert.equal((await one("select public.create_workspace('Ignored duplicate', true) as id")).id, aliceWorkspace)
  assert.equal((await one('select count(*)::int as count from companies')).count, 6)
  assert.equal((await one('select count(*)::int as count from follow_ups')).count, 3)
  assert.equal((await one('select count(*)::int as count from renewals')).count, 3)
  const snapshot = (await one('select legacy_snapshot from workspaces')).legacy_snapshot
  assert.equal(snapshot.stats.received, 11250)
  assert.equal(snapshot.user.name, 'Andrew John')
  assert.equal(snapshot.renewalTotal, 6)
  assert.equal(snapshot.navCounts.followUps, 4)
  assert.equal(snapshot.pipeline.length, 5)
  assert.equal((await one('select full_name from profiles')).full_name, 'Alice')
  aliceCompany = (await one('select id from companies limit 1')).id
})

test('a second account starts empty and cannot read another workspace', async () => {
  await asUser(bob)
  assert.equal((await one('select count(*)::int as count from workspaces')).count, 0)
  bobWorkspace = (await one("select public.create_workspace('Second organization', false) as id")).id
  for (const table of ['companies', 'follow_ups', 'sponsorships', 'renewals', 'partnerships', 'activity']) {
    assert.equal((await one(`select count(*)::int as count from ${table}`)).count, 0, table)
  }
  assert.equal((await one('select count(*)::int as count from profiles')).count, 1)
  assert.equal((await one('select count(*)::int as count from workspace_members')).count, 1)
})

test('cross-workspace writes and forged memberships are rejected', async () => {
  await asUser(bob)
  await assert.rejects(database.query('insert into companies(workspace_id, name) values ($1, $2)', [aliceWorkspace, 'Intrusion']), /row-level security/)
  const changed = await database.query('update companies set name = $1 where id = $2 returning id', ['Intrusion', aliceCompany])
  assert.equal(changed.rows.length, 0)
  await assert.rejects(database.query('insert into workspace_members(workspace_id, user_id, role) values ($1, $2, $3)', [aliceWorkspace, bob, 'owner']), /permission denied/)
  await assert.rejects(database.query('update workspaces set owner_id = $1 where id = $2', [bob, aliceWorkspace]), /permission denied/)
  await assert.rejects(database.query("update workspaces set legacy_snapshot = '{}' where id = $1", [bobWorkspace]), /permission denied/)
})

test('foreign keys prevent attaching an inaccessible company to an owned workspace', async () => {
  await asUser(bob)
  await assert.rejects(database.query('insert into follow_ups(workspace_id, company_id, task) values ($1, $2, $3)', [bobWorkspace, aliceCompany, 'Bad reference']), /foreign key/)
})

test('follow-up updates persist and create an immutable audit entry', async () => {
  await asUser(alice)
  const row = await one('select id from follow_ups limit 1')
  await database.query('update follow_ups set completed = true where id = $1', [row.id])
  assert.equal((await one('select completed from follow_ups where id = $1', [row.id])).completed, true)
  assert.equal((await one("select count(*)::int as count from activity where entity_id = $1 and action = 'update'", [row.id])).count, 1)
  await assert.rejects(database.exec('delete from activity'), /permission denied/)
})

test('CRM records enforce amounts, stages, and required values', async () => {
  await asUser(alice)
  const insert = 'insert into sponsorships(workspace_id, company_id, title, amount, stage, semester) values ($1, $2, $3, $4, $5, $6) returning id'
  await assert.rejects(database.query(insert, [aliceWorkspace, aliceCompany, 'Invalid amount', -1, 'Prospect', 'Spring 2026']), /check constraint/)
  await assert.rejects(database.query(insert, [aliceWorkspace, aliceCompany, 'Invalid stage', 100, 'Fake', 'Spring 2026']), /check constraint/)
  const record = await one(insert, [aliceWorkspace, aliceCompany, 'Gold sponsor', 200, 'Committed', 'Spring 2026'])
  await database.query("update sponsorships set stage = 'Received' where id = $1", [record.id])
  assert.equal((await one('select stage from sponsorships where id = $1', [record.id])).stage, 'Received')
  await assert.rejects(database.query('insert into companies(workspace_id, name) values ($1, $2)', [aliceWorkspace, '   ']), /check constraint/)
})

test('anonymous access is denied for every app table and onboarding RPC', async () => {
  await asUser(null, 'anon')
  for (const table of ['workspaces', 'profiles', 'workspace_members', 'companies', 'follow_ups', 'sponsorships', 'renewals', 'partnerships', 'activity']) {
    await assert.rejects(database.exec(`select * from ${table}`), /permission denied/, table)
  }
  await assert.rejects(database.exec("select public.create_workspace('Anonymous', true)"), /permission denied/)
})

test('an authenticated role without a user ID cannot create a workspace', async () => {
  await asUser(null)
  await assert.rejects(database.exec("select public.create_workspace('Anonymous', true)"), /Sign in first/)
})

test('account deletion cascades without audit triggers blocking cleanup', async () => {
  await database.exec('reset role')
  await database.query("select set_config('request.jwt.claim.sub', '', false)")
  await database.query('delete from auth.users where id = $1', [alice])
  assert.equal((await one('select count(*)::int as count from workspaces where id = $1', [aliceWorkspace])).count, 0)
  assert.equal((await one('select count(*)::int as count from companies where workspace_id = $1', [aliceWorkspace])).count, 0)
})
