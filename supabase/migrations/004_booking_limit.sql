create or replace function limit_public_bookings() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if public.is_member(new.salon_id) then
    return new;
  end if;
  perform pg_advisory_xact_lock(hashtext('limit' || new.salon_id::text));
  if (select count(*) from public.bookings
      where salon_id = new.salon_id and created_at > now() - interval '1 hour') >= 10
  or (select count(*) from public.bookings
      where salon_id = new.salon_id and created_at > now() - interval '1 day') >= 30 then
    raise exception 'Online booking is very busy right now. Please message the salon on WhatsApp.';
  end if;
  return new;
end $$;

drop trigger if exists limit_public_bookings on bookings;
create trigger limit_public_bookings before insert on bookings
  for each row execute function limit_public_bookings();