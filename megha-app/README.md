# Megha Generators: Stages 1-5 (login, dashboard, generators, customers, rentals, AMC, reports)

## Before you start
1. In Supabase **SQL Editor**, run `../megha-supabase/schema.sql` (once).
2. **Authentication → Users → Add user**: add yourself first (becomes owner), then staff. Tick "Auto confirm". Turn off public sign-ups.

## Run on your computer (optional)
Install Node.js 20+, then in this folder: `npm install` and `npm run dev`. Open the address it prints.

## Put it online (free)
1. Upload this folder to a GitHub repository (free).
2. On vercel.com (free), choose **Add New → Project**, pick the repository.
3. Under **Environment Variables** add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (values are in the `.env` file here).
4. Click **Deploy**. Open the web address on your office computer and your phone, and log in.

The anon key is meant to be public. Never put the `service_role` key or the database password in this project.

## Stage 3 (rentals, dispatch, returns, payments)
Before using the new screens, run `megha-supabase/stage3.sql` once in the Supabase SQL Editor (after `schema.sql`).

## Design system (dark teal theme)
- Colours, fonts and component styles live in `src/index.css` (tokens under `@theme`, classes `.panel`, `.btn`, `.badge`, `.field`, `.flabel`, `.link`).
- Shared components live in `src/components/`: `Layout.tsx` (header + sidebar), `ui.tsx` (PageHeading, MetricCard, StatusBadge, DataTable, EmptyState, Spinner, Field, ConfirmDialog, toasts), `Modal.tsx`.
- To add a page (AMC, Reports): create it with those components, then switch `soon: true` off in the `NAV` list in `src/App.tsx` and render it there.

## Stage 4 (AMC)
Before using the AMC screens, run `megha-supabase/stage4.sql` once in the Supabase SQL Editor (after `schema.sql` and `stage3.sql`).

## Stage 5 (Reports and exports)
No database script is needed for Stage 5. After uploading, run `npm install` once if you work locally (a new package, `write-excel-file`, creates the .xlsx files). Vercel installs it automatically.
Reports are available to the owner and to staff whose `can_reports` flag is true in the `profiles` table.

## Mobile layout
The sidebar becomes a slide-in menu below 1024px wide (phones and tablets). Its backdrop is a plain dark layer without blur (`.drawer-back` in `src/index.css`), and the menu is drawn above it (`src/components/Layout.tsx`). Do not reuse `.modal-back` for it, because that class blurs everything behind it.
