import { test, expect } from '@playwright/test'

const owner = { id: '11111111-1111-4111-8111-111111111111', aud: 'authenticated', role: 'authenticated', email: 'owner@utdallas.edu', user_metadata: { full_name: 'Owner' }, app_metadata: { provider: 'email' }, created_at: '2026-01-01T00:00:00Z' }
const token = (user) => {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600, role: 'authenticated' })}.test-signature`
}
const session = (user) => ({ access_token: token(user), refresh_token: 'fake-refresh-token', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, token_type: 'bearer', user })

async function mockSupabase(page, { role = 'owner', missingTable = false } = {}) {
  let invites = [{ id: 'invite-1', email: 'waiting@utdallas.edu', created_at: '2026-12-01T00:00:00Z' }]
  const requests = []
  await page.route('https://evergreen-test.supabase.co/**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const method = request.method()
    const payload = request.postDataJSON()
    requests.push({ path: url.pathname, method, payload, query: url.search })
    const send = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (url.pathname.endsWith('/token')) return send(session(owner))
    if (url.pathname.endsWith('/user')) return send(owner)
    if (url.pathname.endsWith('/rpc/accept_workspace_invites')) return send(0)
    const table = url.pathname.split('/').pop()
    if (table === 'workspaces') return send([{ id: 'workspace-1', owner_id: owner.id, name: 'Kappa Theta Pi', initials: 'KT', type: 'Student organization', semester: 'Spring 2026', goal: 20000, legacy_snapshot: null }])
    if (table === 'workspace_members') return send([{ user_id: owner.id, role, profiles: { full_name: 'Owner' } }])
    if (table === 'workspace_invites') {
      if (missingTable) return send({ code: 'PGRST205', message: "Could not find the table 'public.workspace_invites' in the schema cache" }, 404)
      if (method === 'POST') {
        if (invites.some((i) => i.email === payload.email)) return send({ code: '23505', message: 'duplicate key' }, 409)
        invites = [...invites, { id: `invite-${invites.length + 2}`, email: payload.email, created_at: '2026-12-02T00:00:00Z' }]
        return send(null, 201)
      }
      if (method === 'DELETE') {
        const id = url.searchParams.get('id').replace('eq.', '')
        invites = invites.filter((i) => i.id !== id)
        return send(null, 204)
      }
      return send(invites)
    }
    return send([])
  })
  return requests
}

async function signInAndOpenMembers(page) {
  await page.goto('/login')
  await page.getByLabel('Email', { exact: true }).fill(owner.email)
  await page.getByLabel('Password', { exact: true }).fill('test-password')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await page.getByRole('link', { name: 'Members' }).click()
}

test('sign-in tries to accept pending invites before loading the workspace', async ({ page }) => {
  const requests = await mockSupabase(page)
  await signInAndOpenMembers(page)
  await expect(page.getByRole('heading', { name: 'Members', exact: true })).toBeVisible()
  expect(requests.some((r) => r.path.endsWith('/rpc/accept_workspace_invites'))).toBe(true)
})

test('the owner adds an email, sees it pending, and can cancel it', async ({ page }) => {
  const requests = await mockSupabase(page)
  await signInAndOpenMembers(page)
  await expect(page.getByText('waiting@utdallas.edu')).toBeVisible()

  await page.getByLabel('Email address').fill('  New.Person@UTDallas.edu ')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Added new.person@utdallas.edu')
  await expect(page.getByText('new.person@utdallas.edu', { exact: true })).toBeVisible()
  const insert = requests.find((r) => r.path.endsWith('/workspace_invites') && r.method === 'POST')
  expect(insert.payload).toEqual({ workspace_id: 'workspace-1', email: 'new.person@utdallas.edu' })

  await page.getByRole('button', { name: 'Cancel invite for waiting@utdallas.edu' }).click()
  await expect(page.getByText('waiting@utdallas.edu')).toHaveCount(0)
})

test('bad and duplicate emails are rejected with a message', async ({ page }) => {
  await mockSupabase(page)
  await signInAndOpenMembers(page)
  await page.getByLabel('Email address').fill('name@school')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('valid email')
  await page.getByLabel('Email address').fill('waiting@utdallas.edu')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('already been invited')
})

test('members who are not the owner do not see the email form', async ({ page }) => {
  await mockSupabase(page, { role: 'member' })
  await signInAndOpenMembers(page)
  await expect(page.getByText('Only the workspace owner can add people.')).toBeVisible()
  await expect(page.getByLabel('Email address')).toHaveCount(0)
})

test('before the database update, the page shows a calm note instead of a red error', async ({ page }) => {
  await mockSupabase(page, { missingTable: true })
  await signInAndOpenMembers(page)
  await expect(page.getByText("Adding people by email isn't turned on yet.")).toBeVisible()
  await expect(page.getByText('schema cache')).toHaveCount(0)
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.getByLabel('Email address')).toHaveCount(0)
})
