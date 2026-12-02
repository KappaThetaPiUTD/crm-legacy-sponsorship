# Evergreen sponsorship CRM

React + TypeScript + Vite, with Supabase Auth and PostgreSQL storage. Node 22.18+ is required.

## Connection status

The hosted Supabase project **evergreen-sponsorship-crm** is provisioned in the **ktp crm** organization (US East / Ohio). Project reference: `xvvfqyiakfyfpwqeonqg`. The initial migration `202611300001_initial_crm.sql` is applied and recorded as version `202611300001`; do not apply it again to this project. Local public connection settings are saved in the Git-ignored `.env.local` file. No secret or service-role key is used by the browser.

Email/password signup and email confirmation are enabled. **Authentication URL configuration and the server-side eight-character password minimum still need to be set or verified**; the connected Supabase plugin does not expose auth configuration tools. In [Auth URL Configuration](https://supabase.com/dashboard/project/xvvfqyiakfyfpwqeonqg/auth/url-configuration), set the Site URL to `http://127.0.0.1:5173` and allow `http://127.0.0.1:5173/`, `http://127.0.0.1:5173/reset-password`, `http://localhost:5173/`, and `http://localhost:5173/reset-password`. In [Email provider settings](https://supabase.com/dashboard/project/xvvfqyiakfyfpwqeonqg/auth/providers?provider=Email), keep email confirmation enabled and set the minimum password length to at least 8.

Live connection checks verified the Auth settings endpoint, anonymous database access denial, and the website's login request to this project with an intentionally invalid account. All nine CRM tables have RLS enabled and deny anonymous SELECT. The production build passes. Successful signup, email delivery, confirmation, and authenticated browser CRUD still require a real account smoke test after the remaining auth settings are configured.

The security advisor flags the two authenticated `SECURITY DEFINER` RPCs, `create_workspace` and `is_workspace_member`. Their elevated access is intentional in the supplied migration: both scope operations to `auth.uid()`, use an empty search path, and revoke anonymous execution. The activity trigger function is not executable by clients. See the [advisor guidance](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable).

## Shared model pull request

The source application lives in `src/`. The npm scripts, Vite entry point, TypeScript configuration, and ESLint configuration use that application. Root-level component copies and bundled dependency files from GitHub uploads remain in the repository but are not the application entry point. Vite ignores their unrelated PostCSS configuration, and lint targets application code and tests.

`20261202000100_shared_model.sql` follows the existing initial migration. It adds workspace-scoped contacts, semesters, and sponsorship requests and extends existing companies and follow-ups. It preserves the current app's field names, memberships, access policies, original sponsorship records, and onboarding. See [the schema contract](docs/SCHEMA.md).

This new migration has been tested locally but **has not been applied to the hosted Supabase project**. New tables deliberately have no browser grants or policies pending UI and authorization integration. The existing UI continues to use `sponsorships`; `sponsorship_requests` is a separate model awaiting integration. Never apply the initial migration again to the configured hosted project.

Run `npm ci` and `npm run check` for the app build, lint, strict shared-contract type checks, and all database/dashboard/schema tests. Run `npm run test:e2e` for the existing browser tests. The schema tests cover both migrations together, upgrades with saved records, workspace isolation, membership assignments, and account deletion.

The uploaded repository includes filenames that differ only by case (for example, `README.md` and `readme.md`). Case-insensitive filesystems may report these tracked pairs as modified after a clean checkout. Keep source changes separate from these filesystem artifacts.

## Connect a new Supabase project

1. Create a new project named `evergreen-sponsorship-crm` in your Supabase organization. A connected Supabase integration can do this; otherwise use the [Supabase dashboard](https://supabase.com/dashboard).
2. In the project's SQL editor, run `supabase/migrations/202611300001_initial_crm.sql` once. For the additional shared model, apply `supabase/migrations/20261202000100_shared_model.sql` afterward. It creates tables, access policies, the onboarding RPC, and activity triggers in one transaction. Do not run this initial migration twice. Future schema changes should be separate migrations.
3. Copy `.env.example` to `.env.local`. Set:

   ```dotenv
   VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
   ```

   Get these from the project's Connect dialog / API settings. A legacy anon key also works using `VITE_SUPABASE_ANON_KEY`. Browser configuration must contain only the publishable/anon key, never a secret or service-role key. `.env.local` is ignored by Git.

4. In Authentication, enable the Email provider and email confirmation. Set the Site URL to `http://127.0.0.1:5173` for local development. Add these allowed redirect URLs:

   ```text
   http://127.0.0.1:5173/
   http://127.0.0.1:5173/reset-password
   ```

   If you use `localhost`, also add its equivalent URLs. For deployment, add the exact HTTPS production URLs, configure the production Site URL, and configure your email delivery provider. Keep the password minimum at least eight characters.

5. Run:

   ```sh
   npm ci
   npm run dev -- --host 127.0.0.1
   ```

6. Create an account, confirm its email, sign in, and create your workspace. Leave **Import the existing website data** checked to save the site's existing data in the database. Onboarding is transactional and safe to retry.

After changing `.env.local`, restart Vite. Production builds require these same public environment variables at build time. The hosting service must route SPA paths such as `/login` and `/reset-password` to `index.html`.

## Included behavior

- Email/password sign-up and sign-in, confirmation redirects, persistent sessions, sign-out, and password recovery.
- Protected application routes; the authenticated profile replaces the sample user.
- Companies: create and edit contact details and notes.
- Follow-ups: create tasks and persist completion from either the dashboard or task list.
- Pipeline: create requests and change stages; new amounts feed dashboard totals.
- Partnerships: create and list agreements.
- Members: display actual workspace members.
- Settings: update your name; owners can update organization name, semester, and fundraising goal.
- Activity: database-generated change records, with the latest 100 displayed.
- Export: download loaded CRM records, the original imported snapshot, members, and the latest 100 activity entries as JSON. It does not export authentication credentials or the complete activity history.

Supabase Auth manages passwords, email identities, and sessions. The app never writes passwords to public CRM tables. There is no separate custom password server.

## Stored data and access rules

| Table | Purpose |
| --- | --- |
| `profiles` | Authenticated users' display names, linked to `auth.users` |
| `workspaces` | Organization settings, owner, semester, goal, original imported snapshot |
| `workspace_members` | Account-to-workspace access and roles |
| `companies` | Sponsor contact details and notes |
| `follow_ups` | Tasks, due dates or original labels, completion |
| `sponsorships` | New individual requests, amounts, stages, semesters |
| `renewals` | Existing past-sponsor contributions and periods |
| `partnerships` | Agreements and notes |
| `activity` | Automatically recorded CRM inserts, updates, and deletes |

Every public table has row-level security enabled. Anonymous users have no table access. Members can access only their own workspace data; profile visibility is restricted to yourself and members of shared workspaces. Only owners can edit workspace settings. Membership and ownership cannot be changed by the browser. Related company records must belong to the same workspace, enforced with composite foreign keys. Audit entries cannot be inserted, edited, or deleted by clients.

Each new account creates its own private workspace. Matching an organization name does not join another account's workspace. Invitations, role management, workspace switching, and account deletion UI are not implemented. An administrator can manage membership through a trusted database connection. The app currently opens the earliest workspace visible to the account.

### Existing sample data

`src/data/mock.ts` is retained as the original source fixture, but is not imported by application pages. The migration contains its full snapshot, including the old sample profile, organization, stats, pipeline summaries, follow-ups, renewals, and badge counts. Onboarding also imports the six named companies, three follow-ups, and three renewals into editable tables.

The original data has totals without individual underlying records: 32 sponsors, 10 pipeline requests, six renewal candidates, two partnerships, and four follow-ups in summary counts, while only three follow-ups and three renewals are actually listed. These original totals are preserved in `workspaces.legacy_snapshot`; no missing records or identities are invented. The dashboard uses imported fundraising/pipeline totals as a historical baseline and adds new requests. Changing semesters excludes the imported semester's totals while retaining all-time funding. Current follow-up, renewal, and partnership lists/counts reflect actual stored rows.

Imported relative due labels are preserved verbatim because the source does not provide unambiguous dates. Newly created follow-ups use real dates. The sample profile is historical data only and never grants access to an account.

## Verification

```sh
npm run build
npm run lint
npm test
npx playwright install chromium
npm run test:e2e
```

- Database tests run the real migration in embedded PostgreSQL (PGlite), with a minimal emulation of Supabase's `auth.users`, `auth.uid()`, and API roles. They verify import idempotency, tenant isolation, rejected privilege escalation, foreign keys, persistent updates, audit records, validation, anonymous access, and deletion cascades.
- Dashboard tests cover imported totals, stage transitions, semester changes, and empty workspaces.
- Browser tests use Chromium and intercepted Supabase HTTP responses. They verify redirects, failed login, confirmation flow, session restoration, logout, onboarding, saved company/follow-up changes, and password recovery. The separate test server runs on port 5174 with fake public credentials; it never contacts a real project.

A hosted-project smoke test remains necessary after connecting: sign up with a real email, confirm it, log in, import the data, edit a company and a follow-up, reload, reset the password, and verify a second account cannot see the first account's workspace.

Implementation references: [Supabase React setup](https://supabase.com/docs/guides/getting-started/quickstarts/reactjs), [password authentication](https://supabase.com/docs/guides/auth/passwords), [user data](https://supabase.com/docs/guides/auth/managing-user-data), and [row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security).
