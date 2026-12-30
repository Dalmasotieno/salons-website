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
  name text not null,
  price int not null,
  duration_min int not null,
  foreign key (salon_id, booking_id) references bookings (salon_id, id) on delete cascade,
  foreign key (salon_id, service_id) references services (salon_id, id)
    on delete set null (service_id)
);

-- HELPERS
create function is_member(s uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.salon_members
    where salon_id = s and user_id = auth.uid());
$$;

create function is_owner(s uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.salon_members
    where salon_id = s and user_id = auth.uid() and role = 'owner');
$$;

-- SIGN-UP: salon, owner, first stylist and default hours in one transaction
create function create_salon(salon_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  base text;
  candidate text;
  new_id uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  base := trim(both '-' from regexp_replace(lower(salon_name), '[^a-z0-9]+', '-', 'g'));
  if base = '' then base := 'salon'; end if;
  candidate := base;
  if candidate in ('admin','login','signup','api','dashboard','settings') then
    candidate := base || '-salon';
  end if;
  loop
    insert into public.salons (slug, name) values (candidate, salon_name)
      on conflict (slug) do nothing returning id into new_id;
    exit when new_id is not null;
    candidate := base || '-' || substr(gen_random_uuid()::text, 1, 4);
  end loop;
  insert into public.salon_members values (new_id, auth.uid(), 'owner');
  insert into public.staff (salon_id, name) values (new_id, 'Stylist 1');
  insert into public.opening_hours
    select new_id, d, '08:00', '19:00' from generate_series(1, 6) d;
  return new_id;
end $$;

revoke execute on function create_salon(text), is_member(uuid), is_owner(uuid) from public, anon;
grant execute on function create_salon(text), is_member(uuid), is_owner(uuid) to authenticated;

-- PERMISSIONS: start from nothing, then grant what is needed
revoke all on salons, salon_members, services, staff, opening_hours,
  time_off, bookings, booking_services from anon, authenticated;
grant all on salons, salon_members, services, staff, opening_hours,
  time_off, bookings, booking_services to service_role;

grant select on salons, services, staff, opening_hours to anon;
grant select on salons, salon_members, services, staff, opening_hours,
  time_off, bookings, booking_services to authenticated;
grant update (name, tagline, logo_url, hero_url, primary_color, accent_color,
  address, phone, whatsapp, socials, perks, timezone, published)
  on salons to authenticated;
grant insert, update, delete on services, staff, opening_hours, time_off to authenticated;
grant insert, update on bookings, booking_services to authenticated;

-- ROW-LEVEL SECURITY
alter table salons enable row level security;
alter table salon_members enable row level security;
alter table services enable row level security;
alter table staff enable row level security;
alter table opening_hours enable row level security;
alter table time_off enable row level security;
alter table bookings enable row level security;
alter table booking_services enable row level security;

create policy public_read on salons for select to anon, authenticated
  using (published);
create policy member_read on salons for select to authenticated
  using (is_member(id));
create policy owner_update on salons for update to authenticated
  using (is_owner(id)) with check (is_owner(id));

create policy own_membership on salon_members for select to authenticated
  using (user_id = auth.uid());

create policy public_read on services for select to anon, authenticated
  using (active and salon_id in (select id from salons where published));
create policy public_read on staff for select to anon, authenticated
  using (active and salon_id in (select id from salons where published));
create policy public_read on opening_hours for select to anon, authenticated
  using (salon_id in (select id from salons where published));

create policy member_read on services for select to authenticated using (is_member(salon_id));
create policy member_read on staff for select to authenticated using (is_member(salon_id));
create policy member_read on opening_hours for select to authenticated using (is_member(salon_id));

create policy owner_write on services for all to authenticated
  using (is_owner(salon_id)) with check (is_owner(salon_id));
create policy owner_write on staff for all to authenticated
  using (is_owner(salon_id)) with check (is_owner(salon_id));
create policy owner_write on opening_hours for all to authenticated
  using (is_owner(salon_id)) with check (is_owner(salon_id));

create policy member_all on time_off for all to authenticated
  using (is_member(salon_id)) with check (is_member(salon_id));
create policy member_all on bookings for all to authenticated
  using (is_member(salon_id)) with check (is_member(salon_id));
create policy member_all on booking_services for all to authenticated
  using (is_member(salon_id)) with check (is_member(salon_id));