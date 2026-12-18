import { useCallback, useEffect, useState } from 'react';
import type { AvatarConfig, PlayerProfile } from '../types';
import { DEFAULT_PLAYER_AVATAR, DEFAULT_PLAYER_PROFILE } from '../data/mockCampusData';
import { soundEffects } from '../services/soundEffects';
import {
  loadAvatarBundle,
  type LoadedAvatarBundle,
} from '../services/avatarLoader';

import { readPreferences } from '../data/discovery';

const STORAGE_ONBOARDING_KEY = 'nu_connect_onboarding_v1';

interface StoredOnboardingData {
  completed: boolean;
  profile: PlayerProfile;
  presetId?: string;
}

function readStoredOnboarding(): StoredOnboardingData | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_ONBOARDING_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredOnboardingData;
    if (parsed && parsed.completed && parsed.profile?.nickname) {
      const profile = parsed.profile;
      if (!Array.isArray(profile.hobbies) || !profile.hobbies.every(tag => typeof tag === 'string')
        || typeof profile.nickname !== 'string' || typeof profile.faculty !== 'string') return null;
      return { ...parsed, profile: { ...profile, discovery: readPreferences(profile.discovery) } };
    }
    return null;
  } catch {
    return null;
  }
}

function writeStoredOnboarding(data: StoredOnboardingData | null): void {
  try {
    if (!data) {
      window.localStorage.removeItem(STORAGE_ONBOARDING_KEY);
    } else {
      window.localStorage.setItem(STORAGE_ONBOARDING_KEY, JSON.stringify(data));
    }
  } catch {
    // Ignore storage quota/privacy restrictions
  }
}

function withPreset(
  config: AvatarConfig,
  preset: LoadedAvatarBundle['catalog']['presets'][number]
): AvatarConfig {
  return { ...config, presetId: preset.id, enabledLayerIds: [...preset.layers] };
}

export function usePlayer(showPlayerSpeech: (text: string) => void) {
  const [initialStored] = useState(readStoredOnboarding);

  const [onboardingOpen, setOnboardingOpen] = useState<boolean>(() => !initialStored);
  const [playerProfile, setPlayerProfile] = useState<PlayerProfile>(
    () => initialStored?.profile ?? DEFAULT_PLAYER_PROFILE
  );

  const [avatarBundle, setAvatarBundle] = useState<LoadedAvatarBundle | null>(null);
  const [playerConfig, setPlayerConfig] = useState<AvatarConfig>(DEFAULT_PLAYER_AVATAR);

  useEffect(() => {
    let active = true;
    loadAvatarBundle()
      .then((bundle) => {
        if (!active) return;
        setAvatarBundle(bundle);
        if (initialStored?.presetId) {
          const preset = bundle.catalog.presets.find(p => p.id === initialStored.presetId);
          if (preset) setPlayerConfig(prev => withPreset(prev, preset));
        }
      })
      .catch(() => {
        // Error state handled inside AvatarCanvas as well
      });

    return () => { active = false; };
  }, [initialStored]);

  const handleSelectAvatarPreset = useCallback(
    (presetId: string): boolean => {
      if (!avatarBundle) return false;
      const preset = avatarBundle.catalog.presets.find((p) => p.id === presetId);
      if (!preset) return false;
      setPlayerConfig(prev => withPreset(prev, preset));
      soundEffects.playClick();
      return true;
    },
    [avatarBundle]
  );

  const handleCompleteOnboarding = useCallback(
    (partialOrFull?: Partial<PlayerProfile>): PlayerProfile => {
      const nextProfile: PlayerProfile = {
        ...playerProfile,
        ...partialOrFull,
        discovery: readPreferences(partialOrFull?.discovery ?? playerProfile.discovery),
      };
      setPlayerProfile(nextProfile);
      setOnboardingOpen(false);
      writeStoredOnboarding({
        completed: true,
        profile: nextProfile,
        presetId: playerConfig.presetId,
      });
      if (onboardingOpen) showPlayerSpeech(`สวัสดี! เรา${nextProfile.nickname} เข้าลาน มน. แล้ว 👋`);
      soundEffects.playSuccess();
      return nextProfile;
    },
    [onboardingOpen, playerConfig.presetId, playerProfile, showPlayerSpeech]
  );

  const resetOnboarding = useCallback(() => {
    writeStoredOnboarding(null);
    setOnboardingOpen(true);
  }, []);

  const updatePlayerProfile = useCallback((patch: Partial<PlayerProfile>) => {
    setPlayerProfile(prev => {
      const next = { ...prev, ...patch, discovery: readPreferences(patch.discovery ?? prev.discovery) };
      writeStoredOnboarding({ completed: true, profile: next, presetId: playerConfig.presetId });
      return next;
    });
  }, [playerConfig.presetId]);

  return {
    playerConfig, setPlayerConfig, avatarBundle, playerProfile, onboardingOpen,
    handleSelectAvatarPreset, handleCompleteOnboarding, resetOnboarding, updatePlayerProfile,
  };
}
