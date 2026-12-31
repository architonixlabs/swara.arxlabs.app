/**
 * Recording a short spoken wish. The sound is kept in memory for this visit only: it is mixed into
 * the video on this device, never put in a link and never uploaded.
 */

import { tidyVoice } from '@swara/core';
import { getPlatform } from '../platform/index.js';
import { RENDER_SAMPLE_RATE } from './offlineRender.js';

export interface VoiceClip {
  /** One channel, trimmed and levelled. */
  readonly samples: Float32Array;
  readonly rate: number;
}

export const VOICE_MAX_SEC = 6;

/** The phone apps do not ask for the microphone yet, so for now this is for browsers. */
export function canRecordVoice(): boolean {
  return (
    getPlatform() === 'web' &&
    typeof MediaRecorder !== 'undefined' &&
    typeof navigator.mediaDevices?.getUserMedia === 'function'
  );
}

export interface VoiceRecording {
  readonly stop: () => void;
  /** The finished clip, or null when nobody spoke. */
  readonly clip: Promise<VoiceClip | null>;
}

/** Ask for the microphone and start. Rejects when it is refused. Stops itself after the limit. */
export async function recordVoice(): Promise<VoiceRecording> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true },
  });
  const release = (): void => stream.getTracks().forEach((track) => track.stop());
  try {
    const recorder = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    const finished = new Promise<void>((resolve) => {
      recorder.onstop = () => resolve();
    });
    recorder.start();
    const stop = (): void => {
      if (recorder.state !== 'inactive') recorder.stop();
    };
    const limit = setTimeout(stop, VOICE_MAX_SEC * 1000);
    const clip = finished.then(async (): Promise<VoiceClip | null> => {
      clearTimeout(limit);
      release();
      const bytes = await new Blob(chunks, { type: recorder.mimeType }).arrayBuffer();
      if (bytes.byteLength === 0) return null;
      // An offline context decodes to the rate the exports use, whatever the microphone's was.
      const audio = await new OfflineAudioContext(1, 1, RENDER_SAMPLE_RATE).decodeAudioData(bytes);
      const mono = new Float32Array(audio.length);
      for (let c = 0; c < audio.numberOfChannels; c++) {
        audio.getChannelData(c).forEach((v, i) => {
          mono[i]! += v / audio.numberOfChannels;
        });
      }
      const samples = tidyVoice(mono, audio.sampleRate);
      return samples && { samples, rate: audio.sampleRate };
    });
    return { stop, clip };
  } catch (error) {
    release();
    throw error;
  }
}
