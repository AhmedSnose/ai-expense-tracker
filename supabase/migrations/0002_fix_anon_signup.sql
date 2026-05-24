-- Fix: anonymous users have NULL email + no name meta_data, so the original
-- handle_new_user trigger inserted NULL into families.name (not null) and the
-- whole sign-up failed with "Database error creating anonymous user".

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_family_id uuid;
  v_name text;
begin
  v_name := coalesce(
    nullif(new.raw_user_meta_data ->> 'name', ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'You'
  );

  insert into public.families (name, owner_id)
  values (v_name || '''s family', new.id)
  returning id into v_family_id;

  insert into public.family_members (family_id, user_id, role)
  values (v_family_id, new.id, 'owner');

  insert into public.profiles (id, display_name, default_family_id)
  values (new.id, v_name, v_family_id);

  return new;
end;
$$;
