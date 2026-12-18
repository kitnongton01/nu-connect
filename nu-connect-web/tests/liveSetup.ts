import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';

export const A = '00000000-0000-4000-8000-000000000001';
export const B = '00000000-0000-4000-8000-000000000002';
export const C = '00000000-0000-4000-8000-000000000003';

export async function asUser(db: PGlite, user: string) {
  await db.exec('reset role; set role authenticated');
  await db.query("select set_config('test.uid', $1, false)", [user]);
}

export async function setupLive() {
  const db = new PGlite();
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users(id uuid primary key, email text, email_confirmed_at timestamptz, banned_until timestamptz, deleted_at timestamptz);
    create function auth.uid() returns uuid language sql stable as $$ select current_setting('test.uid',true)::uuid $$;
    grant usage on schema auth to authenticated;
  `);
  for (const user of [A, B, C]) {
    await db.query("insert into auth.users values ($1, $1::uuid::text || '@nu.ac.th',now(),null,null)", [user]);
  }
  const path = 'supabase/migrations';
  for (const file of readdirSync(path).filter(f => f.endsWith('.sql')).sort()) {
    await db.exec(readFileSync(path + '/' + file, 'utf8'));
  }
  return db;
}
