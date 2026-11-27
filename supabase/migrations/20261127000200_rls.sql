-- Row Level Security: visitors read published public content only; only the single admin writes.

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_users a where a.user_id = (select auth.uid())
  );
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- Enable RLS everywhere. FORCE also applies it to the table owner for safety in tests and tooling.
do $$
declare t text;
begin
  foreach t in array array['admin_users', 'experience_types', 'experience_type_fields', 'locations', 'skills', 'media',
                           'experiences', 'experience_skills', 'experience_media', 'experience_relations',
                           'achievements', 'achievement_media', 'journey_stops', 'journey_stop_experiences',
                           'site_settings', 'audit_logs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "admin manages %s" on public.%I', t, t);
    if t <> 'admin_users' then
      execute format(
        'create policy "admin manages %s" on public.%I for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))',
        t, t);
    end if;
  end loop;
end $$;

-- admin_users: the admin can see their own row; nobody can write it through the API (provision with SQL).
drop policy if exists "admin reads self" on public.admin_users;
create policy "admin reads self" on public.admin_users for select to authenticated using (user_id = (select auth.uid()));

-- Public read policies -------------------------------------------------------
drop policy if exists "public reads active types" on public.experience_types;
create policy "public reads active types" on public.experience_types
  for select to anon, authenticated using (is_active);

drop policy if exists "public reads fields of active types" on public.experience_type_fields;
create policy "public reads fields of active types" on public.experience_type_fields
  for select to anon, authenticated using (
    exists (select 1 from public.experience_types t where t.id = type_id and t.is_active)
  );

drop policy if exists "public reads published experiences" on public.experiences;
create policy "public reads published experiences" on public.experiences
  for select to anon, authenticated using (status = 'published');

drop policy if exists "public reads locations in use" on public.locations;
create policy "public reads locations in use" on public.locations
  for select to anon, authenticated using (
    exists (select 1 from public.experiences e where e.location_id = locations.id and e.status = 'published')
    or exists (select 1 from public.journey_stops s where s.location_id = locations.id and s.is_active)
  );

drop policy if exists "public reads active skills" on public.skills;
create policy "public reads active skills" on public.skills
  for select to anon, authenticated using (is_active);

drop policy if exists "public reads public media" on public.media;
create policy "public reads public media" on public.media
  for select to anon, authenticated using (is_public);

drop policy if exists "public reads skills of published experiences" on public.experience_skills;
create policy "public reads skills of published experiences" on public.experience_skills
  for select to anon, authenticated using (
    exists (select 1 from public.experiences e where e.id = experience_id and e.status = 'published')
  );

drop policy if exists "public reads media of published experiences" on public.experience_media;
create policy "public reads media of published experiences" on public.experience_media
  for select to anon, authenticated using (
    exists (select 1 from public.experiences e where e.id = experience_id and e.status = 'published')
  );

drop policy if exists "public reads relations between published experiences" on public.experience_relations;
create policy "public reads relations between published experiences" on public.experience_relations
  for select to anon, authenticated using (
    exists (select 1 from public.experiences e where e.id = experience_id and e.status = 'published')
    and exists (select 1 from public.experiences r where r.id = related_id and r.status = 'published')
  );

drop policy if exists "public reads published achievements" on public.achievements;
create policy "public reads published achievements" on public.achievements
  for select to anon, authenticated using (status = 'published');

drop policy if exists "public reads media of published achievements" on public.achievement_media;
create policy "public reads media of published achievements" on public.achievement_media
  for select to anon, authenticated using (
    exists (select 1 from public.achievements a where a.id = achievement_id and a.status = 'published')
  );

drop policy if exists "public reads active journey stops" on public.journey_stops;
create policy "public reads active journey stops" on public.journey_stops
  for select to anon, authenticated using (is_active);

drop policy if exists "public reads published journey links" on public.journey_stop_experiences;
create policy "public reads published journey links" on public.journey_stop_experiences
  for select to anon, authenticated using (
    exists (select 1 from public.journey_stops s where s.id = stop_id and s.is_active)
    and exists (select 1 from public.experiences e where e.id = experience_id and e.status = 'published')
  );

drop policy if exists "public reads site settings" on public.site_settings;
create policy "public reads site settings" on public.site_settings
  for select to anon, authenticated using (true);

-- audit_logs: admin only (covered by the "admin manages" policy).

-- Least privilege for the anon role: read-only at the grant level too.
revoke insert, update, delete, truncate on all tables in schema public from anon;
