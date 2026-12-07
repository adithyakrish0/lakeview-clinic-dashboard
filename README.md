# Lakeview Clinic · Operations Dashboard

An internal operations dashboard for a fictional multi-disciplinary clinic. It ingests messy
spreadsheet exports of patient enquiries, cleans them, and turns them into a live pipeline view
with an AI-written executive brief.

Built as a portfolio piece: the polish, the edge cases and the privacy boundaries matter more than
the feature count.

**Live demo:** _add your Vercel URL here_ — no sign-up, no database. Open the link and press
**Load demo data**.

<!-- Screenshots: add captures to docs/screenshots/ (see the README in that folder), then uncomment:

![Dashboard overview](docs/screenshots/dashboard.png)
![Dashboard, dark mode](docs/screenshots/dashboard-dark.png)

| Import & cleaning report | Leads table |
| --- | --- |
| ![Import](docs/screenshots/import.png) | ![Leads](docs/screenshots/leads.png) |

-->

---

## What it does

| Capability | Detail |
| --- | --- |
| **Spreadsheet import** | Drag-and-drop CSV / XLSX / XLS (5 MB, 5,000 rows), parsed entirely in the browser with Papaparse + SheetJS. First 10 rows are previewed before anything is saved. |
| **Automatic cleaning** | Trims whitespace, normalises dates to ISO (US/EU formats, long months and Excel serials), snaps categories to canonical service lines and sources, removes duplicate rows, coerces currency strings to numbers and fills or flags blanks. Every change is counted in a **cleaning report**. |
| **Dashboard** | Four KPI cards with period-over-period deltas, plus four interactive charts: enquiry trend, service mix, status funnel, top referral sources. Date-range and service filters update everything at once. |
| **Data table** | Sortable columns, full-text search, status filter, pagination, inline status editing with optimistic updates, and one-click CSV export of the current view. |
| **AI summary** | Streams a three-bullet executive brief (*what's happening / what's concerning / what to do next*) from Gemini, using **aggregate statistics only** — no patient rows ever leave the browser. Skeleton, streaming caret, copy button, rate limited. |
| **Demo data** | One click seeds 900 deterministic sample enquiries across 13 months, so a reviewer can evaluate the tool with zero setup. Cohorts convert at a steady ~28–31% regardless of window, because conversion is modelled as a short lag from the enquiry date. |
| **UI** | Light + dark mode, one teal accent, sidebar navigation, responsive to mobile, empty states, skeletons, toasts and fixed-height chart shells (no layout shift). |

---

## Architecture

```
Browser (React 18 client components)
│
├── LeadsProvider  ── single source of truth: leads, filters, derived metrics (useMemo)
│      │
│      ├── LocalLeadRepository        demo mode · localStorage · zero setup
│      └── SupabaseLeadRepository     fetch → /api/leads → Supabase (anon key + session cookie)
│
├── lib/cleaning/*     pure TS: parse → normalise → dedupe → CleaningReport
├── lib/stats/*        pure TS: windowing, grouping, funnel, aggregate payload
└── POST /api/ai/summary  ← z.object validated aggregate stats (never rows)
        │
        └── Gemini 2.5 Flash (streaming SSE → plain text stream) · per-IP token bucket
```

**Why two storage adapters?** A reviewer should be able to click a link and see the finished
product. A deployed Supabase workspace is right for real use, but it needs credentials and a
migration. The repository interface lets the same components run against either backend, chosen at
build time by the presence of `NEXT_PUBLIC_SUPABASE_URL`. The sidebar always tells you which mode
you're in.

**AI privacy boundary.** `buildAggregateSummary()` compresses the filtered dashboard into totals,
per-service counts, per-source conversion rates, funnel counts and a 12-point trend. That object is
Zod-validated server-side — arrays are capped, numbers bounded — and only then sent to Gemini. There
is no code path that forwards a name, email, phone number or note.

### Stack

Next.js 14 (App Router) · TypeScript (strict, no `any`) · Tailwind CSS + shadcn/ui primitives ·
Recharts · Supabase Postgres + Auth (RLS) · Papaparse · SheetJS · Zod · Google Gemini · Vercel.

### Project structure

```
app/
  (app)/                 authenticated shell: dashboard, leads, import
  (auth)/login/          email + password sign-in (Supabase mode)
  api/ai/summary/        rate-limited streaming summary route
  api/leads/             REST endpoints over Supabase (session scoped)
components/
  dashboard/             KPI cards, filter bar, four chart cards
  import/                dropzone, preview table, cleaning report, wizard
  leads/                 table, inline status editor, status badge
  ai/                    streaming summary panel
  ui/                    shadcn-style primitives
lib/
  cleaning/              parse · normalize · export (pure, testable)
  stats/                 aggregation engine
  data/                  repository interface + local and Supabase adapters + demo generator
  ai/                    prompt, Gemini client, in-memory rate limiter
  supabase/              cookie-aware server client, browser client, row mappers
supabase/migrations/     schema, indexes, triggers, RLS policies
```

---

## Getting started

```bash
bun install            # or npm install
cp .env.example .env.local
bun run dev            # http://localhost:3000
```

With no environment variables the app boots in **demo mode**: everything works, data lives in
localStorage, and the only optional key is `GEMINI_API_KEY` for the AI summary.

### Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | for Supabase mode | Project URL. Also switches the app out of demo mode. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | for Supabase mode | Public anon key. Safe to expose; RLS does the enforcement. |
| `GEMINI_API_KEY` | for AI summary | Server-only. Never prefix with `NEXT_PUBLIC_`. |
| `GEMINI_MODEL` | no | Defaults to `gemini-2.5-flash`. |
| `AI_RATE_LIMIT_MAX` / `AI_RATE_LIMIT_WINDOW_MS` | no | Defaults: 5 requests per 10 minutes per IP. |

### Enabling Supabase (persistent, multi-device workspace)

1. Create a project at [supabase.com](https://supabase.com).
2. Run the migration — either `supabase db push` with the CLI, or paste
   [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql) into the SQL editor.
   It creates the `lead_status` enum, the `leads` table, indexes, an `updated_at` trigger and
   row-level security policies scoped to `auth.uid()`.
3. Put the project URL and anon key in `.env.local` and restart. Middleware now gates the app and
   `/login` becomes the entry point.
4. Create your user in **Authentication → Users** (or sign up on `/login`), sign in, and press
   **Load demo data**.

RLS is enabled *and forced*: every policy is `owner_id = auth.uid()`, inserts must match the caller,
and anonymous access is revoked. The server never uses a service-role key.

---

## The cleaning pipeline

`lib/cleaning/normalize.ts` is a pure function so it can be reasoned about and unit tested without a
browser.

| Rule | Behaviour |
| --- | --- |
| Column detection | Header aliases (`Full Name`, `Patient`, `Enq. Date`, `Est. Value`, `Owner`, …) are matched to ten canonical fields. Unmatched columns are listed in the report and ignored. |
| Whitespace | Collapsed and trimmed on every string value. |
| Dates | ISO, `YYYY/MM/DD`, `MM/DD/YYYY`, `DD/MM/YYYY` (day-first only when unambiguous), long months and Excel serial numbers → ISO `YYYY-MM-DD`. |
| Categories | `physio`, `GP referral`, `no-show`, `WON` … map to canonical service lines, sources and statuses. Unknown values become `Other` / `new` and are flagged. |
| Numbers | `$1,250.00`, `(300)` and `1 250` are coerced; unreadable values become `0` and are flagged. |
| Duplicates | Collapsed by email, then phone, then name + date. |
| Missing values | Rows without a name are skipped (and listed); missing dates default to today and are flagged; booked-or-later leads are marked `Unassigned`. |

The report shows rows read, leads imported, duplicates removed, dates fixed, numbers coerced,
categories normalised, blanks filled and rows skipped — plus a collapsible row-level issue list.

Want to try it? On **Import**, press *Try a sample file* — it loads a deliberately messy CSV with
duplicate rows, mixed date formats, inconsistent casing and blanks.

---

## Deploying to Vercel

1. Push the repository to GitHub and import it into Vercel (framework auto-detected).
2. Add `GEMINI_API_KEY` in **Project → Settings → Environment Variables**. Optionally add the two
   Supabase variables.
3. Deploy. `vercel.json` raises the AI route's max duration to 60s so streaming isn't cut off.
4. Open the deployment, press **Load demo data**, and put the URL in the Live demo section above.

Nothing in the repository contains a secret; `.env*` files are git-ignored and `.env.example` only
lists names.

---

## Known limitations

- The AI rate limiter is an in-memory fixed window: it is per serverless instance, not global. Swap
  the `Map` in `lib/ai/rate-limit.ts` for Upstash Redis for a multi-instance production deployment.
- Demo mode persists to `localStorage`, so it is per browser and per device. Clearing site data
  removes it (the demo seed is reproducible).
- `xlsx@0.18.5` is the last version published to npm by SheetJS; newer builds are distributed from
  their CDN. For untrusted files, prefer running the parse in a worker.
- The Supabase path needs a real project to exercise. It is written against the documented
  `@supabase/ssr` cookie flow and verified by typecheck/build, but not by an automated integration
  test in this repository.
- All patient data is fictional and generated locally. Nothing is fetched from a real clinic.

---

## Scripts

| Command | Purpose |
| --- | --- |
| `bun run dev` | Development server |
| `bun run build` | Production build |
| `bun run typecheck` | `tsc --noEmit` (strict) |
| `bun run start` | Serve the production build |
