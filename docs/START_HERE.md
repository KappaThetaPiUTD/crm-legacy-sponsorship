# Shared types and database schema

This contribution defines the shared TypeScript model, SQL constraints, relationships, and schema tests. It extends the current workspace-based CRM rather than the older single-organization prototype.

## Run the current source application

```sh
npm ci
npm run check
npx playwright install chromium
npm run test:e2e
npm run dev -- --host 127.0.0.1 --port 5173
```

Use Node 22.18 or later. On Windows, use `npm.cmd` if PowerShell blocks `npm.ps1`. Copy `.env.example` to `.env.local` and supply the public Supabase URL and publishable key for a real connection. Tests use isolated databases or intercepted browser responses and need no hosted credentials.

The source entry point is `src/main.tsx`. Root-level component copies and third-party files from the upload commits are not the app entry point. The build and lint commands target the maintained source. No credentials belong in Git.

## Files

| File | Purpose |
| --- | --- |
| `src/types/index.ts` | Shared workspace-scoped rows, valid stages, and required insert fields |
| `src/types/database.ts` | Hand-maintained Supabase table contract for the six covered model tables |
| `supabase/migrations/202611300001_initial_crm.sql` | Deployed initial workspace schema and authentication boundary |
| `supabase/migrations/20261202000100_shared_model.sql` | Additive schema upgrade, constraints, indexes, and timestamps |
| `tests/schema.test.ts` | Upgrade, integrity, compatibility, and workspace-boundary tests |
| `tests/types.test.ts` | Compile-time input-contract checks |
| `docs/SCHEMA.md` | Schema fields, access boundaries, and integration limits |

## Migration sequence

A new database applies the initial migration first, then the shared model migration. The configured hosted project already has the initial migration. Its next migration is the shared model only. Review and apply it through the project's normal migration workflow when deployment is requested. This PR does not apply any changes to the hosted database.

The obsolete November 8 filename has been replaced because it sorted before its prerequisite and targeted a different schema. The upgrade retains `companies.email`, `follow_ups.completed`, `follow_ups.due_date`, and existing workspace policies. It does not recreate `follow_ups` or replace global profiles with role-bearing profiles.

## Integration boundary

The existing UI still uses `sponsorships` and the original workspace settings. New `contacts`, `semesters`, and `sponsorship_requests` tables are deliberately closed to browser roles. A later integration must add reviewed membership policies, connect the UI, and decide how to migrate or reconcile sponsorship records without counting them twice. Company contact fields are copied once into contacts; subsequent edits are not synchronized automatically.

Hosted Auth URL configuration, real-account testing, and deployment remain separate work. The tests here do not certify email delivery or production authentication.
