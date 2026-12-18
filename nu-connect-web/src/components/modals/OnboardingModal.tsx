import React, { useState } from 'react';
import type { AvatarCatalog, AvatarConfig, PlayerProfile } from '../../types';
import { STUDENT_FACULTIES } from '../../data/mockCampusData';
import { AvatarCanvas } from '../AvatarCanvas';
import { ModalShell } from './ModalShell';

interface OnboardingModalProps {
  initialProfile: PlayerProfile;
  catalog: AvatarCatalog | null;
  avatarConfig: AvatarConfig;
  onSelectPreset: (presetId: string) => void;
  onComplete: (profile: PlayerProfile) => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  initialProfile, catalog, avatarConfig, onSelectPreset, onComplete,
}) => {
  const [nickname, setNickname] = useState(initialProfile.nickname);
  const [faculty, setFaculty] = useState(initialProfile.faculty);
  const cleanName = nickname.trim() || 'ต้นข้าว';
  const handleFinish = () => {
    const slug = cleanName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) || 'nisit';
    onComplete({ ...initialProfile, nickname: cleanName, faculty, verifiedDemoEmail: `${slug}68@nu.ac.th` });
  };

  return <ModalShell title="ยินดีต้อนรับ" maxWidthClass="max-w-md" hideCloseButton onClose={handleFinish}>
    <div className="space-y-4 text-center">
      <div className="mx-auto flex max-w-xs flex-col items-center rounded-[26px] bg-[#e4f2e7] p-3">
        <AvatarCanvas config={avatarConfig} size={116} animationClip="idle" animate interactiveLook />
        <span className="rounded-full bg-white px-4 py-1 text-sm font-black">{cleanName}</span>
      </div>
      {catalog?.presets?.length ? <div className="flex flex-wrap justify-center gap-2">
        {catalog.presets.map(preset => <button key={preset.id} type="button" onClick={() => onSelectPreset(preset.id)}
          aria-pressed={avatarConfig.presetId === preset.id}
          className={`min-h-[44px] rounded-full px-4 text-sm font-bold ${avatarConfig.presetId === preset.id ? 'bg-[#d26488] text-white' : 'bg-white text-[#655a5a]'}`}>
          {preset.label.split(' (')[0]}
        </button>)}
      </div> : null}
      <label className="block text-left text-sm font-bold">ชื่อเล่น
        <input id="ob-nickname" value={nickname} maxLength={20} onChange={e => setNickname(e.target.value)}
          placeholder="ต้นข้าว" className="mt-1 min-h-[48px] w-full rounded-full border border-[#eadcc9] bg-white px-4 text-[16px] sm:text-sm" />
      </label>
      <label className="block text-left text-sm font-bold">คณะ
        <select id="ob-faculty" value={faculty} onChange={e => setFaculty(e.target.value)}
          className="mt-1 min-h-[48px] w-full rounded-full bg-white px-4 text-[16px] sm:text-sm">
          {STUDENT_FACULTIES.map(item => <option key={item} value={item}>{item}</option>)}
        </select>
      </label>
      <button type="button" onClick={handleFinish} className="min-h-[48px] w-full rounded-full bg-[#d26488] px-5 font-black text-white">เริ่มเลย!</button>
    </div>
  </ModalShell>;
};
