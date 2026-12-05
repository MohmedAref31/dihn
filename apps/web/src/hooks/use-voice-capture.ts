'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { dihnApi } from '../lib/api-client';

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      if (commaIdx === -1) {
        reject(new Error('Failed to encode audio'));
        return;
      }
      resolve(result.slice(commaIdx + 1));
    };
    reader.onerror = () => reject(new Error('Failed to read audio'));
    reader.readAsDataURL(blob);
  });
}

export function formatRecordSeconds(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export function useVoiceCapture({
  onTranscript,
}: {
  onTranscript: (transcript: string) => void;
}) {
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const onTranscriptRef = useRef(onTranscript);
  onTranscriptRef.current = onTranscript;

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const discardOnStopRef = useRef(false);

  const stopTracks = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  const stopIfRecording = useCallback(
    (discard = false) => {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        discardOnStopRef.current = discard;
        recorderRef.current.stop();
      } else if (discard) {
        stopTracks();
      }
      setRecording(false);
    },
    [stopTracks],
  );

  const clearVoiceError = useCallback(() => {
    setVoiceError(null);
  }, []);

  useEffect(() => {
    return () => {
      discardOnStopRef.current = true;
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
      stopTracks();
    };
  }, [stopTracks]);

  useEffect(() => {
    if (!recording) {
      setRecordSeconds(0);
      return;
    }
    const id = setInterval(() => {
      setRecordSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [recording]);

  const toggleVoice = useCallback(async () => {
    setVoiceError(null);

    if (recording && recorderRef.current) {
      discardOnStopRef.current = false;
      recorderRef.current.stop();
      setRecording(false);
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setVoiceError('المتصفح لا يدعم تسجيل الصوت.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const preferredTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg',
      ];
      const supportedType = preferredTypes.find((t) =>
        MediaRecorder.isTypeSupported(t),
      );

      const recorder = supportedType
        ? new MediaRecorder(stream, { mimeType: supportedType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      discardOnStopRef.current = false;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        stopTracks();
        const shouldDiscard = discardOnStopRef.current;
        discardOnStopRef.current = false;

        const rawMime = recorder.mimeType || supportedType || 'audio/webm';
        const cleanMime = rawMime.split(';')[0]?.trim() || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: cleanMime });
        chunksRef.current = [];

        if (shouldDiscard) {
          return;
        }

        if (blob.size < 400) {
          setVoiceError('التسجيل قصير جداً — اضغط وتحدّث ثم اضغط إيقاف.');
          return;
        }

        setTranscribing(true);
        try {
          const base64 = await blobToBase64(blob);
          const { transcript } = await dihnApi.transcribeVoice(base64, cleanMime);
          if (transcript) {
            onTranscriptRef.current(transcript);
          }
        } catch (err) {
          setVoiceError(
            err instanceof Error
              ? err.message
              : 'تعذر تحويل الصوت لنص — يمكنك الكتابة مباشرة.',
          );
        } finally {
          setTranscribing(false);
        }
      };

      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch (err) {
      stopTracks();
      setRecording(false);
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setVoiceError(
          'صلاحية الميكروفون مرفوضة — افتح إذن الميكروفون من شريط المتصفح وجرّب مجدداً.',
        );
      } else if (name === 'NotFoundError') {
        setVoiceError('لم يُعثر على ميكروفون متصل بالجهاز.');
      } else {
        setVoiceError('تعذر تشغيل الميكروفون الآن.');
      }
    }
  }, [recording, stopTracks]);

  return {
    recording,
    transcribing,
    recordSeconds,
    voiceError,
    toggleVoice,
    stopIfRecording,
    clearVoiceError,
  };
}
