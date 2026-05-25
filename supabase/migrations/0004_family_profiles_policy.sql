-- Allow family members to read each other's profiles.
-- Replace the self-only select policy with one scoped to family membership.

drop policy if exists profiles_self_select on public.profiles;

create policy profiles_select on public.profiles
  for select using (
    id = auth.uid()
    or exists (
      select 1
      from public.family_members fm1
      join public.family_members fm2 on fm1.family_id = fm2.family_id
      where fm1.user_id = auth.uid()
        and fm2.user_id = profiles.id
    )
  );
