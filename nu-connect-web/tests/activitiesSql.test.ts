import { it, expect } from 'vitest';
import { setupLive, asUser, A, B, C } from './liveSetup';

it('gates location, limits seats to accepted contacts and handles withdrawal, blocking and expiry', async () => {
  const db = await setupLive();
  try {
    for (const user of [A, B, C]) {
      await asUser(db, user);
      await db.exec("select public.nu_publish('Student','study','pair',array['uno']); select public.nu_presence(true)");
    }
    const zoneState = () => db.query('select nu_zone_state() as state');
    expect((await zoneState()).rows).toEqual([{state:{approved:[],zone:null,expires:null}}]);
    await expect(db.query("select public.nu_checkin('library')")).rejects.toThrow();
    await expect(db.query("select public.nu_post_activity('study',0,2,'library')")).rejects.toThrow();
    await db.exec("reset role; insert into campus.approved_zones values ('library')");
    await asUser(db, A);
    await db.exec("select public.nu_checkin('library')");
    expect((await zoneState()).rows).toMatchObject([{state:{approved:['library'],zone:'library'}}]);
    const event = await db.query<{ id: string }>("select public.nu_post_activity('study',0,2,null) as id");
    const id = event.rows[0]?.id;
    const join = () => db.query("select public.nu_activity_reply($1,'join')", [id]);
    const list = () => db.query("select * from public.nu_activities()");
    const peers = () => db.query("select * from public.nu_nearby()");
    await asUser(db, B);
    expect((await peers()).rows).toHaveLength(0);
    await db.exec("select public.nu_checkin('library')");
    expect((await peers()).rows).toHaveLength(1);
    await db.exec('select public.nu_checkin(null)');
    expect((await peers()).rows).toHaveLength(0);
    expect((await zoneState()).rows).toMatchObject([{state:{zone:null}}]);
    await expect(join()).rejects.toThrow();
    await db.exec('reset role');
    for (const guest of [B,C]) {
      await db.query("insert into campus.invites(sender,recipient,status,expires_at) values ($1,$2,'accepted',now()+interval '1 hour')", [A, guest]);
    }
    await asUser(db, B);
    await join();
    await join();
    expect((await list()).rows).toMatchObject([{ occupied: 2, status: 'joined' }]);
    await asUser(db, C);
    await expect(join()).rejects.toThrow();
    await asUser(db, B);
    await db.query("select public.nu_activity_reply($1,'leave')",[id]);
    await asUser(db, C);
    await join();
    await db.query("select public.nu_block($1)",[A]);
    expect((await list()).rows).toHaveLength(0);
    await expect(join()).rejects.toThrow();
    await asUser(db, A);
    await db.query("select public.nu_activity_reply($1,'cancel')",[id]);
    expect((await list()).rows).toHaveLength(0);
    await db.exec("select public.nu_post_activity('study',0,2,null); reset role; update campus.activities set starts_at=now()-interval '1 hour'");
    await asUser(db, A);
    expect((await list()).rows).toHaveLength(0);
  } finally { await db.close(); }
}, 45000);
