# Supabase setup (email/password, user-scoped data)

## 1. Create the project
1. Sign in at https://supabase.com.
2. Create a new project.
3. Save your DB password.

## 2. Get keys
- In **Project Settings -> API**:
  - `Project URL` -> `EXPO_PUBLIC_SUPABASE_URL`
  - `anon/publishable key` -> `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

## 3. Run migrations in order
Run each file from `supabase/migrations` in SQL Editor:
1. `0001_init.sql`
2. `0002_fix_anon_signup.sql`
3. `0004_family_profiles_policy.sql`
4. `0005_remove_family_scope.sql`

`0005_remove_family_scope.sql` is the important migration that removes family scope and makes data user-owned (`user_id` on accounts/categories/transactions).

## 4. Auth provider
- **Authentication -> Providers -> Email**: enable Email provider.
- Use Email + Password in the app.
- Disable Anonymous provider if it is enabled.

## 5. Expected data model after migration `0005`
- `profiles` (self-owned by `id = auth.uid()`)
- `accounts` (`user_id = auth.uid()`)
- `categories` (`user_id = auth.uid()`)
- `transactions` (`user_id = auth.uid()`)

Family tables and family-scoped access are removed by migration `0005`.
