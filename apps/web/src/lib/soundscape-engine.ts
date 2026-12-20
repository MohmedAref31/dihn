import { SoundscapeType } from '@adhd-sec-brain/shared';

export const SOUNDSCAPE_LABELS: Record<SoundscapeType, string> = {
  [SoundscapeType.OFF]: 'صامت',
  [SoundscapeType.BROWN]: 'ضوضاء بنية (Brown)',
  [SoundscapeType.PINK]: 'ضوضاء وردية (Pink)',
  [SoundscapeType.RAIN]: 'مطر هادئ',
};

export class SoundscapeEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sourceNode: AudioBufferSourceNode | null = null;
  private mediaDest: MediaStreamAudioDestinationNode | null = null;
  private audioEl: HTMLAudioElement | null = null;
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
    this.volume = Math.max(0.03, Math.min(0.85, next));
    if (this.ctx && this.masterGain && this.isPlaying) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.volume, now, 0.08);
    }
  }

  start(type: SoundscapeType): void {
    if (typeof window === 'undefined') return;
    if (type === SoundscapeType.OFF) {
      this.stop();
      return;
    }
    if (this.activeType === type && this.sourceNode) {
      return;
    }

    this.stopImmediate();

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;

      if (!this.ctx || this.ctx.state === 'closed') {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => undefined);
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
      gain.gain.exponentialRampToValueAtTime(Math.max(0.03, this.volume), now + 0.55);

      source.connect(filter);
      filter.connect(gain);

      // Bridge through MediaStream -> <audio> when supported so OS Media Session
      // shows a live-ticking progress bar while soundscape is actively playing.
      let routedToMediaEl = false;
      if (
        typeof ctx.createMediaStreamDestination === 'function' &&
        typeof Audio !== 'undefined'
      ) {
        try {
          if (!this.mediaDest) {
            this.mediaDest = ctx.createMediaStreamDestination();
          }
          if (!this.audioEl) {
            this.audioEl = new Audio();
            this.audioEl.setAttribute('playsinline', 'true');
            this.audioEl.setAttribute('aria-hidden', 'true');
          }
          gain.connect(this.mediaDest);
          this.audioEl.srcObject = this.mediaDest.stream;
          const playPromise = this.audioEl.play();
          routedToMediaEl = true;
          if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(() => {
              // Autoplay blocked on <audio>: fall back directly to AudioContext destination
              try {
                gain.disconnect(this.mediaDest!);
                gain.connect(ctx.destination);
              } catch {
                // ignore
              }
            });
          }
        } catch {
          routedToMediaEl = false;
        }
      }

      if (!routedToMediaEl) {
        gain.connect(ctx.destination);
      }

      source.start();

      this.sourceNode = source;
      this.masterGain = gain;
      this.activeType = type;
    } catch {
      this.activeType = SoundscapeType.OFF;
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
        if (this.activeType === SoundscapeType.OFF && this.audioEl) {
          try {
            this.audioEl.pause();
            this.audioEl.srcObject = null;
          } catch {
            // ignore
          }
        }
      }, 380);
    } catch {
      this.stopImmediate();
    }
  }

  dispose(): void {
    this.stopImmediate();
    if (this.audioEl) {
      try {
        this.audioEl.pause();
        this.audioEl.srcObject = null;
      } catch {
        // ignore
      }
      this.audioEl = null;
    }
    this.mediaDest = null;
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
    if (this.audioEl) {
      try {
        this.audioEl.pause();
        this.audioEl.srcObject = null;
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
    const length = sampleRate * 4; // 4-second seamless buffer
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
        // Paul Kellet pink noise (used for PINK and filtered RAIN)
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
