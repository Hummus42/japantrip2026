import { beforeAll, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
// Runs the real schema on a real Postgres engine, with the few Supabase pieces it relies on stubbed.
const db = new PGlite(), us = '11111111-1111-1111-1111-111111111111', stranger = '22222222-2222-2222-2222-222222222222'
const as = (role: string, id: string | null, sql: string) => db.transaction(async t => { await t.exec(`set local role ${role}; select set_config('request.uid', '${id ?? ''}', true)`); return (await t.query<any>(sql)).rows })
beforeAll(async () => {
  await db.exec(`create role anon; create role authenticated; create schema auth; grant usage on schema auth to anon, authenticated;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    create publication supabase_realtime;
    alter default privileges in schema public grant all on tables to anon, authenticated;`)
  await db.exec(readFileSync('supabase/schema.sql', 'utf8'))
  await db.exec(`create schema storage; grant usage on schema storage to authenticated, anon;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (bucket_id text, name text); alter table storage.objects enable row level security; grant select, insert, update, delete on storage.objects to authenticated, anon;
    create function storage.foldername(name text) returns text[] language sql as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$; grant execute on function storage.foldername(text) to authenticated, anon;`)
  await db.exec(readFileSync('supabase/photos.sql', 'utf8'))
  await db.exec(`insert into auth.users values ('${us}', 'first@example.com'), ('${stranger}', 'x@example.com')`)
  await db.exec(readFileSync('supabase/add-travelers.sql', 'utf8'))
  await as('authenticated', us, `insert into items (trip_id, collection, id, data) values ('our-trip', 'notes', 'n1', '{"a":1}')`)
})
it('lets a traveler read and update, and records who did it', async () => {
  await as('authenticated', us, `insert into items (trip_id, collection, id, data) values ('our-trip', 'notes', 'n1', '{"a":2}') on conflict (trip_id, collection, id) do update set data = excluded.data`)
  const [r] = await as('authenticated', us, 'select * from items'); expect(r.data).toEqual({ a: 2 }); expect(r.updated_by).toBe(us)
})
it('shows a signed-in stranger nothing and refuses their writes', async () => {
  expect(await as('authenticated', stranger, 'select * from items')).toEqual([])
  expect(await as('authenticated', stranger, 'select * from trip_members')).toEqual([])
  await expect(as('authenticated', stranger, `insert into items (trip_id, collection, id) values ('our-trip', 'notes', 'n2')`)).rejects.toThrow(/row-level security/)
  await as('authenticated', stranger, `update items set data = '{}'`)
  expect((await as('authenticated', us, 'select data from items'))[0].data).toEqual({ a: 2 })
})
it('does not let anyone add themselves to a trip', async () => { await expect(as('authenticated', stranger, `insert into trip_members values ('our-trip', '${stranger}')`)).rejects.toThrow(/permission denied/) })
it('refuses signed-out visitors and hard deletes', async () => {
  await expect(as('anon', null, 'select * from items')).rejects.toThrow(/permission denied/)
  await expect(as('authenticated', us, 'delete from items')).rejects.toThrow(/permission denied/)
})
it('keeps photo files to the travelers, inside their own folder', async () => {
  const add = (who: string, name: string) => as('authenticated', who, `insert into storage.objects values ('trip-photos', '${name}')`)
  await add(us, 'our-trip/a.jpg'); expect(await as('authenticated', us, 'select name from storage.objects')).toHaveLength(1)
  await expect(add(us, 'other-trip/a.jpg')).rejects.toThrow(/row-level security/); await expect(add(us, 'a.jpg')).rejects.toThrow(/row-level security/); await expect(add(stranger, 'our-trip/b.jpg')).rejects.toThrow(/row-level security/)
  expect(await as('authenticated', stranger, 'select name from storage.objects')).toEqual([]); expect(await as('anon', null, 'select name from storage.objects')).toEqual([])
  await as('authenticated', stranger, 'delete from storage.objects'); expect(await as('authenticated', us, 'select name from storage.objects')).toHaveLength(1)
  expect((await db.query<any>('select public from storage.buckets')).rows[0].public).toBe(false)
})
