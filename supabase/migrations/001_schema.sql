create extension if not exists btree_gist;

-- TABLES
create table salons (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  tagline text, logo_url text, hero_url text,
  primary_color text not null default '#3d1340' check (primary_color ~ '^#[0-9a-fA-F]{6}$'),
  accent_color text not null default '#e8407a' check (accent_color ~ '^#[0-9a-fA-F]{6}$'),
  address text, phone text, whatsapp text,
  socials jsonb not null default '{}',
  perks jsonb not null default '[]',
  timezone text not null default 'Africa/Nairobi',
  published boolean not null default false,
  created_at timestamptz not null default now()
);

create table salon_members (
  salon_id uuid not null references salons on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role text not null check (role in ('owner','staff')),
  primary key (salon_id, user_id)
);

create table services (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons on delete cascade,
  name text not null, description text, image_url text,
  duration_min int not null check (duration_min between 5 and 720),
  price int not null check (price >= 0),
  active boolean not null default true,
  unique (salon_id, id)
);

create table staff (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons on delete cascade,
  name text not null,
  active boolean not null default true,
  unique (salon_id, id)
);

create table opening_hours (
  salon_id uuid not null references salons on delete cascade,
  weekday int not null check (weekday between 0 and 6), -- 0 = Sunday
  opens time not null,
  closes time not null check (closes > opens),
  primary key (salon_id, weekday)
);

create table time_off (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons on delete cascade,
  staff_id uuid, -- empty = whole salon
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  foreign key (salon_id, staff_id) references staff (salon_id, id) on delete cascade
);

create table bookings (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons on delete cascade,
  staff_id uuid not null,
  customer_name text not null,
  customer_phone text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  status text not null default 'pending'
    check (status in ('pending','confirmed','cancelled','completed')),
  created_at timestamptz not null default now(),
  unique (salon_id, id),
  foreign key (salon_id, staff_id) references staff (salon_id, id),
  constraint no_overlap exclude using gist (
    staff_id with =, tstzrange(starts_at, ends_at) with &&
  ) where (status in ('pending','confirmed'))
);

create table booking_services (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null,
  booking_id uuid not null,
  service_id uuid,
  name text not