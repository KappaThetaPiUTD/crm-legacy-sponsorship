import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

const migrationDir = new URL('../supabase/migrations/', import.meta.url)
const initial = await readFile(new URL('202611300001_initial_crm.sql', migrationDir), 'utf8')
const migration = await readFile(new URL('20261202000100_shared_model.sql', migrationDir), 'utf8')
const authStub = `
  create role anon; create role authenticated;
  create schema auth;
  create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as
    'select nullif(current_setting(''request.jwt.claim.sub'',true),'''')::uuid';
  grant usage on schema auth,public to anon,authenticated;
  grant execute on function auth.uid() to anon,authenticated;
`
const alice = '00000000-0000-0000-0000-000000000001'
const bob = '00000000-0000-0000-0000-000000000002'
const member = '00000000-0000-0000-0000-000000000003'
let db: PGlite
let workspace: string, otherWorkspace: string, company: string, otherCompany: string, semester: string, historicalTask: string
let originalPolicies: unknown[]
let originalActivityCount: number
async function one<T>(sql: string, args: unknown[] = []): Promise<T> {
  return (await db.query<T>(sql, args)).rows[0]
}
async function asUser(id: string) {
  await db.exec('reset role; set role authenticated;')
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [id])
}
before(async () => {
  db = new PGlite()
  await db.exec(authStub + initial)
  await db.query('insert into auth.users(id) values ($1),($2),($3)', [alice,bob,member])
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [alice])
  workspace = (await one<{id:string}>("select create_workspace('Existing organization',false) as id")).id
  company = (await one<{id:string}>("insert into companies(workspace_id,name,contact_name,email) values ($1,'Existing sponsor','Alex','alex@example.com') returning id", [workspace])).id
  historicalTask = (await one<{id:string}>("insert into follow_ups(workspace_id,company_id,task,completed,due_label) values ($1,$2,'Old completed task',true,'Date unknown') returning id", [workspace,company])).id
  await db.query("insert into sponsorships(workspace_id,company_id,title,semester,stage,amount) values ($1,$2,'Existing request','Spring 2026','Committed',2500)", [workspace,company])
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [bob])
  otherWorkspace = (await one<{id:string}>("select create_workspace('Other organization',false) as id")).id
  otherCompany = (await one<{id:string}>("insert into companies(workspace_id,name) values ($1,'Other sponsor') returning id", [otherWorkspace])).id
  await db.query("insert into profiles(id,full_name) values ($1,'Additional member')", [member])
  await db.query('insert into workspace_members(workspace_id,user_id) values ($1,$2)', [workspace,member])
  originalPolicies = (await db.query('select tablename,policyname,qual,with_check from pg_policies order by tablename,policyname')).rows
  originalActivityCount = (await one<{n:number}>('select count(*)::int as n from activity')).n
  await db.exec(migration)
  semester = (await one<{id:string}>("insert into semesters(workspace_id,name,starts_on,ends_on,fundraising_goal) values ($1,'Spring 2026','2026-01-01','2026-05-31',20000) returning id", [workspace])).id
})
after(async () => { await db?.close() })

test('migration filenames apply the initial schema before the shared model', async () => {
  const paths = (await readdir(migrationDir)).filter(p => p.endsWith('.sql')).sort()
  assert.deepEqual(paths, ['202611300001_initial_crm.sql','20261202000100_shared_model.sql'])
})

test('upgrade preserves original records, policies, and historical completion information', async () => {
  assert.deepEqual((await db.query('select tablename,policyname,qual,with_check from pg_policies order by tablename,policyname')).rows, originalPolicies)
  assert.equal((await one<{n:number}>('select count(*)::int as n from activity')).n, originalActivityCount)
  assert.deepEqual(await one('select completed,completed_at,due_date,due_label from follow_ups where id=$1',[historicalTask]), {completed:true,completed_at:null,due_date:null,due_label:'Date unknown'})
  const saved = await one<{stage:string;amount:string}>('select stage,amount from sponsorships where company_id=$1',[company])
  assert.equal(saved.stage,'Committed')
  assert.equal(Number(saved.amount),2500)
  assert.deepEqual((await db.query('select workspace_id,company_id,name,email from contacts')).rows,[{workspace_id:workspace,company_id:company,name:'Alex',email:'alex@example.com'}])
  assert.equal((await one<{n:number}>('select count(*)::int as n from sponsorship_requests')).n,0)
})

test('shared rows match actual company, profile, and follow-up columns', async () => {
  for (const [table,expected] of Object.entries({
    profiles:['id','full_name'],
    companies:['id','workspace_id','name','initials','contact_name','email','notes','created_at','industry','website','archived_at','contact_phone','updated_at'],
    follow_ups:['id','workspace_id','company_id','task','due_date','due_label','tone','completed','created_at','assignee_id','completed_at','updated_at'],
  })) {
    const {rows} = await db.query<{column_name:string}>("select column_name from information_schema.columns where table_schema='public' and table_name=$1",[table])
    assert.deepEqual(rows.map(r=>r.column_name).sort(),expected.sort())
  }
})

test('company name and workspace are required', async () => {
  await assert.rejects(db.query('insert into companies(workspace_id) values ($1)',[workspace]),/null/)
  await assert.rejects(db.query("insert into companies(workspace_id,name) values ($1,'   ')",[workspace]),/check/)
  await assert.rejects(db.exec("insert into companies(name) values ('No workspace')"),/null/)
})

test('request defaults and enum values match the shared TypeScript contract', async () => {
  const row = await one<{stage:string;amount:string;tier:string;owner_id:null}>('insert into sponsorship_requests(workspace_id,company_id,semester_id) values ($1,$2,$3) returning *',[workspace,company,semester])
  assert.equal(row.stage,'prospect'); assert.equal(Number(row.amount),0); assert.equal(row.tier,'unknown'); assert.equal(row.owner_id,null)
  assert.deepEqual((await db.query<{stage:string}>("select unnest(enum_range(null::pipeline_stage))::text as stage")).rows.map(r=>r.stage),['prospect','contacted','in_talks','committed','received'])
  await assert.rejects(db.query("insert into sponsorship_requests(workspace_id,company_id,semester_id,stage) values ($1,$2,$3,'in-talk')",[workspace,company,semester]),/enum/)
})

test('request requires workspace, company and semester IDs', async () => {
  await assert.rejects(db.query('insert into sponsorship_requests(workspace_id,company_id) values ($1,$2)',[workspace,company]),/null/)
  await assert.rejects(db.query('insert into sponsorship_requests(workspace_id,semester_id) values ($1,$2)',[workspace,semester]),/null/)
  await assert.rejects(db.query('insert into sponsorship_requests(company_id,semester_id) values ($1,$2)',[company,semester]),/null/)
})

test('money rejects negative, NaN and overflow values and uses decimal arithmetic', async () => {
  for (const amount of ['-0.01','NaN','10000000000']) {
    await assert.rejects(db.query('insert into sponsorship_requests(workspace_id,company_id,semester_id,amount) values ($1,$2,$3,$4)',[workspace,company,semester,amount]))
  }
  await assert.rejects(db.query("insert into semesters(workspace_id,name,starts_on,ends_on,fundraising_goal) values ($1,'Bad money','2026-01-01','2026-02-01',-1)",[workspace]),/check/)
  assert.equal((await one<{total:string}>("select (0.10::numeric(12,2)+0.20::numeric(12,2))::text as total")).total,'0.30')
})

test('foreign keys reject orphan and cross-workspace company and semester links', async () => {
  const absent='00000000-0000-0000-0000-000000000099'
  for (const badCompany of [absent,otherCompany]) {
    await assert.rejects(db.query("insert into contacts(workspace_id,company_id,name) values ($1,$2,'Person')",[workspace,badCompany]),/foreign key/)
    await assert.rejects(db.query('insert into sponsorship_requests(workspace_id,company_id,semester_id) values ($1,$2,$3)',[workspace,badCompany,semester]),/foreign key/)
  }
  const otherSemester=(await one<{id:string}>("insert into semesters(workspace_id,name,starts_on,ends_on) values ($1,'Other term','2026-01-01','2026-05-31') returning id",[otherWorkspace])).id
  await assert.rejects(db.query('insert into sponsorship_requests(workspace_id,company_id,semester_id) values ($1,$2,$3)',[workspace,company,otherSemester]),/foreign key/)
})

test('assignments require membership in the record workspace', async () => {
  await assert.rejects(db.query('insert into sponsorship_requests(workspace_id,company_id,semester_id,owner_id) values ($1,$2,$3,$4)',[workspace,company,semester,bob]),/foreign key/)
  await assert.rejects(db.query("insert into follow_ups(workspace_id,company_id,task,assignee_id) values ($1,$2,'Call',$3)",[workspace,company,bob]),/foreign key/)
})

test('semester dates are valid and names are unique within each workspace', async () => {
  await assert.rejects(db.query("insert into semesters(workspace_id,name,starts_on,ends_on) values ($1,'Reversed','2026-05-01','2026-01-01')",[workspace]),/check/)
  await assert.rejects(db.query("insert into semesters(workspace_id,name,starts_on,ends_on) values ($1,'Invalid','2026-02-30','2026-05-01')",[workspace]))
  await assert.rejects(db.query("insert into semesters(workspace_id,name,starts_on,ends_on) values ($1,'Spring 2026','2026-01-01','2026-05-31')",[workspace]),/unique/)
  await db.query("insert into semesters(workspace_id,name,starts_on,ends_on) values ($1,'Spring 2026','2026-01-01','2026-05-31')",[otherWorkspace])
})

test('company supports several contacts and requests in the same semester', async () => {
  await db.query("insert into contacts(workspace_id,company_id,name) values ($1,$2,'A'),($1,$2,'B')",[workspace,company])
  await db.query('insert into sponsorship_requests(workspace_id,company_id,semester_id) values ($1,$2,$3),($1,$2,$3)',[workspace,company,semester])
  assert.equal((await one<{n:number}>('select count(*)::int as n from contacts where company_id=$1',[company])).n,3)
})

test('contacts and requests prevent direct deletion of their linked company and semester', async () => {
  await assert.rejects(db.query('delete from companies where id=$1',[company]),/foreign key/)
  await assert.rejects(db.query('delete from semesters where id=$1',[semester]),/foreign key/)
})

test('archiving keeps linked records and updates timestamps', async () => {
  const row=await one<{archived_at:unknown;updated_at:unknown}>('update companies set archived_at=now() where id=$1 returning archived_at,updated_at',[company])
  assert.ok(row.archived_at); assert.ok(row.updated_at)
  assert.equal((await one<{n:number}>('select count(*)::int as n from contacts where company_id=$1',[company])).n,3)
})

test('completion records its time, preserves repeated completion, and clears on reopening', async () => {
  const task=await one<{id:string;completed:boolean;completed_at:null}>("insert into follow_ups(workspace_id,company_id,task) values ($1,$2,'Email') returning *",[workspace,company])
  assert.equal(task.completed,false); assert.equal(task.completed_at,null)
  const a=await one<{ts:string}>('update follow_ups set completed=true where id=$1 returning completed_at::text as ts',[task.id])
  const b=await one<{ts:string}>('update follow_ups set completed=true,completed_at=now() where id=$1 returning completed_at::text as ts',[task.id])
  assert.ok(a.ts); assert.equal(a.ts,b.ts)
  assert.equal((await one<{completed_at:null}>('update follow_ups set completed=false where id=$1 returning completed_at',[task.id])).completed_at,null)
  const complete=await one<{completed_at:unknown}>("insert into follow_ups(workspace_id,company_id,task,completed) values ($1,$2,'Already done',true) returning completed_at",[workspace,company])
  assert.ok(complete.completed_at)
})

test('follow-ups retain legacy due labels while enforcing nonblank tasks', async () => {
  await assert.rejects(db.query("insert into follow_ups(workspace_id,company_id,task) values ($1,$2,' ')",[workspace,company]),/check/)
  const row=await one<{due_date:null;due_label:string}>("insert into follow_ups(workspace_id,company_id,task,due_label) values ($1,$2,'Call','Due tomorrow') returning due_date,due_label",[workspace,company])
  assert.deepEqual(row,{due_date:null,due_label:'Due tomorrow'})
})

test('removing membership clears assignments without deleting sponsor records', async () => {
  const req=await one<{id:string}>('insert into sponsorship_requests(workspace_id,company_id,semester_id,owner_id) values ($1,$2,$3,$4) returning id',[workspace,company,semester,member])
  const task=await one<{id:string}>("insert into follow_ups(workspace_id,company_id,task,assignee_id) values ($1,$2,'Call',$3) returning id",[workspace,company,member])
  await db.query('delete from workspace_members where workspace_id=$1 and user_id=$2',[workspace,member])
  assert.equal((await one<{owner_id:null}>('select owner_id from sponsorship_requests where id=$1',[req.id])).owner_id,null)
  assert.equal((await one<{assignee_id:null}>('select assignee_id from follow_ups where id=$1',[task.id])).assignee_id,null)
})

test('new tables remain closed to public, anon and authenticated roles', async () => {
  for (const table of ['contacts','semesters','sponsorship_requests']) {
    const row=await one<{rls:boolean;anon_read:boolean;member_read:boolean}>("select relrowsecurity as rls,has_table_privilege('anon',oid,'SELECT') as anon_read,has_table_privilege('authenticated',oid,'SELECT') as member_read from pg_class where oid=$1::regclass",[table])
    assert.deepEqual(row,{rls:true,anon_read:false,member_read:false})
  }
})

test('existing authenticated writes, audit activity, and workspace isolation still work', async () => {
  try {
    await asUser(alice)
    await db.query("update companies set notes='Updated from the existing UI' where id=$1",[company])
    await db.query('update follow_ups set completed=false where id=$1',[historicalTask])
    assert.equal((await one<{n:number}>('select count(*)::int as n from activity where workspace_id=$1',[workspace])).n>0,true)
    await asUser(bob)
    assert.deepEqual((await db.query('select id from companies where id=$1',[company])).rows,[])
    assert.deepEqual((await db.query("update companies set notes='Denied' where id=$1 returning id",[company])).rows,[])
    await assert.rejects(db.query("insert into follow_ups(workspace_id,company_id,task) values ($1,$2,'Denied')",[workspace,company]),/row-level security/)
  } finally { await db.exec('reset role') }
})

test('new-account onboarding remains atomic and idempotent after the upgrade', async () => {
  const id='00000000-0000-0000-0000-000000000004'
  await db.query('insert into auth.users(id) values ($1)',[id])
  try {
    await asUser(id)
    const a=await one<{id:string}>("select create_workspace('Kappa Theta Pi',true) as id")
    const b=await one<{id:string}>("select create_workspace('Retry',true) as id")
    assert.equal(a.id,b.id)
    assert.equal((await one<{n:number}>('select count(*)::int as n from companies')).n,6)
    assert.equal((await one<{n:number}>('select count(*)::int as n from follow_ups')).n,3)
  } finally { await db.exec('reset role') }
})

test('owner account deletion cascades through old and new workspace records', async () => {
  await db.query('delete from auth.users where id=$1',[alice])
  for (const table of ['workspaces','contacts','semesters','sponsorship_requests','follow_ups','companies']) {
    const key=table==='workspaces'?'id':'workspace_id'
    assert.equal((await one<{n:number}>(`select count(*)::int as n from ${table} where ${key}=$1`,[workspace])).n,0)
  }
  assert.equal((await one<{n:number}>('select count(*)::int as n from companies where id=$1',[otherCompany])).n,1)
})

test('missing or outdated prerequisites fail without partially applying the new model', async () => {
  const empty=new PGlite()
  try {
    await empty.exec(authStub)
    await assert.rejects(empty.exec(migration),/Apply 202611300001_initial_crm.sql/)
    await empty.exec('rollback')
    assert.equal((await empty.query<{table_name:null}>("select to_regclass('public.contacts')::text as table_name")).rows[0].table_name,null)
  } finally { await empty.close() }
})
