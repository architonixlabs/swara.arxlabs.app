/**
 * Print one image (the keepsake) on its own page. The image is placed in a print-only container
 * and everything else is hidden by the `body.printing` print stylesheet; cleaned up afterwards.
 */

export async function printImage(bytes: Uint8Array, alt: string): Promise<void> {
  const ab = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(ab).set(bytes);
  const url = URL.createObjectURL(new Blob([ab], { type: 'image/png' }));
  const holder = document.createElement('div');
  holder.id = 'print-keepsake';
  const img = document.createElement('img');
  img.alt = alt;
  holder.appendChild(img);
  document.body.appendChild(holder);
  document.body.classList.add('printing');
  try {
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('keepsake image failed to load'));
      img.src = url;
    });
    window.print();
  } finally {
    // print() blocks until the dialog closes in every major browser; clean up right after.
    document.body.classList.remove('printing');
    holder.remove();
    URL.revokeObjectURL(url);
  }
}
