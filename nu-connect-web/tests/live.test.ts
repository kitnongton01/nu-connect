import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { A, B, C, asUser, setupLive } from './liveSetup';

let db: Awaited<ReturnType<typeof setupLive>>;
beforeAll(async () => { db = await setupLive(); }, 30000);
afterAll(async () => { await db?.close(); });
beforeEach(async () => {
  await db.exec('reset role; truncate campus.profiles cascade; truncate campus.blocks');
  await asUser(db,A);
});
const publish = "select public.nu_publish('Alice','study','pair',array['uno','early','uno'])";
const online = 'select public.nu_presence(true)';
const peers = 'select * from public.nu_discover()';
async function pair() {
  for (const id of [B,A]) {
    await asUser(db,id);
    await db.exec(publish + ';' + online);
  }
}

it('limits profile and tag writes to the owner, checks eligibility, and supports erasure', async () => {
  await db.exec(publish);
  await expect(db.exec("select * from campus.profiles")).rejects.toThrow();
  await expect(db.exec("update campus.profiles set nickname='Bob'")).rejects.toThrow();
  await expect(db.exec("select public.nu_publish('A','study','pair',array['bad'])")).rejects.toThrow();
  await db.exec("reset role; update auth.users set email_confirmed_at=null where id='"+A+"'");
  await asUser(db,A);
  await expect(db.exec(publish)).rejects.toThrow();
  await db.exec("reset role; update auth.users set email_confirmed_at=now(),email='x@example.org' where id='"+A+"'");
  await asUser(db,A);
  await expect(db.exec(publish)).rejects.toThrow();
  await db.exec("reset role; update auth.users set email='x@nu.ac.th' where id='"+A+"'");
  await asUser(db,A);
  await db.exec('select public.nu_remove(); reset role');
  expect((await db.query('select * from campus.profile_tags')).rows).toEqual([]);
});

it('filters hidden, expired, and blocked profiles before discovery', async () => {
  await pair();
  expect((await db.query(peers)).rows).toMatchObject([{id:B}]);
  await db.exec("reset role; update campus.profiles set expires_at=now() where id='"+B+"'");
  await asUser(db,A);
  expect((await db.query(peers)).rows).toEqual([]);
  await asUser(db,B);
  await db.exec(online);
  await asUser(db,A);
  expect((await db.query(peers)).rows).toHaveLength(1);
  await asUser(db,B);
  await db.exec("select public.nu_presence(false)");
  await asUser(db,A);
  expect((await db.query(peers)).rows).toEqual([]);
  await asUser(db,B);
  await db.exec(online + "; select public.nu_block('"+A+"')");
  await asUser(db,A);
  expect((await db.query(peers)).rows).toEqual([]);
});

it('deduplicates invitations and protects both reading and sending', async () => {
  await pair();
  const invite = "select public.nu_invite('"+B+"') as id";
  const id = (await db.query<{id:string}>(invite)).rows[0]!.id;
  expect((await db.query(invite)).rows).toEqual([{id}]);
  const send = "select public.nu_send('"+id+"','hello')";
  const read = "select * from public.nu_messages('"+id+"')";
  const accept = "select public.nu_reply('"+id+"','accepted')";
  await expect(db.exec(send)).rejects.toThrow();
  await expect(db.exec(accept)).rejects.toThrow();
  await asUser(db,B);
  await db.exec(accept);
  await db.exec(send);
  await asUser(db,C);
  await expect(db.exec(read)).rejects.toThrow();
  await asUser(db,A);
  expect((await db.query(read)).rows).toMatchObject([{body:'hello'}]);
  await db.exec("select public.nu_block('"+B+"')");
  await asUser(db,B);
  await expect(db.exec(send)).rejects.toThrow();
  await expect(db.exec(read)).rejects.toThrow();
});

it.each(['declined','cancelled','expired'])('prevents contact after %s', async status => {
  await pair();
  const id = (await db.query<{id:string}>("select public.nu_invite('"+B+"') as id")).rows[0]!.id;
  if (status === 'declined') await asUser(db,B);
  if (status === 'expired') await db.exec("reset role; update campus.invites set expires_at=now()");
  else await db.exec("select public.nu_reply('"+id+"','"+status+"')");
  await asUser(db,B);
  await expect(db.exec("select public.nu_reply('"+id+"','accepted')")).rejects.toThrow();
  await expect(db.exec("select public.nu_send('"+id+"','hello')")).rejects.toThrow();
});

it('limits requests and cascades auth account deletion', async () => {
  await pair();
  for (let i = 0; i < 5; i++) {
    await db.query("select public.nu_reply(public.nu_invite($1), 'cancelled')", [B]);
  }
  await expect(db.query('select public.nu_invite($1)', [B])).rejects.toThrow('rate limit');
  await db.exec('reset role; begin');
  try {
    await db.query('delete from auth.users where id=$1', [A]);
    expect((await db.query('select * from campus.invites')).rows).toEqual([]);
    expect((await db.query('select * from campus.profiles where id=$1', [A])).rows).toEqual([]);
  } finally {
    await db.exec('rollback');
  }
});

it('does not restore explicit withdrawal with an old heartbeat', async () => {
  await pair();
  await db.exec('select public.nu_presence(false); select public.nu_heartbeat()');
  await asUser(db,B);
  expect((await db.query(peers)).rows).toEqual([]);
});
