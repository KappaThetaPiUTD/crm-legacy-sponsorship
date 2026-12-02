# Evergreen — Sponsorship CRM (Frontend)

React frontend for the student-org sponsorship CRM. It runs fully on sample data right now, so you can demo and build without waiting on the backend.

**Stack:** React 18 · TypeScript · Vite · Tailwind CSS · React Router · dnd-kit (drag-and-drop) · lucide-react (icons)

## Run it

You need [Node.js](https://nodejs.org) 18 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:5173 and click **Try the demo org**.

Other commands:

| Command | What it does |
|---|---|
| `npm run build` | Typecheck + production build into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run typecheck` | TypeScript check only |

## What's built

| Page | Route | Features |
|---|---|---|
| Sign in / sign up | (logged out) | Email form, Google button (placeholder), demo login |
| Onboarding | (no org yet) | Create an org, or join with an invite code / `/join?code=…` link |
| Dashboard | `/` | Semester + all-time totals, committed vs received, goal progress with forecast, my follow-ups, pipeline by stage, renewal candidates, top sponsors |
| Companies | `/companies` | Search (name, contact, tag), filters (industry, sponsored before, last contacted), archived toggle, sortable columns, CSV import + export, duplicate warning on add |
| Company profile | `/companies/:id` | Details, contacts (primary / inactive / relationship owner), requests, interaction timeline, follow-ups, archive/restore |
| Pipeline | `/pipeline` | Drag-and-drop Kanban + sortable table, semester and owner filters, declined / not-now columns, auto-fills committed/received amounts, "Not now" auto-creates a next-semester follow-up |
| Partnerships | `/partnerships` | In-kind donations tracked separately from cash |
| Follow-ups | `/follow-ups` | My / All / Completed tabs, grouped by Overdue / Today / This week / Later, check off tasks |
| Activity | `/activity` | Automatic log of who changed what and when, filter by member, auto-log from pasted notes |
| Members | `/members` | Invite by email, code or link, change roles and titles/terms, remove members, per-member requests / raised / open tasks |
| Settings | `/settings` | Org name + semester goal, transfer admin, handoff summary, dev tools |

**Roles:** Admin (everything), Editor (add/edit), Viewer (read-only; edit buttons are hidden). Use **Settings → Developer tools → Preview the app as** to test each role. The **?** button in the header explains the pipeline stages and money terms.

**AI features (UI done, mock logic):**
- **Draft email** on a company page, the mail icon on renewal candidates, and the sidebar's **Need a head start?** card: first ask, follow-up, renewal, thank-you. Always an editable draft.
- **Auto-log notes**: paste an email or notes, review the extracted company / summary / amount / follow-up, then save.
- **Handoff summary** in Settings: one-page brief for the incoming officer.

## Project structure

```
src/
├── App.tsx                 Routes + login/onboarding gates
├── main.tsx                Entry point
├── index.css               Tailwind + shared classes (.btn-primary, .card, .input…)
│                           Colors/fonts live in tailwind.config.js (brand green, ink, DM Sans — from the Figma)
├── lib/
│   ├── types.ts            Data model (share with backend!)
│   ├── store.tsx           All app state + every action that changes data  ← backend hooks in here
│   ├── api.ts              API client stubs for the backend
│   ├── selectors.ts        Calculations (totals, renewals, status…)
│   └── format.ts           Money/date helpers, semesters, stage colors
├── data/seed.ts            Demo data (delete once backend is live)
├── components/
│   ├── Layout.tsx          Dark sidebar (drawer on mobile), org switcher, Draft-with-AI card, header, notifications, help
│   ├── ui.tsx              Modal, Card, Pill, Avatar, Tabs, EmptyState…
│   ├── forms.tsx           Company, Contact, Request, Partnership, Interaction, Follow-up forms
│   └── ai.tsx              AI email draft + notes auto-log
└── pages/                  One file per screen
```

## Connecting the backend

Right now data lives in the browser's `localStorage`. To switch to the real API:

1. **Agree on the data shape.** Send `src/lib/types.ts` to your backend teammate. Field names should match their database/API.
2. **Set the API URL.** Create `.env` with `VITE_API_URL=http://localhost:4000` (or the deployed URL).
3. **Auth.** Replace `login`, `loginDemo`, and `logout` in `store.tsx` with your auth provider (Supabase, Firebase, Auth.js…). Wire the Google button in `pages/Login.tsx`. Call `setToken()` from `api.ts` with the session token.
4. **Load data.** Replace `loadData()` in `store.tsx` with `api.getOrgData(orgId)`.
5. **Save data.** In each action in `store.tsx` (e.g. `addCompany`, `moveRequest`), call the matching `api.*` function, then update local state with the response. Pages don't need to change.
6. **AI.** Replace `mockDraft` / `mockExtract` in `components/ai.tsx` and `buildHandoff` in `pages/Settings.tsx` with `api.draftEmail`, `api.extractFromNotes`, `api.handoffSummary`. LLM calls and API keys stay on the server.

Search the code for `TODO(backend)` to find every spot.

**Security note:** hiding buttons by role is only for UX. The backend must also check roles and org membership on every request.

## Not built yet (from the "Later" list)

- AI column mapping for messy CSV imports (basic CSV import is built)
- Email reminders for overdue follow-ups (backend job)
- Org-defined tiers with perks, per-sponsor deliverables checklist
- "Ask your data" chat, sponsor suggestions
- One user in multiple orgs

## Deploying

Any static host works (Vercel, Netlify, Cloudflare Pages). Build command `npm run build`, output folder `dist`. Because it's a single-page app, add a rewrite so every path serves `index.html` (Vercel and Netlify detect Vite automatically; on Netlify add a `_redirects` file with `/* /index.html 200`).
