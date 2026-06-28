/**
 * File save / share for the web target. Blob download + Web Share API where available.
 * Native shells (Capacitor/Tauri) override saving via their own plugins in later LOOPS.
 */

export type ExportFormat = 'wav' | 'mp3' | 'png';

const MIME: Record<ExportFormat, string> = {
  wav: 'audio/wav',
  mp3: 'audio/mpeg',
  png: 'image/png',
};

/** Sanitise free text into a safe filename stem. */
export function fileStem(text: string): string {
  const cleaned = text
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

/**
 * Share a file via the native share sheet when supported, else fall back to a download.
 * Returns 'shared' or 'downloaded'.
 */
export async function shareOrDownload(
  bytes: Uint8Array,
  filename: string,
  format: ExportFormat,
): Promise<'shared' | 'downloaded'> {
  const blob = toBlob(bytes, format);
  if (canShareFiles()) {
    const file = new File([blob], filename, { type: MIME[format] });
    if (navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'Swara', text: filename });
        return 'shared';
      } catch {
        // user cancelled or share failed → fall through to download
      }
    }
  }
  downloadFile(bytes, filename, format);
  return 'downloaded';
}
