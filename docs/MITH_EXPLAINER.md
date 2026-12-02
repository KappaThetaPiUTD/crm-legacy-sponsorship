# Presenting the shared model contribution

## Suggested explanation

“My responsibility is the shared TypeScript model and database schema. I defined the shapes of companies, contacts, sponsorship requests, follow-ups, and semesters so the team can use consistent fields.

A company can have multiple contacts and requests across semesters. Each record belongs to a workspace, and database relationships prevent linking records from different organizations. Stage and amount belong to each request because the same sponsor may contribute differently each term.

The database rejects invalid relationships, blank required names, negative money, and reversed semester dates. Task completion records a timestamp, and removing a member clears assignments while keeping sponsor records. Existing company and task fields remain compatible with the current app.

The tests exercise the actual migration sequence, preserve existing data and access policies, and verify that the current app's onboarding and updates still work. The new model tables stay closed to browser access until the team completes their UI and authorization integration.”

## Files to demonstrate

- `src/types/index.ts`: required fields, workspace IDs, and pipeline stages.
- `supabase/migrations/20261202000100_shared_model.sql`: composite foreign keys, decimal money, and timestamps.
- `tests/schema.test.ts`: rejected cross-workspace relationships, saved-data upgrades, and account deletion.
- `docs/SCHEMA.md`: the schema and its remaining integration boundaries.

## Accurate presentation claims

`npm run check` covers 35 database, dashboard, schema, and contract tests in the merged code. Nine separate browser tests use mocked Supabase responses. Do not describe all of these as PostgreSQL tests or as live production tests.

The current `profiles` table contains a name and account ID. Roles belong to `workspace_members`. The deployed initial app uses `sponsorships`; the new normalized `sponsorship_requests` model awaits frontend integration. The migration does not invent past contributions or silently switch the UI's data source.

Existing audit triggers track changes to the initial CRM tables, not every possible table or setting. Linked contacts/requests can prevent direct company deletion, while deleting an owner account still removes its workspace. Do not claim that no history can ever be deleted.

The schema migration is ready for deployment review after these PRs merge, but merging a PR does not apply SQL to Supabase. Rishith owns hosted setup/authentication. The team still needs reviewed browser policies for the new tables and real-account/production verification.
