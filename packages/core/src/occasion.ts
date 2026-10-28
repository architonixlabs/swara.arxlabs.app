/**
 * Occasions — turn a tune into a gift. An occasion is pure presentation (a title, an emoji, a
 * suggested vibe); it never changes the notes, so it cannot affect determinism. Shared by the web
 * app (gift landing) and the OG service (card title + meta) so both say the same thing.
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
  | 'christmas';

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
  { id: 'eid', emoji: '🌙', label: 'Eid', title: 'An Eid song for {name}', vibe: 'Moonlit' },
  {
    id: 'christmas',
    emoji: '🎄',
    label: 'Christmas',
    title: 'A Christmas song for {name}',
    vibe: 'Music box',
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
