-- ============================================================================
-- 0003_profile_gemini_key.sql
-- Store the user's Gemini API key in their profile so it can be rotated from
-- the app without a rebuild. Key is per-user — RLS on profiles already limits
-- read/write to the owning user.
-- ============================================================================

alter table public.profiles
  add column if not exists gemini_api_key text;
