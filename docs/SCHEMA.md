# Shared CRM schema

The shared model extends the workspace-based initial migration already used by the application. Apply `20261202000100_shared_model.sql` after `202611300001_initial_crm.sql`. The earlier single-organization assumptions do not apply to this migration.

## Ownership and access

Every company, contact, semester, request, and follow-up belongs to a workspace. Composite foreign keys ensure linked records belong to the same workspace. Request owners and task assignees must appear in that workspace's membership table. Removing membership clears assignments without deleting CRM history.

Global `profiles` contain `id` and `full_name`. Roles live in `workspace_members` and are `owner` or `member`. The upgrade does not change existing grants, policies, onboarding, or the original activity triggers. New contacts, semesters, and sponsorship requests have RLS enabled and no browser grants or policies. They remain private pending explicit UI/access-policy integration.

## Tables and contracts

Shared table rows use UUID strings and ISO timestamp strings. `created_at` defaults to the current time. Update triggers maintain `updated_at`. Application insert/update types omit database-managed IDs and timestamps. Workspace IDs are mandatory on inserts and excluded from shared update types.

### Companies

Existing fields remain `id`, `workspace_id`, `name`, `initials`, `contact_name`, `email`, `notes`, and `created_at`. The migration adds nullable `industry`, `website`, `archived_at`, and `contact_phone`, plus `updated_at`. Existing nonblank-name validation and uniqueness within a workspace remain in force. Company-level `tier`, `status`, and `contact_email` from an older prototype are not current schema fields.

### Contacts

`id`, `workspace_id`, `company_id`, `name`, nullable `title`/`email`/`phone`, `notes` (default empty string), `created_at`, and `updated_at`. Name must be nonblank. One company can have multiple contacts. Existing company contact name/email values are copied once while original fields remain unchanged. Future edits are not automatically synchronized between the two representations.

### Semesters

`id`, `workspace_id`, `name`, `starts_on`, `ends_on`, `fundraising_goal`, `created_at`, and `updated_at`. Names are unique within a workspace, so different organizations can use the same semester name. Dates are required and the end cannot precede the start. Goal is exact `numeric(12,2)`, defaults to zero, and must be nonnegative and below ten billion. No overlap restriction is imposed.

### Sponsorship requests

`id`, `workspace_id`, `company_id`, `semester_id`, nullable `owner_id`, `stage`, `amount`, `tier`, `notes`, `created_at`, and `updated_at`. Workspace, company, and semester IDs are required. Stage defaults to `prospect` and allows `prospect`, `contacted`, `in_talks`, `committed`, or `received`. Tier defaults to `unknown` and allows `unknown`, `bronze`, `silver`, `gold`, or `partner`. Amount uses nonnegative `numeric(12,2)` below ten billion and rejects NaN. Multiple requests per company and semester are allowed.

These rows do not replace the existing `sponsorships` table. No historical requests or amounts are invented. The current UI continues to use its original title-case stages in `sponsorships`; normalized lower-case stages apply only to `sponsorship_requests`. A future UI migration must reconcile these models before combining totals.

### Follow-ups

The migration extends the existing table. Existing fields remain `id`, `workspace_id`, `company_id`, `task`, nullable `due_date`, `due_label`, `tone`, `completed`, and `created_at`. It adds nullable `assignee_id`, nullable `completed_at`, and `updated_at`. It does not introduce competing `done` or `due_on` fields. Tasks must remain nonblank. Unknown historical dates remain in `due_label`.

On new completion, a trigger sets `completed_at`. Repeating completion preserves that timestamp, and reopening clears it. Historical tasks already completed before this migration retain a null timestamp because the original completion time is unknown. The migration does not fabricate historical dates or emit fake activity entries for its schema changes.

## Deletion and history

Contact/request foreign keys prevent direct deletion of a company or semester that those rows reference. Archiving a company preserves its relationships. Removing workspace membership clears optional ownership/assignment fields using column-specific `ON DELETE SET NULL`. Existing company-to-follow-up and other initial-schema cascade behavior remains unchanged. Deleting an owner account still cascades through its workspace and both old and new CRM records; tests verify this explicitly. This is not a blanket promise that all historical records are undeletable.

## Indexes

Indexes begin with workspace IDs for contacts by company, requests by company/semester, requests by semester/stage, request owners, and case-insensitive company name. A partial index supports incomplete tasks by assignee and due date. Existing membership and activity indexes remain. No production performance benchmark is claimed.

## Type contract limits

`src/types/database.ts` is a hand-maintained subset for profiles, companies, contacts, semesters, sponsorship requests, and follow-ups. It is not generated metadata for every table/RPC. The existing `src/data` types remain compatible with the current UI. New fields require the shared model migration and are not available on the hosted database until that migration is deployed. Profile roles belong to workspace memberships, never user-editable metadata.

## Tests and deployment

`npm run check` runs the app build, lint, strict type checks, and all 35 database/dashboard/schema/contract tests. Tests apply both real migration files in order, preserve saved data and access policies, reject cross-workspace links and assignments, and exercise account deletion and existing authenticated writes. `npm run test:e2e` adds nine browser tests with intercepted Supabase responses.

The SQL tests use embedded PostgreSQL with a minimal Supabase Auth stub. The new migration has not been deployed to the hosted project. Browser access to the new model tables, real email/auth testing, and production deployment remain separate integration work.
