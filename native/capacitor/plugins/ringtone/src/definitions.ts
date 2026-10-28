/**
 * Swara Ringtone plugin — Android only. Saves an MP3 to shared storage and assigns it as the
 * default ringtone (RingtoneManager). Requires the user to opt in; WRITE_SETTINGS is requested
 * lazily. On iOS this is a no-op (Apple forbids programmatic ringtones — use the GarageBand
 * guide in the app instead).
 */
export interface RingtonePlugin {
  /**
   * Write the base64 MP3 to the device and set it as the default ringtone.
   * @returns ok=true if the ringtone was saved and assigned.
   */
  setRingtone(options: { path: string; data: string }): Promise<{ ok: boolean }>;
}
