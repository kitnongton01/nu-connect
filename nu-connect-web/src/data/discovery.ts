export const habits = {
  early: 'ตื่นเช้า', late: 'นอนดึก', cafe: 'ทำงานที่คาเฟ่', exercise: 'ออกกำลังกายเป็นประจำ',
} as const;

export const socialStyles = {
  any: 'ไม่ระบุ', pair: 'คุยทีละคน', small: 'กลุ่มเล็ก', group: 'กลุ่มใหญ่',
} as const;

export interface DiscoveryPreferences {
  habits: (keyof typeof habits)[];
  socialStyle: keyof typeof socialStyles;
  discoverable: boolean;
}

export function readPreferences(raw: unknown): DiscoveryPreferences {
  const data = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {};
  const selected = Array.isArray(data.habits) ? data.habits : [];
  const style = data.socialStyle;
  return {
    habits: (Object.keys(habits) as DiscoveryPreferences['habits']).filter(id => selected.includes(id)),
    socialStyle: typeof style === 'string' && Object.hasOwn(socialStyles, style)
      ? style as keyof typeof socialStyles : 'any',
    discoverable: data.discoverable === true,
  };
}
