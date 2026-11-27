-- BADRYAH — THE JOURNEY: core schema
-- Bilingual text is stored as JSONB {"en": "...", "ar": "..."}; dynamic custom field values as JSONB.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Types and helpers
-- ---------------------------------------------------------------------------
do $$ begin
  create type public.publish_status as enum ('draft', 'review', 'published', 'archived');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.field_kind as enum ('text', 'textarea', 'number', 'date', 'url', 'boolean', 'select', 'multiselect', 'file');
exception when duplicate_object then null; end $$;

create or replace function public.localized_ok(v jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select v is not null
     and jsonb_typeof(v) = 'object'
     and jsonb_typeof(v -> 'en') = 'string'
     and jsonb_typeof(v -> 'ar') = 'string';
$$;

create or replace function public.localized_filled(v jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select public.localized_ok(v)
     and length(btrim(v ->> 'en')) > 0
     and length(btrim(v ->> 'ar')) > 0;
$$;

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- Keeps published_at / submitted_at in sync with status changes.
create or replace function public.track_publish_status()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    if new.status = 'published' then
      new.published_at := now();
    elsif new.status = 'draft' then
      new.published_at := null;
    end if;
    if new.status = 'review' and to_jsonb(new) ? 'submitted_at' then
      new.submitted_at := now();
    end if;
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Admin (exactly one row allowed)
-- ---------------------------------------------------------------------------
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  singleton boolean not null default true unique check (singleton),
  created_at timestamptz not null default now()
);
comment on table public.admin_users is 'The single CMS administrator. The unique singleton column makes a second row impossible.';

-- ---------------------------------------------------------------------------
-- Experience types and their schema-driven custom fields
-- ---------------------------------------------------------------------------
create table if not exists public.experience_types (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name jsonb not null check (public.localized_filled(name)),
  description jsonb not null default '{"en":"","ar":""}' check (public.localized_ok(description)),
  icon text check (icon is null or length(icon) <= 40),
  color text check (color is null or color ~ '^#[0-9a-fA-F]{6}$'),
  visual_style text not null default 'generic'
    check (visual_style in ('generic', 'project', 'event', 'leadership', 'learning', 'research', 'volunteering')),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.experience_type_fields (
  id uuid primary key default gen_random_uuid(),
  type_id uuid not null references public.experience_types (id) on delete cascade,
  key text not null check (key ~ '^[a-z][a-z0-9_]{0,47}$'),
  label jsonb not null check (public.localized_filled(label)),
  help jsonb not null default '{"en":"","ar":""}' check (public.localized_ok(help)),
  kind public.field_kind not null,
  required boolean not null default false,
  localized boolean not null default false,
  options jsonb not null default '[]' check (jsonb_typeof(options) = 'array'),
  validation jsonb not null default '{}' check (jsonb_typeof(validation) = 'object'),
  sort_order integer not null default 0,
  show_publicly boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (type_id, key)
);
create index if not exists experience_type_fields_type_idx on public.experience_type_fields (type_id, sort_order);

-- ---------------------------------------------------------------------------
-- Locations (coordinates are optional and never generated automatically)
-- ---------------------------------------------------------------------------
create table if not exists public.locations (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name jsonb not null check (public.localized_filled(name)),
  city jsonb not null default '{"en":"","ar":""}' check (public.localized_ok(city)),
  country jsonb not null default '{"en":"","ar":""}' check (public.localized_ok(country)),
  description jsonb not null default '{"en":"","ar":""}' check (public.localized_ok(description)),
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint locations_coordinates_pair check ((latitude is null) = (longitude is null))
);

-- ---------------------------------------------------------------------------
-- Skills library
-- ---------------------------------------------------------------------------
create table if not exists public.skills (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name jsonb not null check (public.localized_filled(name)),
  category text not null check (length(btrim(category)) between 1 and 60),
  icon text check (icon is null or length(icon) <= 40),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists skills_name_en_unique on public.skills (lower(btrim(name ->> 'en')));
create unique index if not exists skills_name_ar_unique on public.skills (btrim(name ->> 'ar'));

-- ---------------------------------------------------------------------------
-- Media metadata (files live in Supabase Storage buckets public-media / private-media)
-- ---------------------------------------------------------------------------
create table if not exists public.media (
  id uuid primary key default gen_random_uuid(),
  bucket text not null check (bucket in ('public-media', 'private-media')),
  path text not null check (length(path) between 1 and 500),
  kind text not null check (kind in ('image', 'pdf')),
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  width integer check (width is null or width > 0),
  height integer check (height is null or height > 0),
  alt jsonb not null default '{"en":"","ar":""}' check (public.localized_ok(alt)),
  title jsonb not null default '{"en":"","ar":""}' check (public.localized_ok(title)),
  is_public boolean generated always as (bucket = 'public-media') stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (bucket, path)
);

-- ---------------------------------------------------------------------------
-- Experiences
-- ---------------------------------------------------------------------------
create table if not exists public.experiences (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  type_id uuid not null references public.experience_types (id) on delete restrict,
  location_id uuid references public.locations (id) on delete set null,
  status public.publish_status not null default 'draft',
  title jsonb not null check (public.localized_ok(title)),
  summary jsonb not null default '{"en":"","ar":""}' check (public.localized_ok(summary)),
  description jsonb not null default '{"en":"","ar":""}' check (public.localized_ok(description)),
  role jsonb not null default '{"en":"","ar":""}' check (public.localized_ok(role)),
  organization jsonb not null default '{"en":"","ar":""}' check (public.localized_ok(organization)),
  contributions jsonb not null default '{"en":"","ar":""}' check (public.localized_ok(contributions)),
  start_date date,
  end_date date,
  is_current boolean not null default false,
  custom_data jsonb not null default '{}' check (jsonb_typeof(custom_data) = 'object'),
  external_links jsonb not null default '[]' check (jsonb_typeof(external_links) = 'array'),
  show_on_map boolean not null default true,
  featured boolean not null default false,
  sort_order integer not null default 0,
  cover_media_id uuid references public.media (id) on delete set null,
  seo_title jsonb not null default '{"en":"","ar":""}' check (public.localized_ok(seo_title)),
  seo_description jsonb not null default '{"en":"","ar":""}' check (public.localized_ok(seo_description)),
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  submitted_at timestamptz,
  constraint experiences_date_order check (end_date is null or start_date is null or end_date >= start_date),
  -- Defense in depth: the application validates this too, but the database refuses incomplete published rows.
  constraint experiences_publishable check (
    status <> 'published'
    or (public.localized_filled(title) and public.localized_filled(summary) and public.localized_filled(description))
  )
);
create index if not exists experiences_status_idx on public.experiences (status, sort_order, start_date desc);
create index if not exists experiences_type_idx on public.experiences (type_id);
create index if not exists experiences_location_idx on public.experiences (location_id);

create table if not exists public.experience_skills (
  experience_id uuid not null references public.experiences (id) on delete cascade,
  skill_id uuid not null references public.skills (id) on delete cascade,
  primary key (experience_id, skill_id)
);
create index if not exists experience_skills_skill_idx on public.experience_skills (skill_id);

create table if not exists public.experience_media (
  experience_id uuid not null references public.experiences (id) on delete cascade,
  media_id uuid not null references public.media (id) on delete cascade,
  sort_order integer not null default 0,
  primary key (experience_id, media_id)
);
create index if not exists experience_media_media_idx on public.experience_media (media_id);

create table if not exists public.experience_relations (
  experience_id uuid not null references public.experiences (id) on delete cascade,
  related_id uuid not null references public.experiences (id) on delete cascade,
  primary key (experience_id, related_id),
  check (experience_id <> related_id)
);

-- ---------------------------------------------------------------------------
-- Achievements
-- ---------------------------------------------------------------------------
create table if not exists public.achievements (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  status public.publish_status not null default 'draft',
  title jsonb not null check (public.localized_ok(title)),
  description jsonb not null default '{"en":"","ar":""}' check (public.localized_ok(description)),
  issuer jsonb not null default '{"en":"","ar":""}' check (public.localized_ok(issuer)),
  date date,
  experience_id uuid references public.experiences (id) on delete set null,
  external_url text check (external_url is null or external_url ~ '^https?://'),
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  constraint achievements_publishable check (
    status <> 'published'
    or (public.localized_filled(title) and public.localized_filled(description) and public.localized_filled(issuer))
  )
);
create index if not exists achievements_status_idx on public.achievements (status, date desc);

create table if not exists public.achievement_media (
  achievement_id uuid not null references public.achievements (id) on delete cascade,
  media_id uuid not null references public.media (id) on delete cascade,
  sort_order integer not null default 0,
  primary key (achievement_id, media_id)
);
create index if not exists achievement_media_media_idx on public.achievement_media (media_id);

-- ---------------------------------------------------------------------------
-- Guided Journey
-- ---------------------------------------------------------------------------
create table if not exists public.journey_stops (
  id uuid primary key default gen_random_uuid(),
  title jsonb not null check (public.localized_filled(title)),
  description jsonb not null default '{"en":"","ar":""}' check (public.localized_ok(description)),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  theme text not null default 'violet' check (theme in ('violet', 'cyan', 'silver', 'aurora')),
  location_id uuid references public.locations (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists journey_stops_order_idx on public.journey_stops (sort_order);

create table if not exists public.journey_stop_experiences (
  stop_id uuid not null references public.journey_stops (id) on delete cascade,
  experience_id uuid not null references public.experiences (id) on delete cascade,
  sort_order integer not null default 0,
  primary key (stop_id, experience_id)
);
create index if not exists journey_stop_experiences_exp_idx on public.journey_stop_experiences (experience_id);

-- ---------------------------------------------------------------------------
-- Site settings (single row) and audit log
-- ---------------------------------------------------------------------------
create table if not exists public.site_settings (
  id smallint primary key default 1 check (id = 1),
  owner_name jsonb not null default '{"en":"","ar":""}' check (public.localized_ok(owner_name)),
  tagline jsonb not null default '{"en":"","ar":""}' check (public.localized_ok(tagline)),
  headline jsonb not null default '{"en":"","ar":""}' check (public.localized_ok(headline)),
  bio jsonb not null default '{"en":"","ar":""}' check (public.localized_ok(bio)),
  contact_intro jsonb not null default '{"en":"","ar":""}' check (public.localized_ok(contact_intro)),
  contact_email text check (contact_email is null or contact_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  social_links jsonb not null default '[]' check (jsonb_typeof(social_links) = 'array'),
  seo_description jsonb not null default '{"en":"","ar":""}' check (public.localized_ok(seo_description)),
  resume_media_id uuid references public.media (id) on delete set null,
  updated_at timestamptz not null default now()
);
insert into public.site_settings (id) values (1) on conflict (id) do nothing;

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  entity text not null,
  entity_id uuid,
  action text not null,
  summary text not null default '',
  snapshot jsonb,
  actor_id uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists audit_logs_entity_idx on public.audit_logs (entity, entity_id, created_at desc);
create index if not exists audit_logs_created_idx on public.audit_logs (created_at desc);

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['experience_types', 'experience_type_fields', 'locations', 'skills', 'media',
                           'experiences', 'achievements', 'journey_stops', 'site_settings'] loop
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

drop trigger if exists track_publish_status on public.experiences;
create trigger track_publish_status before insert or update of status on public.experiences
  for each row execute function public.track_publish_status();

drop trigger if exists track_publish_status on public.achievements;
create trigger track_publish_status before insert or update of status on public.achievements
  for each row execute function public.track_publish_status();
