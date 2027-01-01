/**
 * The petal's surface map, drawn by arithmetic instead of downloaded. Along the petal is x, across
 * is y. Red is height (the displacement map), green is roughness, blue is occlusion inside veins.
 */

export const MAP_WIDTH = 256;
export const MAP_HEIGHT = 128;

function grain(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Value noise that is smooth between whole numbers. */
function noise(x: number, y: number): number {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [x - i, y - j].map((f) => f * f * (3 - 2 * f)) as [number, number];
  const top = grain(i, j) * (1 - u) + grain(i + 1, j) * u;
  const low = grain(i, j + 1) * (1 - u) + grain(i + 1, j + 1) * u;
  return top * (1 - v) + low * v;
}

export function petalMap(): Uint8Array {
  const out = new Uint8Array(MAP_WIDTH * MAP_HEIGHT * 4);
  for (let j = 0; j < MAP_HEIGHT; j++) {
    for (let i = 0; i < MAP_WIDTH; i++) {
      const x = i / (MAP_WIDTH - 1);
      const y = Math.abs((j / (MAP_HEIGHT - 1)) * 2 - 1);
      const midrib = Math.exp(-((y / 0.07) ** 2)) * (1 - x * 0.6);
      const branch = Math.pow(1 - Math.abs(Math.sin(Math.PI * (x * 7 - y * 2.2))), 5);
      const vein = Math.max(midrib, branch * 0.55 * (1 - y * 0.5));
      const swell = noise(x * 4, y * 3) * 0.85 + noise(x * 19, y * 15) * 0.15;
      const rgb = [
        0.52 + swell * 0.38 - vein * 0.42,
        0.34 + swell * 0.24 + vein * 0.2,
        1 - vein * 0.38,
      ];
      const at = (j * MAP_WIDTH + i) * 4;
      rgb.forEach((value, k) => (out[at + k] = Math.round(Math.max(0, Math.min(1, value)) * 255)));
      out[at + 3] = 255;
    }
  }
  return out;
}
