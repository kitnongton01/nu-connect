import { it, expect } from 'vitest';
import { setupLive, A, B, C, asUser } from './liveSetup';

it('enforces seats, revision, expiry, reconnect and terminal moves', async () => {
  const db = await setupLive();
  try {
    for (const user of [B,A]) {
      await asUser(db,user);
      await db.exec("select nu_publish('A','study','pair',array['uno']); select nu_presence(true)");
    }
    const host = () => db.query<{nu_host:string}>('select nu_host($1)',[B]);
    await expect(host()).rejects.toThrow();
    const invite = (await db.query<{id:string}>('select nu_invite($1) id',[B])).rows[0]!.id;
    await asUser(db,B);
    await db.query("select nu_reply($1,'accepted')",[invite]);
    await asUser(db,A);
    const id = (await host()).rows[0]!.nu_host;
    expect((await host()).rows[0]?.nu_host).toBe(id);
    const move = (rev:number, index:number) => db.query('select nu_move($1,$2,$3)',[id,rev,index]);
    const join = () => db.query('select nu_join($1)',[id]);
    const rooms = () => db.query('select * from nu_rooms()');
    await expect(move(0,0)).rejects.toThrow();
    await asUser(db,C);
    expect((await rooms()).rows).toEqual([]);
    await expect(join()).rejects.toThrow();
    await asUser(db,B);
    await join();
    await expect(move(0,0)).rejects.toThrow();
    await asUser(db,A);
    await move(0,0);
    await asUser(db,B);
    await expect(move(0,1)).rejects.toThrow();
    await expect(move(1,0)).rejects.toThrow();
    await move(1,3);
    await asUser(db,A);
    await move(2,1);
    await asUser(db,B);
    await move(3,4);
    await asUser(db,A);
    await move(4,2);
    await asUser(db,B);
    expect((await rooms()).rows).toMatchObject([{winner:1,cells:[1,1,1,2,2,0,0,0,0]}]);
    await expect(move(5,5)).rejects.toThrow();
    await db.exec('reset role; update campus.games set expires_at=now()');
    await asUser(db,A);
    expect((await rooms()).rows).toEqual([]);
    await host();
    await db.query('select nu_block($1)',[B]);
    expect((await rooms()).rows).toEqual([]);
  } finally { await db.close(); }
}, 30000);
