/**
 * Encodes a canvas as PNG bytes. `canvas.toBlob` waits for the browser to be idle, which took over
 * four seconds at times in the Android app; `toDataURL` encodes straight away.
 */
export function canvasToPng(canvas: HTMLCanvasElement): Uint8Array {
  const [header, data] = canvas.toDataURL('image/png').split(',');
  if (header !== 'data:image/png;base64' || !data) throw new Error('PNG encode failed');
  return Uint8Array.from(atob(data), (char) => char.charCodeAt(0));
}
