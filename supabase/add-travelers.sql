-- Run after creating both users under Authentication > Users. Replace the addresses here,
-- in the SQL editor only. Do not commit real addresses.
insert into public.trips (id) values ('our-trip') on conflict do nothing;
insert into public.trip_members (trip_id, user_id)
select 'our-trip', id from auth.users where email in ('first@example.com', 'second@example.com')
on conflict do nothing;
-- Should list exactly the people you expect:
select u.email from public.trip_members m join auth.users u on u.id = m.user_id where m.trip_id = 'our-trip';
