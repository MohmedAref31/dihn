import { SoundscapeType } from '@adhd-sec-brain/shared';
import { playGentleFocusChime, SoundscapeEngine } from '../shared/soundscape';

const engine = new SoundscapeEngine();

function currentState() {
  return {
    ok: true,
    playing: engine.isPlaying,
    soundscape: engine.currentType,
    volume: engine.currentVolume,
  };
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || msg.target !== 'offscreen') {
    return false;
  }

  switch (msg.type) {
    case 'DIHN_OFFSCREEN_AUDIO_START': {
      void (async () => {
        if (typeof msg.volume === 'number') {
          engine.setVolume(msg.volume);
        }
        await engine.start(msg.soundscape as SoundscapeType);
        sendResponse(currentState());
      })();
      return true;
    }

    case 'DIHN_OFFSCREEN_AUDIO_STOP': {
      engine.stop();
      sendResponse({
        ok: true,
        playing: false,
        soundscape: SoundscapeType.OFF,
        volume: engine.currentVolume,
      });
      return false;
    }

    case 'DIHN_OFFSCREEN_AUDIO_VOLUME': {
      if (typeof msg.volume === 'number') {
        engine.setVolume(msg.volume);
      }
      sendResponse(currentState());
      return false;
    }

    case 'DIHN_OFFSCREEN_AUDIO_CHIME': {
      playGentleFocusChime();
      sendResponse({ ok: true });
      return false;
    }

    case 'DIHN_OFFSCREEN_AUDIO_STATE': {
      sendResponse(currentState());
      return false;
    }

    default:
      return false;
  }
});
