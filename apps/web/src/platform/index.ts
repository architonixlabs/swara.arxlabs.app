/**
 * Platform abstraction — one save/share/ringtone surface for every shell.
 *
 * The web build stays dependency-free: native capabilities are reached through the **runtime
 * global bridges** that Capacitor (`window.Capacitor`) and Tauri (`window.__TAURI__`,
 * `withGlobalTauri`) inject, rather than compile-time imports of native-only packages. So the
 * same `apps/web/dist` runs as a PWA, an Android/iOS app, and a Windows desktop app unchanged.
 */

import {
  canShareFiles,
  isUserCancellation,
  shareOrDownload,
  type ExportFormat,
  type ShareOrDownloadResult,
} from '../io/download.js';

export type Platform = 'web' | 'android' | 'ios' | 'tauri';

interface CapacitorBridge {
  getPlatform: () => string;
  Plugins?: Record<string, unknown>;
}
interface TauriBridge {
  core?: { invoke: (cmd: string, args?: unknown) => Promise<unknown> };
  [k: string]: unknown;
}

function cap(): CapacitorBridge | undefined {
  return (globalThis as { Capacitor?: CapacitorBridge }).Capacitor;
}
function tauri(): TauriBridge | undefined {
  return (globalThis as { __TAURI__?: TauriBridge }).__TAURI__;
}

export function getPlatform(): Platform {
  if (tauri()) return 'tauri';
  const c = cap();
  if (c?.getPlatform) {
    const p = c.getPlatform();
    if (p === 'android') return 'android';
    if (p === 'ios') return 'ios';
  }
  return 'web';
}

/** The public site. Native shells serve the app from a private origin such as https://localhost. */
const PUBLIC_ORIGIN = 'https://swara.arxlabs.app';

/** Origin for links people share: the current site on the web, the public site in native shells. */
export function shareOrigin(): string {
  return getPlatform() === 'web' ? window.location.origin : PUBLIC_ORIGIN;
}

interface SharePlugin {
  share: (o: { url: string; title?: string; text?: string }) => Promise<unknown>;
}

/** How "Send" works here: the system share sheet, a WhatsApp link, or (desktop app) the clipboard. */
export function sendMode(): 'sheet' | 'whatsapp' | 'copy' {
  const platform = getPlatform();
  if (platform === 'tauri') return 'copy';
  if (platform !== 'web') return cap()?.Plugins?.Share ? 'sheet' : 'copy';
  return typeof navigator.share === 'function' ? 'sheet' : 'whatsapp';
}

export function whatsAppUrl(text: string, url: string): string {
  return `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`;
}

/** Open the system share sheet with a tune link. Returns false when the person closed it. */
export async function sendLink(text: string, url: string): Promise<boolean> {
  const plugin = cap()?.Plugins?.Share as SharePlugin | undefined;
  try {
    if (getPlatform() !== 'web' && plugin) await plugin.share({ title: 'Swara', text, url });
    else await navigator.share({ title: 'Swara', text, url });
    return true;
  } catch (error) {
    if (isUserCancellation(error)) return false;
    throw error;
  }
}

export interface SaveResult {
  where: ShareOrDownloadResult | 'saved';
  path?: string;
}

function toBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]!);
  return btoa(bin);
}

/**
 * Save (and where possible share) the exported audio, dispatching on the active platform.
 * - **web:** Blob download / Web Share.
 * - **android/ios:** Capacitor Filesystem write → Share sheet (so iOS/Android get the native sheet).
 * - **tauri:** native save dialog → write to the chosen path.
 */
export async function saveAudio(
  bytes: Uint8Array,
  filename: string,
  format: ExportFormat,
  /** Words that go with the file in a browser's share sheet. */
  text: string,
): Promise<SaveResult> {
  const platform = getPlatform();

  if (platform === 'android' || platform === 'ios') {
    const plugins = cap()?.Plugins as
      | {
          Filesystem?: {
            writeFile: (o: {
              path: string;
              data: string;
              directory: string;
            }) => Promise<{ uri: string }>;
          };
          Share?: SharePlugin;
        }
      | undefined;
    const fs = plugins?.Filesystem;
    const share = plugins?.Share;
    if (fs) {
      const { uri } = await fs.writeFile({
        path: filename,
        data: toBase64(bytes),
        directory: 'CACHE',
      });
      if (share) {
        try {
          await share.share({ url: uri, title: 'Swara', text });
          return { where: 'shared', path: uri };
        } catch (error) {
          if (isUserCancellation(error)) return { where: 'cancelled', path: uri };
          throw error;
        }
      }
      return { where: 'saved', path: uri };
    }
  }

  if (platform === 'tauri') {
    const t = tauri();
    const invoke = t?.core?.invoke;
    if (invoke) {
      const path = (await invoke('swara_save_audio', {
        filename,
        bytes: Array.from(bytes),
      })) as string | null;
      if (path) return { where: 'saved', path };
      return { where: 'cancelled' };
    }
  }

  // Web (and any shell whose bridge wasn't ready): Blob download / Web Share.
  const where = await shareOrDownload(bytes, filename, format, text);
  return { where };
}

/** True where a saved file opens the share menu, so a video can be sent, not only kept. */
export function canSendFiles(): boolean {
  const platform = getPlatform();
  if (platform === 'tauri') return false;
  if (platform !== 'web') return Boolean(cap()?.Plugins?.Share);
  return canShareFiles();
}

/**
 * Fire a light haptic tick for a note. Prefers the Capacitor Haptics plugin (native iOS/Android),
 * falls back to the Web Vibration API (Android web; a no-op on desktop and iOS Safari). Never throws.
 */
export function haptic(): void {
  const plugins = cap()?.Plugins as
    { Haptics?: { impact?: (o: { style: string }) => Promise<void> } } | undefined;
  const h = plugins?.Haptics;
  if (h?.impact) {
    void h.impact({ style: 'LIGHT' }).catch(() => {});
    return;
  }
  const nav = globalThis.navigator as Navigator & { vibrate?: (p: number) => boolean };
  if (typeof nav?.vibrate === 'function') nav.vibrate(8);
}

/** True only on Android, where the plugin can set the default ringtone after consent. */
export function canSetRingtone(): boolean {
  return getPlatform() === 'android' && !!(cap()?.Plugins as { Ringtone?: unknown })?.Ringtone;
}

/** Android only: save the MP3 and set it as the default ringtone after user consent. */
export async function setAsRingtone(bytes: Uint8Array, filename: string): Promise<boolean> {
  const ringtone = (
    cap()?.Plugins as {
      Ringtone?: { setRingtone: (o: { path: string; data: string }) => Promise<{ ok: boolean }> };
    }
  )?.Ringtone;
  if (!ringtone) return false;
  const res = await ringtone.setRingtone({ path: filename, data: toBase64(bytes) });
  return res.ok;
}
