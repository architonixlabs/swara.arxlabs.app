/** How it works — what the algorithm really does, in three short parts. */

import { useT } from '../i18n/index.js';
import { Disclosure } from './Disclosure.js';

export function HowItWorks(): React.JSX.Element {
  const t = useT();
  return (
    <Disclosure className="how" title={t('how.title')}>
      <div className="how-grid">
        {([1, 2, 3] as const).map((id) => (
          <div key={id}>
            <h3>{t(`how.${id}.title`)}</h3>
            <p>{t(`how.${id}.body`)}</p>
          </div>
        ))}
      </div>
    </Disclosure>
  );
}
