import { describe, it, expect } from 'vitest';
import {
  buildArrangement,
  buildPortrait,
  buildSequence,
  DEFAULT_SETTINGS,
  flowerPalette,
  FRIENDS,
  OCCASION_IDS,
  occasionInSeason,
  paintFriends,
  paintGreetingCard,
  paintNoteShapes,
  paintScene,
  SCALE_NAMES,
  sceneEnergy,
  sceneFor,
  SCENES,
  type Painter,
  type SceneId,
} from '../src/index.js';

/** A canvas that writes down what it is told. */
function recorder(): { c: Painter; log: string[] } {
  const log: string[] = [];
  const c = new Proxy({} as Record<string, unknown>, {
    get: (target, key) => {
      if (typeof key !== 'string') return undefined;
      if (key in target) return target[key];
      return (...args: unknown[]) => {
        for (const a of args) if (typeof a === 'number' && !Number.isFinite(a)) log.push('BAD');
        log.push(`${key}(${args.join()})`);
        if (key === 'measureText') return { width: String(args[0]).length * 20 };
        return { addColorStop: (o: number, color: string) => log.push(`${o}${color}`) };
      };
    },
    set: (target, key, value) => {
      target[key as string] = value;
      log.push(`${String(key)}=${typeof value === 'object' ? 'gradient' : String(value)}`);
      return true;
    },
  });
  return { c: c as unknown as Painter, log };
}
const ids = Object.keys(SCENES) as SceneId[];

/** Contrast of white on a colour, as WCAG defines it. */
function whiteOn(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
}

describe('scenes', () => {
  it('exist for every occasion and every mood', () => {
    for (const o of OCCASION_IDS) expect(ids).toContain(sceneFor(o, 'major', 'pluck'));
    for (const s of SCALE_NAMES) expect(ids).toContain(sceneFor(null, s, 'pluck'));
    expect(sceneFor('newyear', 'major', 'pluck')).toBe('fireworks');
  });

  it('paint the same picture for the same moment, at any time and shape', () => {
    for (const id of ids) {
      for (const [w, h] of [
        [356, 356],
        [720, 1280],
        [1200, 630],
      ] as const) {
        for (const clock of [-4, -1.1, 0, 1.5, 21.7]) {
          const a = recorder();
          const b = recorder();
          paintScene(a.c, w, h, id, { clock, energy: 0.8 });
          paintScene(b.c, w, h, id, { clock, energy: 0.8 });
          expect(a.log).toEqual(b.log);
          expect(a.log, `${id} ${clock}`).not.toContain('BAD');
          expect(a.log.join(' '), `${id} ${clock}`).not.toMatch(/undefined|NaN/);
        }
      }
    }
  });

  it('carry white words on their base colour', () => {
    for (const id of ids) expect(whiteOn(SCENES[id].base), id).toBeGreaterThan(9);
  });

  it('are liveliest when the name comes back', () => {
    const sections = [
      { kind: 'name', time: 1 },
      { kind: 'celebration', time: 5 },
    ];
    expect(sceneEnergy([], sections, 6)).toBeGreaterThan(sceneEnergy([], sections, 2));
    expect(sceneEnergy([2], sections, 2.05)).toBeGreaterThan(sceneEnergy([], sections, 2.05));
  });
});

describe('the greeting card', () => {
  it('carries the wish, the name and the sender in every shape', () => {
    const lead = buildSequence('Priya', 'pentatonic-major', 67);
    const portrait = buildPortrait(buildArrangement(lead, DEFAULT_SETTINGS), lead);
    for (const [w, h] of [
      [1080, 1080],
      [720, 1280],
      [1200, 630],
    ] as const) {
      const { c, log } = recorder();
      paintGreetingCard(c, w, h, {
        scene: 'fireworks',
        portrait,
        palette: flowerPalette('pentatonic-major', 'marimba'),
        title: 'Happy New Year!',
        name: 'Priya',
        from: 'From Ram',
        footer: 'swara.arxlabs.app',
      });
      const words = log.filter((l) => l.startsWith('fillText')).join(' ');
      for (const part of ['Happy', 'Priya', 'From Ram', 'swara.arxlabs.app']) {
        expect(words).toContain(part);
      }
    }
  });
});

it('never writes one line of a card over another, however long the words', () => {
  const lead = buildSequence('Ram', 'pentatonic-major', 62);
  for (const [w, h] of [
    [1080, 1080],
    [720, 1280],
    [1200, 630],
  ] as const) {
    const { c, log } = recorder();
    paintGreetingCard(c, w, h, {
      scene: 'temple',
      portrait: buildPortrait(buildArrangement(lead, DEFAULT_SETTINGS), lead),
      palette: flowerPalette('pentatonic-major', 'sitar'),
      title: 'Jai Jagannath! Happy Rath Yatra to every one of you at home, and to all the family',
      name: 'Venkatanarasimha Rajuvaripeta × Mohanty family of Bhubaneswar',
      from: '– Christopher Alexander',
      footer: 'Tap to play',
    });
    let size = 0;
    const lines: Array<{ top: number; bottom: number }> = [];
    for (const entry of log) {
      const font = /^font=\d+ ([\d.]+)px/.exec(entry);
      if (font) size = Number(font[1]);
      // The flower writes its letter around the middle; the card's lines start from the top.
      const text = /^fillText\(.*,([\d.]+),([\d.]+),[\d.]+\)$/.exec(entry);
      if (text) lines.push({ top: Number(text[2]), bottom: Number(text[2]) + size });
    }
    lines.sort((a, b) => a.top - b.top);
    expect(lines.length).toBeGreaterThan(4);
    lines.slice(1).forEach((l, i) => {
      expect(l.top, `${w}x${h}`).toBeGreaterThanOrEqual(lines[i]!.bottom - 1);
    });
    expect(lines.at(-1)!.bottom).toBeLessThanOrEqual(h);
  }
});

it('knows which fixed-date occasion is in season', () => {
  expect(occasionInSeason(1, 1)?.id).toBe('newyear');
  expect(occasionInSeason(1, 14)?.id).toBe('sankranti');
  expect(occasionInSeason(2, 14)?.id).toBe('love');
  expect(occasionInSeason(6, 1)).toBeNull();
});

describe('friends and note shapes', () => {
  const draw = (scene: SceneId, moment: Parameters<typeof paintFriends>[6]): string[] => {
    const { c, log } = recorder();
    paintFriends(c, scene, 400, 200, 200, 140, moment);
    return log;
  };

  it('every scene has two different friends, drawn with real numbers at any moment', () => {
    for (const scene of Object.keys(SCENES) as SceneId[]) {
      const [left, right] = FRIENDS[scene];
      expect(left.kind, scene).not.toBe(right.kind);
      for (const clock of [-1.1, 0.4, 1.5, 9]) {
        for (const beat of [undefined, 0, 3.3]) {
          const log = draw(scene, { clock, energy: 0.8, ...(beat === undefined ? {} : { beat }) });
          expect(log.join(), scene).not.toMatch(/NaN|undefined|Infinity/);
        }
      }
    }
  });

  it('they dance only while music plays', () => {
    expect(draw('fireworks', { clock: 5 })).toEqual(draw('fireworks', { clock: 9 }));
    expect(draw('fireworks', { clock: 5, beat: 1 })).not.toEqual(
      draw('fireworks', { clock: 5, beat: 1.5 }),
    );
  });

  it('one shape for each note of the name, and the sounding one hops', () => {
    const lead = buildSequence('Priya', 'pentatonic-major', 62);
    const portrait = buildPortrait(buildArrangement(lead, DEFAULT_SETTINGS), lead);
    const shapes = (t?: number): string[] => {
      const { c, log } = recorder();
      paintNoteShapes(c, portrait, flowerPalette('pentatonic-major', 'pluck'), 200, 200, 140, t);
      return log;
    };
    const moves = (log: string[]): string[] => log.filter((l) => l.startsWith('translate'));
    expect(moves(shapes())).toHaveLength(portrait.rings.length);
    const sounding = moves(shapes(portrait.rings[1]!.time + 0.1));
    expect(sounding.filter((l, i) => l !== moves(shapes())[i])).toHaveLength(1);
  });
});
