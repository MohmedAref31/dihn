import { SoundscapeType } from '@adhd-sec-brain/shared';

export const SOUNDSCAPE_LABELS: Record<SoundscapeType, string> = {
  [SoundscapeType.OFF]: 'صامت',
  [SoundscapeType.BROWN]: 'ضوضاء بنية',
  [SoundscapeType.PINK]: 'ضوضاء وردية',
  [SoundscapeType.RAIN]: 'مطر هادئ',
};

export const SOUNDSCAPE_CYCLE: SoundscapeType[] = [
  SoundscapeType.BROWN,
  SoundscapeType.PINK,
  SoundscapeType.RAIN,
];

export function clampVolume(next: number): number {
  if (!Number.isFinite(next)) return 0.28;
  return Math.max(0.05, Math.min(0.75, next));
}

export class SoundscapeEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sourceNode: AudioBufferSourceNode | null = null;
  private activeType: SoundscapeType = SoundscapeType.OFF;
  private volume = 0.28;

  get isPlaying(): boolean {
    return this.activeType !== SoundscapeType.OFF && this.sourceNode !== null;
  }

  get currentType(): SoundscapeType {
    return this.activeType;
  }

  get currentVolume(): number {
    return this.volume;
  }

  setVolume(next: number): void {
    this.volume = clampVolume(next);
    if (this.ctx && this.masterGain && this.isPlaying) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.volume, now, 0.08);
    }
  }

  async start(type: SoundscapeType): Promise<boolean> {
    if (typeof globalThis === 'undefined') return false;
    if (type === SoundscapeType.OFF) {
      this.stop();
      return false;
    }
    if (this.activeType === type && this.sourceNode) {
      if (this.ctx && this.ctx.state === 'suspended') {
        await this.ctx.resume().catch(() => undefined);
      }
      return true;
    }

    this.stopImmediate();

    try {
      const AudioCtx =
        globalThis.AudioContext ||
        (globalThis as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return false;

      if (!this.ctx || this.ctx.state === 'closed') {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }

      const ctx = this.ctx;
      const buffer = this.buildNoiseBuffer(ctx, type);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;

      const filter = ctx.createBiquadFilter();
      if (type === SoundscapeType.BROWN) {
        filter.type = 'lowpass';
        filter.frequency.value = 340;
      } else if (type === SoundscapeType.RAIN) {
        filter.type = 'bandpass';
        filter.frequency.value = 950;
        filter.Q.value = 0.45;
      } else {
        filter.type = 'lowpass';
        filter.frequency.value = 1800;
      }

      const gain = ctx.createGain();
      const now = ctx.currentTime;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(this.volume, now + 0.55);

      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start();

      this.sourceNode = source;
      this.masterGain = gain;
      this.activeType = type;
      return true;
    } catch {
      this.activeType = SoundscapeType.OFF;
      return false;
    }
  }

  stop(): void {
    if (!this.ctx || !this.masterGain || !this.sourceNode) {
      this.stopImmediate();
      return;
    }
    try {
      const ctx = this.ctx;
      const gain = this.masterGain;
      const src = this.sourceNode;
      const now = ctx.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(Math.max(0.001, gain.gain.value), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
      this.sourceNode = null;
      this.masterGain = null;
      this.activeType = SoundscapeType.OFF;
      setTimeout(() => {
        try {
          src.stop();
          src.disconnect();
        } catch {
          // ignore
        }
      }, 380);
    } catch {
      this.stopImmediate();
    }
  }

  dispose(): void {
    this.stopImmediate();
    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close().catch(() => undefined);
    }
    this.ctx = null;
  }

  private stopImmediate(): void {
    if (this.sourceNode) {
      try {
        this.sourceNode.stop();
        this.sourceNode.disconnect();
      } catch {
        // ignore
      }
    }
    this.sourceNode = null;
    this.masterGain = null;
    this.activeType = SoundscapeType.OFF;
  }

  private buildNoiseBuffer(ctx: AudioContext, type: SoundscapeType): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 4;
    const buffer = ctx.createBuffer(2, length, sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      if (type === SoundscapeType.BROWN) {
        let lastOut = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          lastOut = (lastOut + 0.02 * white) / 1.02;
          data[i] = Math.max(-1, Math.min(1, lastOut * 3.2));
        }
      } else {
        let b0 = 0;
        let b1 = 0;
        let b2 = 0;
        let b3 = 0;
        let b4 = 0;
        let b5 = 0;
        let b6 = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.969 * b2 + white * 0.153852;
          b3 = 0.8665 * b3 + white * 0.3104856;
          b4 = 0.55 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.016898;
          const pink = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
          b6 = white * 0.115926;
          const rainFlutter =
            type === SoundscapeType.RAIN
              ? 0.72 + 0.28 * Math.sin((i / sampleRate) * Math.PI * 1.5)
              : 1;
          data[i] = Math.max(-1, Math.min(1, pink * 0.11 * rainFlutter));
        }
      }
    }

    return buffer;
  }
}

export function playGentleFocusChime(): void {
  if (typeof globalThis === 'undefined') return;
  const AudioCtx =
    globalThis.AudioContext ||
    (globalThis as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
    }
    const now = ctx.currentTime;

    const playTone = (freq: number, startOffset: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.08, now + startOffset + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    playTone(523.25, 0, 0.45);
    playTone(659.25, 0.18, 0.65);

    setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 1200);
  } catch {
    // ignore audio restrictions
  }
}
