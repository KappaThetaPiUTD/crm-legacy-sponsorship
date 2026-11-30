import { test, expect } from '@playwright/test'

const user = { id: '11111111-1111-4111-8111-111111111111', aud: 'authenticated', role: 'authenticated', email: 'alice@example.com', user_metadata: { full_name: 'Alice' }, app_metadata: { provider: 'email' }, created_at: '2026-01-01T00:00:00Z' }
const token = () => {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600, role: 'authenticated' })}.test-signature`
}
const session = () => ({ access_token: token(), refresh_token: 'fake-refresh-token', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, token_type: 'bearer', user })

async function mockSupabase(page, options = {}) {
  let initialized = !options.onboarding
  let completed = false
  let company = { id: 'company-1', workspace_id: 'workspace-1', name: 'Texas Instruments', initials: 'TI', email: '', contact_name: '', notes: '' }
  const requests = []
  await page.route('https://evergreen-test.supabase.co/**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const method = request.method()
    const payload = request.postDataJSON()
    requests.push({ path: url.pathname, method, payload })
    const send = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (url.pathname.endsWith('/token')) return options.invalid ? send({ msg: 'Invalid login credentials', error_code: 'invalid_credentials' }, 400) : send(session())
    if (url.pathname.endsWith('/signup')) return send({ user, session: null })
    if (url.pathname.endsWith('/recover')) return send({})
    if (url.pathname.endsWith('/logout')) return send({})
    if (url.pathname.endsWith('/user')) return send(user)
    if (url.pathname.endsWith('/rpc/create_workspace')) { initialized = true; return send('workspace-1') }
    const table = url.pathname.split('/').pop()
    if (table === 'workspaces') return send(initialized ? [{ id: 'workspace-1', owner_id: user.id, name: 'Kappa Theta Pi', initials: 'KT', type: 'Student organization', semester: 'Spring 2026', goal: 20000, legacy_snapshot: null }] : [])
    if (table === 'companies') {
      if (method === 'PATCH') { company = { ...company, ...payload }; return send(company) }
      return send([company])
    }
    if (table === 'follow_ups') {
      if (method === 'PATCH') { completed = payload.completed; return send({ id: 'followup-1', completed }) }
      return send([{ id: 'followup-1', workspace_id: 'workspace-1', company_id: 'company-1', task: 'Send proposal', due_date: null, due_label: 'Due today', tone: 'today', completed }])
    }
    if (table === 'workspace_members') return send([{ user_id: user.id, role: 'owner', profiles: { full_name: 'Alice' } }])
    return send([])
  })
  return requests
}

async function login(page) {
  await page.goto('/login')
  await page.getByLabel('Email', { exact: true }).fill(user.email)
  await page.getByLabel('Password', { exact: true }).fill('test-password')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
}

test('signed-out users are redirected away from protected routes', async ({ page }) => {
  await mockSupabase(page)
  await page.goto('/companies')
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible()
})

test('invalid login shows an error without exposing the dashboard', async ({ page }) => {
  await mockSupabase(page, { invalid: true })
  await login(page)
  await expect(page.getByRole('alert')).toContainText('Invalid login credentials')
  await expect(page).toHaveURL(/\/login$/)
})

test('sign-up waits for confirmation instead of opening private pages', async ({ page }) => {
  const requests = await mockSupabase(page)
  await page.goto('/signup')
  await page.getByLabel('Full name').fill('Alice')
  await page.getByLabel('Email', { exact: true }).fill(user.email)
  await page.getByLabel('Password', { exact: true }).fill('test-password')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('status')).toContainText('Check your email')
  expect(requests.find((r) => r.path.endsWith('/signup')).payload.data.full_name).toBe('Alice')
})

test('session survives reload and sign-out restores route protection', async ({ page }) => {
  await mockSupabase(page)
  await login(page)
  await expect(page.getByRole('heading', { name: 'Good morning, Kappa Theta Pi' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Good morning, Kappa Theta Pi' })).toBeVisible()
  await page.getByRole('button', { name: 'Sign out', exact: true }).click()
  await expect(page).toHaveURL(/\/login$/)
  await page.goto('/settings')
  await expect(page).toHaveURL(/\/login$/)
})

test('onboarding submits an atomic import and then loads the workspace', async ({ page }) => {
  const requests = await mockSupabase(page, { onboarding: true })
  await login(page)
  await expect(page.getByRole('heading', { name: 'Set up your workspace' })).toBeVisible()
  await page.getByRole('button', { name: 'Create workspace', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Good morning, Kappa Theta Pi' })).toBeVisible()
  expect(requests.find((r) => r.path.endsWith('/rpc/create_workspace')).payload).toEqual({ p_name: 'Kappa Theta Pi', p_import_existing: true })
})

test('follow-up completion is persisted through API and reload', async ({ page }) => {
  await mockSupabase(page)
  await login(page)
  const checkbox = page.getByRole('checkbox', { name: 'Complete Send proposal' })
  await expect(checkbox).not.toBeChecked()
  await checkbox.click()
  await expect(checkbox).toBeChecked()
  await expect(checkbox).toBeEnabled()
  await page.reload()
  await expect(checkbox).toBeChecked()
})

test('company edits persist and are visible after reload', async ({ page }) => {
  await mockSupabase(page)
  await login(page)
  await page.getByRole('link', { name: 'Companies', exact: true }).click()
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await page.getByLabel('Contact email').fill('sponsor@example.com')
  await page.getByRole('button', { name: 'Save company' }).click()
  await expect(page.getByRole('status')).toContainText('Saved')
  await page.reload()
  await expect(page.getByRole('link', { name: 'sponsor@example.com' })).toBeVisible()
})

test('password reset requests use the configured callback and expired links are explained', async ({ page }) => {
  const requests = await mockSupabase(page)
  await page.goto('/forgot-password')
  await page.getByLabel('Email').fill(user.email)
  await page.getByRole('button', { name: 'Send reset link' }).click()
  await expect(page.getByRole('status')).toContainText('If an account exists')
  expect(requests.some((r) => r.path.endsWith('/recover'))).toBe(true)
  await page.goto('/reset-password')
  await expect(page.getByRole('alert')).toContainText('expired or invalid')
})

test('recovery link updates the password and returns to the workspace', async ({ page }) => {
  const requests = await mockSupabase(page)
  await page.goto(`/reset-password#access_token=${token()}&refresh_token=fake-refresh-token&expires_in=3600&token_type=bearer&type=recovery`)
  await page.getByLabel('Password', { exact: true }).fill('new-test-password')
  await page.getByLabel('Confirm password', { exact: true }).fill('new-test-password')
  await page.getByRole('button', { name: 'Save password' }).click()
  await expect(page.getByRole('heading', { name: 'Good morning, Kappa Theta Pi' })).toBeVisible()
  expect(requests.find((r) => r.path.endsWith('/user') && r.method === 'PUT').payload.password).toBe('new-test-password')
})
