import { SoundscapeType } from '@adhd-sec-brain/shared';
import {
  clampVolume,
  playGentleFocusChime,
  SoundscapeEngine,
} from './soundscape';

export interface AudioPlaybackState {
  playing: boolean;
  soundscape: SoundscapeType;
  volume: number;
}

const DEFAULT_AUDIO_STATE: AudioPlaybackState = {
  playing: false,
  soundscape: SoundscapeType.OFF,
  volume: 0.28,
};

let fallbackEngine: SoundscapeEngine | null = null;

function getFallbackEngine(): SoundscapeEngine {
  if (!fallbackEngine) {
    fallbackEngine = new SoundscapeEngine();
  }
  return fallbackEngine;
}

function sendRuntimeMessage<T>(payload: Record<string, unknown>): Promise<T | null> {
  if (typeof chrome === 'undefined' || !chrome.runtime?.sendMessage) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      chrome.runtime.sendMessage(payload, (response: T | undefined) => {
        if (chrome.runtime.lastError) {
          resolve(null);
          return;
        }
        resolve(response ?? null);
      });
    } catch {
      resolve(null);
    }
  });
}

export async function startFocusAudio(
  soundscape: SoundscapeType,
  volume: number,
  autoStarted: boolean,
): Promise<AudioPlaybackState> {
  const safeVolume = clampVolume(volume);
  const res = await sendRuntimeMessage<AudioPlaybackState>({
    type: 'DIHN_AUDIO_START',
    soundscape,
    volume: safeVolume,
    autoStarted,
  });
  if (res) return res;

  const engine = getFallbackEngine();
  engine.setVolume(safeVolume);
  const playing = await engine.start(soundscape);
  return {
    playing,
    soundscape: playing ? engine.currentType : SoundscapeType.OFF,
    volume: engine.currentVolume,
  };
}

export async function stopFocusAudio(): Promise<AudioPlaybackState> {
  const res = await sendRuntimeMessage<AudioPlaybackState>({
    type: 'DIHN_AUDIO_STOP',
  });
  if (res) return res;

  const engine = getFallbackEngine();
  engine.stop();
  return {
    playing: false,
    soundscape: SoundscapeType.OFF,
    volume: engine.currentVolume,
  };
}

export async function setFocusAudioVolume(
  volume: number,
): Promise<AudioPlaybackState> {
  const safeVolume = clampVolume(volume);
  const res = await sendRuntimeMessage<AudioPlaybackState>({
    type: 'DIHN_AUDIO_VOLUME',
    volume: safeVolume,
  });
  if (res) return res;

  const engine = getFallbackEngine();
  engine.setVolume(safeVolume);
  return {
    playing: engine.isPlaying,
    soundscape: engine.currentType,
    volume: engine.currentVolume,
  };
}

export async function playFocusEndChime(): Promise<void> {
  const res = await sendRuntimeMessage<{ ok?: boolean }>({
    type: 'DIHN_AUDIO_CHIME',
  });
  if (res) return;
  playGentleFocusChime();
}

export async function getFocusAudioState(): Promise<AudioPlaybackState> {
  const res = await sendRuntimeMessage<AudioPlaybackState>({
    type: 'DIHN_AUDIO_GET_STATE',
  });
  if (res) return res;

  if (!fallbackEngine) return { ...DEFAULT_AUDIO_STATE };
  return {
    playing: fallbackEngine.isPlaying,
    soundscape: fallbackEngine.currentType,
    volume: fallbackEngine.currentVolume,
  };
}
