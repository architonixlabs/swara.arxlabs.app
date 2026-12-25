/**
 * File save / share for the web target. Blob download + Web Share API where available.
 * Native shells (Capacitor/Tauri) override saving via their own plugins in later LOOPS.
 */

import { romanizeIndic } from '@swara/core';

export type ExportFormat = 'wav' | 'mp3' | 'png' | 'gif' | 'mid' | 'mp4' | 'webm';
export type ShareOrDownloadResult = 'shared' | 'downloaded' | 'cancelled';

const MIME: Record<ExportFormat, string> = {
  wav: 'audio/wav',
  mp3: 'audio/mpeg',
  png: 'image/png',
  gif: 'image/gif',
  mid: 'audio/midi',
  mp4: 'video/mp4',
  webm: 'video/webm',
};

/** Sanitise free text into a safe filename stem (Indic names use their phonetic spelling). */
export function fileStem(text: string): string {
  const cleaned = romanizeIndic(text)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'swara';
}

function toBlob(bytes: Uint8Array, format: ExportFormat): Blob {
  // Copy into a fresh ArrayBuffer so the Blob owns contiguous bytes.
  const ab = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(ab).set(bytes);
  return new Blob([ab], { type: MIME[format] });
}

/** Trigger a browser download of the bytes. */
export function downloadFile(bytes: Uint8Array, filename: string, format: ExportFormat): void {
  const blob = toBlob(bytes, format);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** True if the platform can share files via the Web Share API. */
export function canShareFiles(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.canShare === 'function' &&
    typeof navigator.share === 'function'
  );
}

/** Normalize browser/native share cancellation without hiding unrelated failures. */
export function isUserCancellation(error: unknown): boolean {
  if (typeof error === 'string') return /\b(?:cancelled|canceled|cancel)\b/i.test(error);
  if (typeof error !== 'object' || error === null) return false;
  const candidate = error as { name?: unknown; message?: unknown };
  if (candidate.name === 'AbortError') return true;
  return (
    typeof candidate.message === 'string' &&
    /\b(?:cancelled|canceled|cancel)\b/i.test(candidate.message)
  );
}

/**
 * Share a file via the native share sheet when supported, else fall back to a download.
 * Returns the completed action, or `cancelled` when the user dismisses the share sheet.
 */
export async function shareOrDownload(
  bytes: Uint8Array,
  filename: string,
  format: ExportFormat,
  text: string,
): Promise<ShareOrDownloadResult> {
  const blob = toBlob(bytes, format);
  if (canShareFiles()) {
    const file = new File([blob], filename, { type: MIME[format] });
    if (navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'Swara', text });
        return 'shared';
      } catch (error) {
        // Cancelling a share sheet must not cause an unsolicited download.
        if (isUserCancellation(error)) return 'cancelled';
        // A capability/runtime failure may still use the documented download fallback.
      }
    }
  }
  downloadFile(bytes, filename, format);
  return 'downloaded';
}
