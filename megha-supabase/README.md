# Megha Generators: Supabase setup

## 1. Create the project (about 10 minutes)
1. Sign up at supabase.com and create a new project (choose the **Mumbai (ap-south-1)** region if offered). Save the database password.
2. **SQL Editor → New query**: paste all of `schema.sql` and click **Run**. It should finish with "Success".
3. **Authentication → Sign In / Providers**: turn **off** "Allow new users to sign up". Only you can add staff.
4. **Authentication → Users → Add user**: add **yourself first** (email + password, tick "Auto confirm"). The first user becomes the **owner**. Then add each staff member the same way.
5. **Project Settings → API**: keep the *Project URL* and *anon public key*. They are used by the app screens.

## 2. Staff and permissions
- Anyone you add in step 4 after yourself is **staff**. Staff can create and edit records but **cannot delete anything** (nobody can).
- To switch a staff member off, set `active = false` on their row in the `profiles` table (Table Editor). They are locked out immediately.
- Only the owner can merge duplicate customers (`merge_customers`) or change roles.

## 3. Rules the database enforces
- MG numbers are unique and the kVA must be 1–1500. Types are Silent or Open Type.
- One customer per mobile number, whatever the formatting (`98000 00001` and `+91 98000-00001` match).
- A generator cannot go out twice, or while under maintenance.
- Marking a generator returned sets it to Available in Warehouse at the warehouse, in one step. There is no inspection status.
- Extensions keep the original date and a history. Payments must be above zero. Balances come from the payments recorded.
- Records cannot be deleted by anyone. Duplicate customers are merged, not removed.

## 4. Backup and recovery
- Supabase free plan: no automatic backups. **Pro plan (about $25/month): daily backups** with restore from the dashboard.
- Free option: **Database → Backups** is unavailable on free, so use `pg_dump` weekly:
  `pg_dump "postgresql://postgres:PASSWORD@db.PROJECT.supabase.co:5432/postgres" > megha_backup.sql`
  and keep the file in Google Drive. Restore by running it into a new Supabase project.
- Reports will export to CSV/Excel from the app, which is a second copy of the business data.

## 5. Included now
`schema.sql` also provides `rental_summary`, `amc_summary` and `dashboard()`, which the screens and reports read from.
