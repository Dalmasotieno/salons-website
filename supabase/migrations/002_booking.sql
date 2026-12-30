create or replace function free_slots(p_slug text, p_day date, p_services uuid[], p_staff uuid default null)
returns table (slot time, staff_id uuid)
language sql stable security definer set search_path = '' as $$
  with salon as (
    select id, timezone from public.salons where slug = p_slug and published
  ), need as (
    select sum(v.duration_min)::int as minutes
    from public.services v join salon s on v.salon_id = s.id
    where v.active and v.id = any(p_services)
    having count(*) = cardinality(p_services)
  ), times as (
    select s.id as salon_id, t as local_start,
      t at time zone s.timezone as starts_at,
      (t + make_interval(mins => n.minutes)) at time zone s.timezone as ends_at
    from salon s
    cross join need n
    join public.opening_hours h
      on h.salon_id = s.id and h.weekday = extract(dow from p_day)
    cross join lateral generate_series(
      p_day + h.opens,
      p_day + h.closes - make_interval(mins => n.minutes),
      interval '30 minutes') t
    where p_day <= (now() at time zone s.timezone)::date + 60
  )
  select x.local_start::time, f.id
  from times x
  join public.staff f on f.salon_id = x.salon_id and f.active
  where x.starts_at > now()
    and (p_staff is null or f.id = p_staff)
    and not exists (
      select 1 from public.bookings b
      where b.staff_id = f.id and b.status in ('pending','confirmed')
        and b.starts_at < x.ends_at and b.ends_at > x.starts_at)
    and not exists (
      select 1 from public.time_off o
      where o.salon_id = x.salon_id and (o.staff_id is null or o.staff_id = f.id)
        and o.starts_at < x.ends_at and o.ends_at > x.starts_at)
  order by 1, 2;
$$;

create or replace function book_slot(p_slug text, p_day date, p_time time,
  p_services uuid[], p_name text, p_phone text, p_staff uuid default null)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  s record;
  c record;
  minutes int;
  starts timestamptz;
  new_id uuid;
  phone text := regexp_replace(coalesce(p_phone, ''), '\s', '', 'g');
begin
  if length(trim(coalesce(p_name, ''))) not between 1 and 80 then
    raise exception 'Enter your name';
  end if;
  if phone !~ '^(\+?254|0)[0-9]{9}$' then
    raise exception 'Enter a valid phone number';
  end if;
  phone := '+254' || right(phone, 9);

  select id, timezone into s from public.salons where slug = p_slug and published;
  if not found then raise exception 'Salon not found'; end if;

  perform pg_advisory_xact_lock(hashtext(s.id::text || phone));
  if (select count(*) from public.bookings b
      where b.salon_id = s.id and b.customer_phone = phone
        and b.status in ('pending','confirmed') and b.starts_at > now()) >= 3 then
    raise exception 'You already have 3 upcoming bookings. Please call the salon.';
  end if;

  select sum(duration_min) into minutes from public.services
    where salon_id = s.id and id = any(p_services);
  starts := (p_day + p_time) at time zone s.timezone;

  for c in select f.staff_id from public.free_slots(p_slug, p_day, p_services, p_staff) f
           where f.slot = p_time loop
    begin
      insert into public.bookings
        (salon_id, staff_id, customer_name, customer_phone, starts_at, ends_at)
      values (s.id, c.staff_id, trim(p_name), phone, starts,
        starts + make_interval(mins => minutes))
      returning id into new_id;

      insert into public.booking_services
        (salon_id, booking_id, service_id, name, price, duration_min)
      select s.id, new_id, v.id, v.name, v.price, v.duration_min
      from public.services v where v.salon_id = s.id and v.id = any(p_services);

      return new_id;
    exception when exclusion_violation then
      null; -- taken a moment ago, try the next stylist
    end;
  end loop;

  raise exception 'That time is no longer free. Please pick another.';
end $$;

revoke execute on function free_slots(text, date, uuid[], uuid) from public;
revoke execute on function book_slot(text, date, time, uuid[], text, text, uuid) from public;
grant execute on function free_slots(text, date, uuid[], uuid) to anon, authenticated;
grant execute on function book_slot(text, date, time, uuid[], text, text, uuid) to anon, authenticated;