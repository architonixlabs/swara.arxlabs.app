/**
 * Occasions — turn a tune into a gift. An occasion is pure presentation (a title, an emoji, a
 * suggested vibe) and the melody of a full greeting (`greeting.ts`). It never changes the name's own
 * notes. Shared by the web app and the OG service (card title + meta) so both say the same thing.
 */

export type OccasionId =
  | 'birthday'
  | 'wedding'
  | 'anniversary'
  | 'newbaby'
  | 'love'
  | 'thanks'
  | 'diwali'
  | 'eid'
  | 'christmas'
  | 'newyear'
  | 'goodmorning'
  | 'goodnight'
  | 'congrats'
  | 'getwell'
  | 'goodluck'
  | 'sorry'
  | 'missyou'
  | 'friend'
  | 'holi'
  | 'rakhi'
  | 'sankranti'
  | 'rathyatra';

export interface Occasion {
  readonly id: OccasionId;
  readonly emoji: string;
  /** Short chip label. */
  readonly label: string;
  /** Title template; `{name}` is replaced with the tune's display name. */
  readonly title: string;
  /** The curated vibe (web preset name) that suits the occasion. */
  readonly vibe: string;
}

export const OCCASIONS: readonly Occasion[] = [
  {
    id: 'birthday',
    emoji: '🎂',
    label: 'Birthday',
    title: 'A birthday song for {name}',
    vibe: 'Festival',
  },
  {
    id: 'wedding',
    emoji: '💍',
    label: 'Wedding',
    title: 'A wedding song for {name}',
    vibe: 'Evening flute',
  },
  {
    id: 'anniversary',
    emoji: '💞',
    label: 'Anniversary',
    title: 'An anniversary song for {name}',
    vibe: 'Moonlit',
  },
  {
    id: 'newbaby',
    emoji: '👶',
    label: 'New baby',
    title: 'A welcome song for {name}',
    vibe: 'Music box',
  },
  { id: 'love', emoji: '❤️', label: 'Love', title: 'A love song for {name}', vibe: 'Moonlit' },
  {
    id: 'thanks',
    emoji: '🙏',
    label: 'Thank you',
    title: 'A thank-you song for {name}',
    vibe: 'Sunrise',
  },
  {
    id: 'diwali',
    emoji: '🪔',
    label: 'Diwali',
    title: 'A Diwali song for {name}',
    vibe: 'Raga dawn',
  },
  {
    id: 'eid',
    emoji: '🌙',
    label: 'Eid',
    title: 'An Eid song for {name}',
    vibe: 'Evening flute',
  },
  {
    id: 'christmas',
    emoji: '🎄',
    label: 'Christmas',
    title: 'A Christmas song for {name}',
    vibe: 'Music box',
  },
  {
    id: 'newyear',
    emoji: '🎆',
    label: 'New Year',
    title: 'A New Year song for {name}',
    vibe: 'Festival',
  },
  {
    id: 'goodmorning',
    emoji: '🌅',
    label: 'Good morning',
    title: 'A good-morning song for {name}',
    vibe: 'Raga dawn',
  },
  {
    id: 'goodnight',
    emoji: '🌃',
    label: 'Good night',
    title: 'A good-night song for {name}',
    vibe: 'Night raga',
  },
  {
    id: 'congrats',
    emoji: '🎉',
    label: 'Congratulations',
    title: 'A congratulations song for {name}',
    vibe: 'Sunrise',
  },
  {
    id: 'getwell',
    emoji: '🌼',
    label: 'Get well soon',
    title: 'A get-well song for {name}',
    vibe: 'Music box',
  },
  {
    id: 'goodluck',
    emoji: '🍀',
    label: 'Good luck',
    title: 'A good-luck song for {name}',
    vibe: 'Swara classic',
  },
  {
    id: 'sorry',
    emoji: '🕊️',
    label: 'Sorry',
    title: 'A song to say sorry to {name}',
    vibe: 'Lo-fi night',
  },
  {
    id: 'missyou',
    emoji: '💌',
    label: 'Miss you',
    title: 'A miss-you song for {name}',
    vibe: 'Cinematic',
  },
  {
    id: 'friend',
    emoji: '🤝',
    label: 'Best friend',
    title: 'A best-friend song for {name}',
    vibe: 'Lo-fi night',
  },
  {
    id: 'holi',
    emoji: '🎨',
    label: 'Holi',
    title: 'A Holi song for {name}',
    vibe: 'Spring raga',
  },
  {
    id: 'rakhi',
    emoji: '🧵',
    label: 'Raksha Bandhan',
    title: 'A Rakhi song for {name}',
    vibe: 'Evening flute',
  },
  {
    id: 'sankranti',
    emoji: '🪁',
    label: 'Makar Sankranti',
    title: 'A Sankranti song for {name}',
    vibe: 'Sunrise',
  },
  {
    id: 'rathyatra',
    emoji: '🛕',
    label: 'Rath Yatra',
    title: 'A Rath Yatra song for {name}',
    vibe: 'Raga dawn',
  },
];

export const OCCASION_IDS: readonly OccasionId[] = OCCASIONS.map((o) => o.id);

/** Longest gift message carried by a share link. */
export const MAX_GIFT_MESSAGE_LENGTH = 80;

export function isOccasionId(v: unknown): v is OccasionId {
  return typeof v === 'string' && (OCCASION_IDS as readonly string[]).includes(v);
}

export function findOccasion(id: OccasionId): Occasion {
  return OCCASIONS.find((o) => o.id === id)!;
}

/** The gift title for a tune, e.g. "A birthday song for Priya". */
export function occasionTitle(id: OccasionId, name: string): string {
  return findOccasion(id).title.replace('{name}', name);
}

/** How many occasions the picker shows before "More occasions". */
export const OCCASIONS_SHOWN = 6;

/** The everyday order: what people send most comes first. */
const EVERYDAY_ORDER: readonly OccasionId[] = [
  'birthday',
  'goodmorning',
  'congrats',
  'thanks',
  'love',
  'wedding',
  'anniversary',
  'goodnight',
  'newbaby',
  'goodluck',
  'getwell',
  'missyou',
  'sorry',
  'friend',
  'diwali',
  'eid',
  'holi',
  'rakhi',
  'rathyatra',
  'sankranti',
  'christmas',
  'newyear',
];

/**
 * Days on which a fixed-date occasion leads the picker, as [month, day] from and to (inclusive).
 * Only occasions that fall on the same date every year are here: Diwali, Eid, Holi, Rakhi and
 * Rath Yatra follow the moon, so the app never guesses their dates.
 */
const SEASONS: ReadonlyArray<readonly [OccasionId, number, number, number, number]> = [
  ['christmas', 12, 10, 12, 25],
  ['newyear', 12, 20, 1, 5],
  ['sankranti', 1, 6, 1, 15],
  ['love', 2, 7, 2, 14],
];

function inSeason(month: number, day: number, season: (typeof SEASONS)[number]): boolean {
  const [, fromMonth, fromDay, toMonth, toDay] = season;
  const now = month * 100 + day;
  const from = fromMonth * 100 + fromDay;
  const to = toMonth * 100 + toDay;
  return from <= to ? now >= from && now <= to : now >= from || now <= to;
}

/** The fixed-date occasion that leads on a calendar date, or null on an ordinary day. */
export function occasionInSeason(month: number, day: number): Occasion | null {
  const season = SEASONS.find((s) => inSeason(month, day, s));
  return season ? findOccasion(season[0]) : null;
}

/**
 * Every occasion, ordered for a calendar date (month 1 to 12): those in season first, then the
 * everyday order. Pure: the caller passes the date, so `core` never reads the clock.
 */
export function occasionsFor(month: number, day: number): readonly Occasion[] {
  const seasonal = SEASONS.filter((s) => inSeason(month, day, s)).map(([id]) => id);
  const ids = [...seasonal, ...EVERYDAY_ORDER.filter((id) => !seasonal.includes(id))];
  return ids.map(findOccasion);
}
