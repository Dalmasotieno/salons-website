-- Run after 001_schema.sql. Everything is rolled back at the end.
begin;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.local');
set local role authenticated;

-- Salon B creates a salon and a booking
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b"}', true);
do $$
declare s uuid := create_salon('Isolation Test B');
begin
  perform set_config('test.b', s::text, true);
  insert into bookings (salon_id, staff_id, customer_name, customer_phone, starts_at, ends_at)
    select s, id, 'Client', '0700000000', now(), now() + interval '1 hour'
    from staff where salon_id = s;
  assert (select count(*) from bookings where salon_id = s) = 1, 'B cannot see own booking';
end $$;

-- Salon A tries to reach B
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
do $$
declare
  b uuid := current_setting('test.b')::uuid;
  n int;
begin
  perform create_salon('Isolation Test A');
  assert not exists (select 1 from salons where id = b), 'A sees unpublished B';
  assert not exists (select 1 from bookings where salon_id = b), 'A sees B bookings';
  update bookings set status = 'cancelled' where salon_id = b;
  get diagnostics n = row_count;
  assert n = 0, 'A changed B bookings';
  update salons set name = 'Hacked' where id = b;
  get diagnostics n = row_count;
  assert n = 0, 'A renamed B';
  begin
    insert into services (salon_id, name, duration_min, price) values (b, 'Fake', 60, 1);
    raise exception 'A added a service to B';
  exception when insufficient_privilege then null;
  end;
end $$;
rollback;