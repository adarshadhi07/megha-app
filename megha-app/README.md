# Megha Generators: Stage 1 (login, dashboard, generators)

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
