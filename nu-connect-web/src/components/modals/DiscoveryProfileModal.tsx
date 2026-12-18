import { useState } from 'react';
import { ModalShell } from './ModalShell';
import { habits, socialStyles } from '../../data/discovery';
import type { DiscoveryPreferences } from '../../data/discovery';

export function DiscoveryProfileModal({ value, onSave, onClose }: {
  value: DiscoveryPreferences;
  onSave: (value: DiscoveryPreferences) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(value);
  return <ModalShell title="ตั้งค่าค้นหาเพื่อน" onClose={onClose}>
    <div className="space-y-3 text-sm text-[#50484b]">
      <label className="flex min-h-[48px] items-center gap-3 rounded-full bg-white px-4"><input type="checkbox" className="size-5" checked={draft.habits.includes('early')}
        onChange={e => setDraft({ ...draft, habits: e.currentTarget.checked ? [...draft.habits, 'early'] : draft.habits.filter(item => item !== 'early') })} /> ตื่นเช้า</label>
      <label className="flex min-h-[48px] items-center gap-3 rounded-full bg-[#e4f2e7] px-4"><input type="checkbox" className="size-5" checked={draft.discoverable}
        onChange={e => setDraft({ ...draft, discoverable: e.currentTarget.checked })} /> ให้เพื่อนค้นพบ</label>
      <fieldset className="space-y-2"><legend className="font-bold">กิจวัตรที่อยากแชร์</legend>
        {(Object.entries(habits) as Array<[keyof typeof habits, string]>).filter(([id]) => id !== 'early').map(([id, label]) => <label key={id} className="flex min-h-[48px] items-center gap-3 rounded-full bg-white px-4">
          <input type="checkbox" className="size-5" checked={draft.habits.includes(id)} onChange={e => setDraft({ ...draft, habits: e.currentTarget.checked ? [...draft.habits, id] : draft.habits.filter(item => item !== id) })} /> {label}
        </label>)}
      </fieldset>
      <label className="block font-bold">รูปแบบที่ชอบ
        <select className="mt-1 min-h-[48px] w-full rounded-full border border-[#eadcc9] bg-white px-3 text-[16px] font-normal sm:text-sm" value={draft.socialStyle}
          onChange={e => setDraft({ ...draft, socialStyle: e.currentTarget.value as keyof typeof socialStyles })}>
          {Object.entries(socialStyles).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      <button type="button" className="min-h-[48px] w-full rounded-full bg-[#d26488] px-4 font-bold text-white" onClick={() => { onSave(draft); onClose(); }}>บันทึกการตั้งค่า</button>
    </div>
  </ModalShell>;
}
