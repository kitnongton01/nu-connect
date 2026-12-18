// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { ActivityHub } from '../src/activities/ActivityHub';
import { DEFAULT_PLAYER_PROFILE } from '../src/data/mockCampusData';

it('needs manual confirmation, withdraws immediately and supports a demo event', async () => {
  const node = document.createElement('div');
  document.body.append(node);
  const root = createRoot(node);
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const click = async (label: string) => {
    const button = Array.from(node.querySelectorAll('button')).find(b => b.textContent === label);
    expect(button).toBeDefined();
    await act(async () => button?.click());
  };
  try {
    await act(async () => root.render(<ActivityHub profile={DEFAULT_PLAYER_PROFILE} blockedIds={[]} onClose={() => {}} />));
    expect(node.textContent).not.toContain('เฟิร์น');
    await click('เช็กอิน 30 นาที');
    expect(node.textContent).toContain('เฟิร์น');
    await click('หยุดแชร์');
    expect(node.textContent).not.toContain('เฟิร์น');
    await click('รับคำเชิญ');
    await click('ออกจากกิจกรรม');
    await click('สร้างกิจกรรม');
    await click('ยกเลิกกิจกรรม');
    expect(node.textContent).not.toContain('ยกเลิกกิจกรรม');
  } finally {
    act(() => root.unmount());
    node.remove();
    vi.unstubAllGlobals();
  }
});
