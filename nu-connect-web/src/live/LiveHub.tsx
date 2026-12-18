import { useEffect, useState, type ReactNode } from 'react';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { ModalShell } from '../components/modals/ModalShell';
import { MATCH_GOALS } from '../data/mockCampusData';
import { habits, socialStyles } from '../data/discovery';
import type { PlayerProfile } from '../types';
import { liveClient } from './client';

interface Props {
  profile: PlayerProfile;
  onClose: () => void;
  renderExtras?: (userId: string) => ReactNode;
  renderFriendAction?: (peerId: string) => ReactNode;
}

interface Peer {
  id: string;
  nickname: string;
  goal: string;
  shared: string[] | null;
  same_style: boolean;
}
interface Contact {
  id: string;
  peer: string;
  nickname: string;
  status: 'pending' | 'accepted';
  incoming: boolean;
}
interface Message { id: number; mine: boolean; body: string }

const labels: Record<string, string> = {
  uno: 'บอร์ดเกม / UNO', code: 'ติวเขียนโค้ด', books: 'อ่านหนังสือหอสมุด',
  coffee: 'คาเฟ่ฮอปปิ้ง', photo: 'ถ่ายรูป / คอนเทนต์', music: 'ฟังเพลงอินดี้', sport: 'กีฬา / วิ่งรอบ ม.',
  ...habits,
};
const goalName = (id: string) => MATCH_GOALS.find(goal => goal.id === id)?.title;
const button = 'rounded-[20px] bg-[#d26488] px-3 py-2 text-sm font-semibold text-white min-h-[44px] disabled:opacity-50';
const field = 'min-w-0 rounded-[20px] border border-[#eadcc9] bg-white p-2 text-[16px]';
const row = 'flex flex-wrap items-center gap-2';
const card = 'grid gap-2 rounded-[20px] border border-white p-3';
const errorText = 'ทำรายการไม่ได้ โปรดตรวจสอบสิทธิ์ บัญชี มน. หรือการเชื่อมต่อ แล้วลองใหม่';

export function LiveHub(props: Props) {
  const [user, setUser] = useState<User | null>(null);
  useEffect(() => {
    if (!liveClient) return;
    const { data } = liveClient.auth.onAuthStateChange((_, session) => setUser(session?.user ?? null));
    return () => data.subscription.unsubscribe();
  }, []);
  return <ModalShell title="เพื่อนออนไลน์" subtitle={liveClient ? 'เชื่อมต่อบัญชีมหาวิทยาลัย' : 'โหมดสาธิต · ยังไม่ตั้งค่า Supabase'} onClose={props.onClose}>
    {!liveClient ? <p>ยังไม่ได้ตั้งค่า Supabase จึงค้นหาเพื่อนจริงไม่ได้ ข้อมูลตัวอย่างยังอยู่ในเครื่อง</p> :
      user ? <Member key={user.id} {...props} client={liveClient} user={user} /> : <Login client={liveClient} />}
  </ModalShell>;
}

function Login({ client }: { client: SupabaseClient }) {
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function submit() {
    setBusy(true);
    setError(false);
    try {
      const result = sent
        ? await client.auth.verifyOtp({ email, token: otp.trim(), type: 'email' })
        : await client.auth.signInWithOtp({ email });
      if (result.error) throw result.error;
      setSent(true);
    } catch { setError(true); }
    finally { setBusy(false); }
  }
  return <form className="grid gap-3" onSubmit={e => { e.preventDefault(); void submit(); }}>
    <p>ใช้อีเมลมหาวิทยาลัยเพื่อสมัครหรือเข้าสู่ระบบ ข้อมูลในเดโมไม่ใช่บัญชีจริง</p>
    <input className={field} required type="email" aria-label="อีเมล มน." placeholder="name@nu.ac.th"
      value={email} disabled={sent || busy} onChange={e => setEmail(e.target.value.trim().toLowerCase())} />
    {sent && <input className={field} aria-label="รหัสจากอีเมล" placeholder="รหัสจากอีเมล" autoComplete="one-time-code"
      required inputMode="numeric" value={otp} onChange={e => setOtp(e.target.value)} />}
    <button className={button} disabled={busy || !/^[^@\s]+@nu\.ac\.th$/.test(email)}>{sent ? 'ยืนยันรหัส' : 'ส่งรหัสเข้าอีเมล'}</button>
    {sent && <button type="button" disabled={busy} onClick={() => { setSent(false); setOtp(''); }}>เปลี่ยนอีเมล / ขอรหัสใหม่</button>}
    {error && <p role="alert">{errorText}</p>}
  </form>;
}

function Member({ client, user, profile, renderExtras, renderFriendAction }: Props & { client: SupabaseClient; user: User }) {
  const [visible, setVisible] = useState(false);
  const [peers, setPeers] = useState<Peer[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [thread, setThread] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [offline, setOffline] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [offset, setOffset] = useState(0);
  const tags = Object.keys(labels).filter(id => profile.hobbies.includes(labels[id]!) ||
    profile.discovery.habits.some(h => h === id));

  useEffect(() => {
    let active = true;
    let timer: number;
    async function poll() {
      try {
        const [inbox, results, chat] = await Promise.all([
          client.rpc('nu_inbox').throwOnError(),
          visible ? client.rpc('nu_discover', { p_offset: offset }).throwOnError() : null,
          thread ? client.rpc('nu_messages', { p_id: thread }) : null,
        ]);
        if (!active) return;
        setOffline(false);
        setContacts(inbox.data ?? []);
        setPeers(results?.data ?? []);
        setMessages(chat?.data?.slice().reverse() ?? []);
        if (chat?.error) { setThread(''); setDraft(''); }
      } catch {
        if (!active) return;
        setOffline(true);
        setPeers([]); setContacts([]); setMessages([]);
      } finally {
        if (active) timer = window.setTimeout(poll, 5000);
      }
    }
    void poll();
    return () => { active = false; clearTimeout(timer); };
  }, [client, visible, thread, refresh, offset]);

  useEffect(() => {
    if (!visible) return;
    const heartbeat = () => {
      if (!document.hidden && navigator.onLine) void client.rpc('nu_heartbeat').then(
        ({ error }) => { if (error) setOffline(true); });
    };
    const timer = window.setInterval(heartbeat, 18000);
    window.addEventListener('online', heartbeat);
    document.addEventListener('visibilitychange', heartbeat);
    return () => {
      clearInterval(timer);
      window.removeEventListener('online', heartbeat);
      document.removeEventListener('visibilitychange', heartbeat);
    };
  }, [client, visible]);

  async function run(action: () => Promise<void>) {
    setBusy(true); setNotice('');
    try {
      await action();
      setRefresh(n => n + 1);
    } catch { setNotice(errorText); }
    finally { setBusy(false); }
  }
  async function toggle() {
    if (!visible) {
      if (!profile.discovery.discoverable) return;
      await client.rpc('nu_publish', {
        p_name: profile.nickname, p_goal: profile.todayGoal, p_style: profile.discovery.socialStyle, p_tags: tags,
      }).throwOnError();
    }
    await client.rpc('nu_presence', { p_visible: !visible }).throwOnError();
    setVisible(!visible); setPeers([]); setOffset(0);
  }

  function safety(peer: string) {
    return <>
      <button className="min-h-[44px] text-red-700" disabled={busy} onClick={() => {
        if (window.confirm('บล็อกบัญชีนี้และปิดการสนทนา?')) void run(async () => {
          await client.rpc('nu_block', { p_target: peer }).throwOnError();
          setContacts(items => items.filter(c => c.peer !== peer));
          setPeers(items => items.filter(p => p.id !== peer));
          setThread(''); setMessages([]); setDraft('');
        });
      }}>บล็อก</button>
      <button className="min-h-[44px]" disabled={busy} onClick={() => {
        const reason = window.prompt('เหตุผลที่รายงาน (ไม่เกิน 300 ตัวอักษร)');
        if (reason?.trim()) void run(async () => {
          await client.rpc('nu_report', { p_target: peer, p_reason: reason }).throwOnError();
          setNotice('บันทึกรายงานแล้ว');
        });
      }}>รายงาน</button>
    </>;
  }

  return <div className="grid gap-4 text-sm text-[#50484b]">
    <div className={card}>
      <p>{user.email}</p>
      <strong>{profile.nickname} · {goalName(profile.todayGoal)} · {socialStyles[profile.discovery.socialStyle]}</strong>
      <p>{tags.map(id => labels[id]).join(' · ')}</p>
      <p>การเปิดค้นหาจะบันทึกโปรไฟล์นี้และแสดงชื่อ เป้าหมาย และสิ่งที่ตรงกันกับผู้ใช้ มน. ไม่ส่งตำแหน่งหรืออีเมลให้เพื่อน ปิดหน้าต่างแล้วสถานะจะหมดภายใน 50 วินาที แชตที่ตอบรับแล้วยังใช้ได้</p>
      <button className={button} disabled={busy || (!visible && (!profile.discovery.discoverable || !tags.length))} onClick={() => void run(toggle)}>
        {visible ? 'หยุดแสดงตัว' : 'ยินยอมบันทึกและเปิดค้นหา'}</button>
      {!profile.discovery.discoverable && <p>โปรไฟล์ถูกซ่อนอยู่ เปิด “ให้เพื่อนค้นพบโปรไฟล์เมื่อออนไลน์” ในการตั้งค่าโปรไฟล์ก่อน แล้วกลับมายืนยันที่นี่</p>}
      {!tags.length && <p>เลือกความสนใจหรือนิสัยก่อนเปิดค้นหา</p>}
    </div>
    {offline && <p role="alert">{errorText}</p>}
    {notice && <p role="status">{notice}</p>}
    {visible && <>
      <strong>เพื่อนที่มีสิ่งตรงกัน</strong>
      {!peers.length && <p>ยังไม่พบเพื่อนที่ตรงกันในหน้านี้</p>}
      {peers.map(p => <section className={card} key={p.id}>
        <strong>{p.nickname} · {goalName(p.goal)}</strong>
        <p>{[...(p.shared ?? []).map(t => labels[t]), p.same_style && 'สไตล์เข้าสังคมตรงกัน'].filter(Boolean).join(' · ')}</p>
        <div className={row}>
          <button className={button} disabled={busy || contacts.some(c => c.peer === p.id)} onClick={() => void run(async () => {
            await client.rpc('nu_invite', { p_peer: p.id }).throwOnError();
            setNotice('ส่งคำชวนแล้ว');
          })}>ชวนคุย</button>
          {safety(p.id)}
        </div>
      </section>)}
      <div className={row}>
        {offset>0 && <button className={button} onClick={() => setOffset(offset-20)}>หน้าก่อน</button>}
        {peers.length===20 && <button className={button} onClick={() => setOffset(offset+20)}>หน้าถัดไป</button>}
      </div>
    </>}
    <strong>คำชวนและเพื่อน · คำชวนมีอายุ 10 นาที</strong>
    {contacts.map(c => <section key={c.id} className={card}>
      <strong>{c.nickname}</strong>
      <div className={row}>
        {c.status === 'accepted' ? <>
          <button className={button} onClick={() => { setMessages([]); setDraft(''); setThread(thread === c.id ? '' : c.id); }}>
            {thread === c.id ? 'ปิดแชต' : 'แชตส่วนตัว'}
          </button>
          {renderFriendAction?.(c.peer)}
        </> : (c.incoming ? [['accepted','รับคำชวน'],['declined','ปฏิเสธ']] : [['cancelled','ยกเลิกคำชวน']])
          .map(([status,text]) => <button className={button} key={status} disabled={busy} onClick={() => void run(async () => {
            await client.rpc('nu_reply', { p_id: c.id, p_status: status }).throwOnError();
          })}>{text}</button>)}
        {safety(c.peer)}
      </div>
      {thread===c.id && c.status==='accepted' && <>
        <div className="max-h-52 overflow-auto break-words" aria-live="polite">
          {messages.map(m => <p key={m.id}><strong>{m.mine ? 'ฉัน' : c.nickname}</strong> {m.body}</p>)}
        </div>
        <form className={row} onSubmit={e => { e.preventDefault(); void run(async () => {
          await client.rpc('nu_send', { p_id: c.id, p_body: draft }).throwOnError();
          setDraft('');
        }); }}>
          <input className={field+' flex-1'} aria-label="ข้อความส่วนตัว" placeholder="ข้อความส่วนตัว" maxLength={500}
            value={draft} onChange={e => setDraft(e.target.value)} disabled={busy} />
          <button className={button} disabled={busy || !draft.trim()}>ส่ง</button>
        </form>
      </>}
    </section>)}
    {renderExtras?.(user.id)}
    <div className={row}>
      <button className={button} disabled={busy} onClick={() => void run(async () => {
        if (visible) await toggle();
        const { error } = await client.auth.signOut({scope:'local'});
        if (error) throw error;
      })}>ออกจากระบบ</button>
      <button className="min-h-[44px] text-red-700" disabled={busy} onClick={() => {
        if (window.confirm('ลบโปรไฟล์ รายชื่อเพื่อน และแชตทั้งสองฝั่ง? บัญชีเข้าสู่ระบบและรายงานจะยังอยู่')) void run(async () => {
          await client.rpc('nu_remove').throwOnError();
          setVisible(false); setThread(''); setMessages([]); setContacts([]); setPeers([]); setDraft('');
          setNotice('ลบโปรไฟล์แล้ว');
        });
      }}>ลบโปรไฟล์ออนไลน์</button>
    </div>
  </div>;
}
