import type { AudioState } from '../types';

const STORAGE_MUTED_KEY = 'nu_connect_audio_muted_v1';

function readStoredMuted(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_MUTED_KEY) === 'true';
  } catch {
    return false;
  }
}

function writeStoredMuted(muted: boolean): void {
  try {
    window.localStorage.setItem(STORAGE_MUTED_KEY, muted ? 'true' : 'false');
  } catch {
    // Ignore storage errors
  }
}

class SoundEffectsService {
  private ctx: AudioContext | null = null;
  private muted: boolean = typeof window !== 'undefined' ? readStoredMuted() : false;
  private unlocked = false;
  private playCount = 0;
  private lastSound: string | null = null;
  private lastStepAt = 0;
  private listenersAttached = false;
  private subscribers = new Set<() => void>();

  public subscribe(fn: () => void): () => void {
    this.subscribers.add(fn);
    return () => {
      this.subscribers.delete(fn);
    };
  }

  private notify(): void {
    for (const fn of this.subscribers) fn();
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx
          .resume()
          .then(() => {
            if (this.ctx?.state === 'running') {
              this.unlocked = true;
              this.notify();
            }
          })
          .catch(() => {});
      } else if (this.ctx.state === 'running') {
        this.unlocked = true;
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  public initUnlockListeners(): () => void {
    if (typeof window === 'undefined' || this.listenersAttached) return () => {};
    this.listenersAttached = true;

    const unlock = () => {
      const ctx = this.ensureContext();
      if (ctx && ctx.state === 'running') {
        this.unlocked = true;
        this.notify();
      }
    };

    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('touchstart', unlock);
      window.removeEventListener('keydown', unlock);
      this.listenersAttached = false;
    };
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(nextMuted: boolean): void {
    this.muted = Boolean(nextMuted);
    writeStoredMuted(this.muted);
    this.notify();
  }

  public getState(): AudioState {
    return {
      muted: this.muted,
      unlocked: this.unlocked || this.ctx?.state === 'running',
      playCount: this.playCount,
      lastSound: this.lastSound,
    };
  }

  private scheduleTone(
    soundName: string,
    notes: Array<{
      freq: number;
      endFreq?: number;
      delay: number;
      dur: number;
      type?: OscillatorType;
      gain?: number;
    }>
  ): void {
    if (this.muted) return;

    this.playCount += 1;
    this.lastSound = soundName;

    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      for (const n of notes) {
        const osc = ctx.createOscillator();
        const gainNode = ctx.createGain();
        const t0 = now + n.delay;
        const t1 = t0 + n.dur;
        const peak = n.gain ?? 0.06;

        osc.type = n.type ?? 'sine';
        osc.frequency.setValueAtTime(n.freq, t0);
        if (n.endFreq !== undefined) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(40, n.endFreq), t1);
        }

        gainNode.gain.setValueAtTime(0.0001, t0);
        gainNode.gain.linearRampToValueAtTime(peak, t0 + Math.min(0.015, n.dur * 0.25));
        gainNode.gain.exponentialRampToValueAtTime(0.0001, t1);

        osc.connect(gainNode);
        gainNode.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t1 + 0.01);
      }
    } catch {
      // Never throw from Web Audio synthesis
    }
  }

  public playClick(): void {
    this.scheduleTone('click', [
      { freq: 620, endFreq: 760, delay: 0, dur: 0.055, type: 'triangle', gain: 0.045 },
    ]);
  }

  public playStep(): void {
    if (this.muted) return;
    const now = performance.now();
    if (now - this.lastStepAt < 280) return;
    this.lastStepAt = now;

    this.scheduleTone('step', [
      { freq: 185, endFreq: 110, delay: 0, dur: 0.055, type: 'triangle', gain: 0.035 },
    ]);
  }

  public playWave(): void {
    this.scheduleTone('wave', [
      { freq: 523.25, delay: 0, dur: 0.09, type: 'sine', gain: 0.06 },
      { freq: 659.25, delay: 0.07, dur: 0.09, type: 'sine', gain: 0.06 },
      { freq: 783.99, delay: 0.14, dur: 0.14, type: 'sine', gain: 0.055 },
    ]);
  }

  public playJump(): void {
    this.scheduleTone('jump', [
      { freq: 310, endFreq: 680, delay: 0, dur: 0.15, type: 'sine', gain: 0.065 },
      { freq: 540, endFreq: 420, delay: 0.16, dur: 0.08, type: 'triangle', gain: 0.035 },
    ]);
  }

  public playReaction(): void {
    this.scheduleTone('reaction', [
      { freq: 680, endFreq: 1080, delay: 0, dur: 0.09, type: 'sine', gain: 0.055 },
      { freq: 1180, delay: 0.07, dur: 0.08, type: 'triangle', gain: 0.04 },
    ]);
  }

  public playCard(): void {
    this.scheduleTone('card', [
      { freq: 420, endFreq: 260, delay: 0, dur: 0.06, type: 'triangle', gain: 0.05 },
    ]);
  }

  public playDraw(): void {
    this.scheduleTone('uno_draw', [
      { freq: 310, endFreq: 490, delay: 0, dur: 0.07, type: 'triangle', gain: 0.045 },
    ]);
  }

  public playCardSpecial(): void {
    this.scheduleTone('uno_special', [
      { freq: 440, delay: 0, dur: 0.07, type: 'triangle', gain: 0.06 },
      { freq: 660, delay: 0.05, dur: 0.09, type: 'sine', gain: 0.06 },
    ]);
  }

  public playUnoShout(): void {
    this.scheduleTone('uno_shout', [
      { freq: 587.33, delay: 0, dur: 0.09, type: 'triangle', gain: 0.07 },
      { freq: 880, delay: 0.07, dur: 0.16, type: 'sine', gain: 0.075 },
    ]);
  }

  public playChat(): void {
    this.scheduleTone('chat', [
      { freq: 784, delay: 0, dur: 0.07, type: 'sine', gain: 0.045 },
      { freq: 987.77, delay: 0.06, dur: 0.1, type: 'sine', gain: 0.045 },
    ]);
  }

  public playSuccess(): void {
    this.scheduleTone('success', [
      { freq: 523.25, delay: 0, dur: 0.11, type: 'triangle', gain: 0.06 },
      { freq: 659.25, delay: 0.08, dur: 0.11, type: 'triangle', gain: 0.06 },
      { freq: 783.99, delay: 0.16, dur: 0.18, type: 'sine', gain: 0.065 },
      { freq: 1046.5, delay: 0.24, dur: 0.24, type: 'sine', gain: 0.055 },
    ]);
  }
}

export const soundEffects = new SoundEffectsService();
