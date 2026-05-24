# Supabase setup

## 1. Create the project
1. Sign in at https://supabase.com (no credit card required).
2. New project → name it `expense-tracker` → pick the region closest to you.
3. Save your DB password somewhere safe.

## 2. Get your keys
- **Project Settings → API**:
  - Project URL → goes in `.env` as `EXPO_PUBLIC_SUPABASE_URL`
  - `anon` / `publishable` key → goes in `.env` as `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

## 3. Run the schema migration
1. SQL Editor → New query.
2. Paste the contents of `migrations/0001_init.sql`.
3. Click **Run**. You should see "Success. No rows returned."

## 4. Configure auth (email magic link)
- **Authentication → Providers → Email**: ensure "Enable Email provider" is on.
- **Authentication → URL Configuration**:
  - Site URL: `expensetracker://` (matches `app.json` `scheme`)
  - Add Redirect URL: `expensetracker://` (for mobile) and `http://localhost:8081` (for web dev)
- Optional: tweak the magic link email template under **Authentication → Email Templates**.

## 5. Verify
- **Authentication → Users** should be empty.
- **Database → Tables** should show: profiles, families, family_members, accounts, categories, transactions.

## What the schema does
- A `profile` and a personal `family` are auto-created on every new auth user (via the `handle_new_user` trigger).
- RLS scopes every row to `family_id` and the current `auth.uid()` — users can only ever see their own family's data.
- Transfers between accounts are a single row with `account_id` (source) and `transfer_account_id` (destination).

## Adding a family member later
Today only the owner can `insert` into `family_members`. The simplest invite flow:
1. Family owner enters invitee's email.
2. A serverless function (Phase 4) finds the user by email and inserts them into `family_members`.
For MVP, a single user (and their personal family) is the only path.
