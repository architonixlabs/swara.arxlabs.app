/** The one open/close pattern in Swara: a native `<details>`, so "find in page" can open it too. */

import { useState, type ReactNode, type Ref } from 'react';
import { Icon, type IconName } from './Icon.js';

interface DisclosureProps {
  title: string;
  children: ReactNode;
  /** Heading level, so each page outline stays in order. */
  level?: 2 | 3;
  icon?: IconName;
  className?: string;
  defaultOpen?: boolean;
  summaryRef?: Ref<HTMLElement>;
  id?: string;
}

export function Disclosure({
  title,
  children,
  level = 2,
  icon,
  className = '',
  defaultOpen = false,
  summaryRef,
  id,
}: DisclosureProps): React.JSX.Element {
  const [open, setOpen] = useState(defaultOpen);
  const Heading = `h${level}` as const;
  return (
    <details
      id={id}
      className={`disclosure ${className}`.trim()}
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary ref={summaryRef}>
        {icon && <Icon name={icon} />}
        <Heading>{title}</Heading>
        <Icon name="chevron" />
      </summary>
      <div className="disclosure-panel">{children}</div>
    </details>
  );
}
