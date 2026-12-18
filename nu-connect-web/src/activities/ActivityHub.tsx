import { useEffect, useState } from 'react';
import { ModalShell } from '../components/modals/ModalShell';
import { MATCH_GOALS } from '../data/mockCampusData';
import { liveClient } from '../live/client';
import type { MatchGoalType, PlayerProfile } from '../types';
import {
  approvedBoundaries, demoActivities, duration, localCheckIn, localReply, nearby, suggestZone,
  zones, type Activity, type CheckIn, type Zone,
} from './model';

interface Props {
  profile: PlayerProfile;
  blockedIds: string[];
  onClose: () => void;
  userId?: string | null;
  embedded?: boolean;
}

const primary = 'min-h-[44px] rounded-[20px] bg-[#d26488] px-4 text-sm font-semibold text-white disabled:opacity-50';
const secondary = 'min-h-[44px] rounded-[20px] border border-[#eadcc9] px-3 text-sm font-semibold text-[#50484b] disabled:opacity-50';
const field = 'block min-h-[44px] w-full rounded-[20px] border border-[#eadcc9] bg-white px-2 text-base';
const zoneOptions = Object.entries(zones).map(([key, label]) => <option key={key} value={key}>{label}</option>);
const clock = (time: number) => new Date(time).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });

interface ZoneState {
  approved: Zone[];
  zone: Zone | null;
  expires: number | null;
}

function CheckInPanel({ blockedIds, now, live }: Pick<Props, 'blockedIds'> & { now: number; live: boolean }) {
  const [allowed, setAllowed] = useState<Zone[]>(() => live ? [] : Object.keys(zones) as Zone[]);
  const [names, setNames] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [revision, reload] = useState(0);
  const [zone, setZone] = useState<Zone>('library');
  const [check, setCheck] = useState<CheckIn | null>(null);
  const [hint, setHint] = useState('');
  useEffect(() => {
    if (check && now >= check.expiresAt) setCheck(null);
  }, [check, now]);

  useEffect(() => {
    if (!live || !liveClient) return;
    const client = liveClient;
    let active = true;
    let timer: number;
    async function sync() {
      const result = await client.rpc('nu_zone_state');
      if (!active) return;
      if (result.error || !Array.isArray(result.data?.approved)) {
        setNames([]);
        setHint('ตรวจสอบสถานะไม่ได้ กรุณาลองอีกครั้ง');
      } else {
        const state: ZoneState = result.data;
        setAllowed(state.approved);
        setZone(prev => state.approved.includes(prev) ? prev : state.approved[0] ?? 'library');
        setCheck(state.zone && state.expires ? { zone: state.zone, expiresAt: state.expires } : null);
        if (state.zone) {
          const peers = await client.rpc('nu_nearby');
          if (!active) return;
          setNames((peers.data ?? []).map((peer: {nickname:string}) => peer.nickname));
        } else setNames([]);
      }
      timer = window.setTimeout(sync, 10000);
    }
    void sync();
    return () => { active = false; window.clearTimeout(timer); };
  }, [live, revision]);

  async function change(next: Zone | null) {
    if (!live) {
      setCheck(next ? localCheckIn(next, Date.now()) : null);
      return;
    }
    setBusy(true);
    try {
      const result = await liveClient?.rpc('nu_checkin', { p_zone: next });
      if (!result || result.error) {
        setHint('ทำรายการไม่ได้ ตรวจสอบสถานะออนไลน์แล้วลองอีกครั้ง');
        return;
      }
      setHint('');
      setNames([]);
      setCheck(next ? localCheckIn(next, Date.now()) : null);
      reload(value => value + 1);
    } finally { setBusy(false); }
  }

  if (live && !allowed.length && !check) return <p>{hint || 'ปิดการแชร์โซนและ GPS ระหว่างรออนุมัติ'}</p>;

  async function locate() {
    const suggestion = await suggestZone(approvedBoundaries.filter(b => allowed.includes(b.id)), window.location.protocol === 'https:');
    if (suggestion) setZone(suggestion);
    setHint(suggestion ? 'ตรวจสอบโซนก่อนกดเช็กอิน' : 'เลือกโซนด้วยตัวเองได้เลย');
  }

  return <section className="space-y-2 rounded-2xl bg-[#e4f2e7] p-4">
    <h3 className="font-bold text-teal-900">เช็กอินพื้นที่สาธารณะ</h3>
    {check && check.expiresAt > now ? <>
      <p>{zones[check.zone]} · ถึง {clock(check.expiresAt)} น.</p>
      <p>{live ? 'เพื่อนในโซนนี้' : 'เพื่อนจำลองในโซนนี้'} · {(live ? names : nearby(check, blockedIds, now).map(p => p.nickname)).join(' · ') || 'ยังไม่มีใคร'}</p>
      <button className={secondary} disabled={busy} onClick={() => change(null)}>หยุดแชร์</button>
    </> : <>
      <p className="text-sm">{live ? 'เมื่อเช็กอิน เพื่อนออนไลน์ที่เช็กอินโซนเดียวกันจะเห็นชื่อของคุณ 30 นาที แม้ปิดหน้าต่าง หยุดแชร์ได้ทุกเมื่อ' : 'ทดลองเลือกโซนเฉพาะในหน้าต่างนี้ ไม่มีการส่งตำแหน่งไปที่เซิร์ฟเวอร์'}</p>
      <select className={field} aria-label="โซนเช็กอิน" value={zone} onChange={e => setZone(e.target.value as Zone)}>
        {allowed.map(id => <option key={id} value={id}>{zones[id]}</option>)}
      </select>
      <div className="flex flex-wrap gap-2">
        <button className={primary} disabled={busy || !allowed.includes(zone)} onClick={() => change(zone)}>เช็กอิน 30 นาที</button>
        {approvedBoundaries.length > 0
          ? <button className={secondary} onClick={locate}>แนะนำโซนด้วย GPS ครั้งเดียว</button>
          : <span className="self-center text-xs">GPS ปิดอยู่ระหว่างรออนุมัติ</span>}
      </div>
    </>}
    <p role="status" className="text-sm">{hint}</p>
  </section>;
}

export function ActivityHub(props: Props) {
  const content = <ActivityList key={props.userId ?? 'demo'} {...props} />;
  if (props.embedded) return content;
  return <ModalShell title="กิจกรรมใน มน." onClose={props.onClose}>{content}</ModalShell>;
}

function ActivityList({ profile, blockedIds, userId }: Props) {
  const [events, setEvents] = useState<Activity[]>(() => userId ? [] : demoActivities());
  const [now, setNow] = useState(Date.now);
  const [kind, setKind] = useState<MatchGoalType>(profile.todayGoal);
  const [delay, setDelay] = useState(0);
  const [seats, setSeats] = useState(4);
  const [zone, setZone] = useState<Zone | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    let timer: number;
    async function load() {
      const result = await liveClient?.rpc('nu_activities');
      if (!active) return;
      if (result?.error || !result?.data) {
        setEvents([]);
        setError('โหลดกิจกรรมไม่ได้ ลองตรวจสอบการเข้าสู่ระบบ');
      } else setEvents(result.data as Activity[]);
      timer = window.setTimeout(load, 10_000);
    }
    void load();
    return () => { active = false; window.clearTimeout(timer); };
  }, [userId, refresh]);

  async function submit(action: 'create' | 'join' | 'leave' | 'cancel', id?: string) {
    if (busy) return;
    setError('');
    if (userId) {
      setBusy(true);
      try {
        const result = action === 'create'
          ? await liveClient?.rpc('nu_post_activity', { p_kind: kind, p_delay: delay, p_seats: seats, p_zone: null })
          : await liveClient?.rpc('nu_activity_reply', { p_id: id, p_action: action });
        if (!result || result.error) setError('ทำรายการไม่ได้ ตรวจสอบสถานะออนไลน์และจำนวนที่ว่าง');
      } finally {
        setBusy(false);
        setRefresh(n => n + 1);
      }
      return;
    }
    const time = Date.now();
    if (action === 'create') {
      const starts = time + delay * 60_000;
      const entry: Activity = { id: crypto.randomUUID(), host: 'self', nickname: profile.nickname,
        kind, starts, ends: starts + duration, seats, zone, occupied: 1, status: 'host' };
      setEvents(prev => [entry, ...prev.filter(e => e.ends > time)]);
    } else if (action === 'cancel') {
      setEvents(prev => prev.filter(e => e.id !== id || e.status !== 'host'));
    } else {
      setEvents(prev => prev.map(e => e.id === id ? localReply(e, action, blockedIds, time) : e));
    }
  }

  const active = events.filter(e => e.ends > now && !blockedIds.includes(e.host));
  return <div className="space-y-4 text-sm text-[#50484b]">
    <CheckInPanel blockedIds={blockedIds} now={now} live={Boolean(userId)} />
    {userId && <p>กิจกรรมสำหรับเพื่อนที่รับคำเชิญกันแล้วเท่านั้น</p>}
    <section className="space-y-3">
      <h3 className="font-bold">ชวนเพื่อนทำกิจกรรม 30 นาที</h3>
      {!userId && <p>ข้อมูลจำลองจะหายเมื่อปิดหน้าต่างนี้</p>}
      <select aria-label="ประเภทกิจกรรม" className={field} value={kind} onChange={e => setKind(e.target.value as MatchGoalType)}>
        {MATCH_GOALS.map(goal => <option key={goal.id} value={goal.id}>{goal.title}</option>)}
      </select>
      <div className="grid grid-cols-2 gap-3">
        <label>เริ่ม<select className={field} value={delay} onChange={e => setDelay(Number(e.target.value))}>
          {[0,15,30].map(m => <option key={m} value={m}>{m ? 'อีก ' + m + ' นาที' : 'ตอนนี้'}</option>)}
        </select></label>
        <label>รวมผู้จัด<select className={field} value={seats} onChange={e => setSeats(Number(e.target.value))}>
          {[2,3,4,5,6,7,8].map(n => <option key={n} value={n}>{n} คน</option>)}
        </select></label>
      </div>
      {!userId && <select aria-label="จุดนัดพบ" className={field} value={zone ?? ''} onChange={e => setZone((e.target.value || null) as Zone | null)}>
        <option value="">ไม่ระบุจุดนัดพบ</option>{zoneOptions}
      </select>}
      <button disabled={busy || active.filter(e => e.status === 'host').length >= 3} className={primary} onClick={() => submit('create')}>สร้างกิจกรรม</button>
      {error && <p role="alert" className="text-red-700">{error}</p>}
    </section>
    <section className="space-y-2">
      <h3 className="font-bold">กิจกรรมและคำเชิญ ({active.length})</h3>
      {!active.length && <p>ยังไม่มีกิจกรรม</p>}
      {active.map(e => <article key={e.id} className="flex flex-wrap items-center justify-between gap-2 rounded-[20px] border border-white p-3">
        <div className="min-w-0 break-words">
          <p className="font-semibold">{MATCH_GOALS.find(g => g.id === e.kind)?.title} · {e.nickname}</p>
          <p>{clock(e.starts)}–{clock(e.ends)} · {e.occupied}/{e.seats} คน {e.zone && zones[e.zone]}</p>
        </div>
        {e.status === 'host' && <button disabled={busy} className={secondary} onClick={() => submit('cancel',e.id)}>ยกเลิกกิจกรรม</button>}
        {e.status === 'joined' && <button disabled={busy} className={secondary} onClick={() => submit('leave',e.id)}>ออกจากกิจกรรม</button>}
        {e.status === 'invited' && <button disabled={busy || e.occupied >= e.seats} className={primary} onClick={() => submit('join',e.id)}>{e.occupied >= e.seats ? 'เต็มแล้ว' : 'รับคำเชิญ'}</button>}
      </article>)}
    </section>
  </div>;
}
