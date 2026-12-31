/** Swara's own small line icons. Decorative: every button also carries words or a label. */

const PATHS = {
  wand: (
    <>
      <path d="M5 19 15 9" />
      <path d="M14 4v3M20 10h-3M18.5 5.5l-2 2" />
    </>
  ),
  dice: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="4" />
      <path d="M9 9h.01M15 15h.01M12 12h.01" />
    </>
  ),
  keys: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="M9 5v8M15 5v8M9 13v6M15 13v6" />
    </>
  ),
  undo: (
    <>
      <path d="M8 5 4 9l4 4" />
      <path d="M4 9h10a5 5 0 0 1 0 10h-3" />
    </>
  ),
  send: (
    <>
      <path d="M21 4 3 11l7 3 3 7z" />
      <path d="M10 14 21 4" />
    </>
  ),
  link: (
    <>
      <path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1" />
      <path d="M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1" />
    </>
  ),
  bell: (
    <>
      <path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" />
      <path d="M10 21h4" />
    </>
  ),
  mic: (
    <>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </>
  ),
  picture: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <path d="m4 17 5-5 4 4 3-3 4 4M15 9h.01" />
    </>
  ),
  film: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="m10 9 5 3-5 3z" />
    </>
  ),
  heart: <path d="M12 20S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z" />,
  gift: (
    <>
      <rect x="4" y="10" width="16" height="10" rx="2" />
      <path d="M3 10h18M12 10v10M12 10S7 9 8 6s4 1 4 4c0-3 3-7 4-4s-4 4-4 4" />
    </>
  ),
  chevron: <path d="m6 9 6 6 6-6" />,
  earlier: <path d="m15 6-6 6 6 6" />,
  later: <path d="m9 6 6 6-6 6" />,
  check: <path d="m5 12 5 5 9-10" />,
  plus: <path d="M12 5v14M5 12h14" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  play: <path d="M6 4v16l14-8z" fill="currentColor" stroke="none" />,
  stop: <rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor" stroke="none" />,
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 20 }: { name: IconName; size?: number }): React.JSX.Element {
  return (
    <svg
      className={`icon icon-${name}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name]}
    </svg>
  );
}
