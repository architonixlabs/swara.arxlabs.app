import { coreInfo } from '@swara/core';

/**
 * LOOP 0 shell — proves the React + core wiring and applies brand tokens.
 * The real input / Play / piano-roll / controls UI lands in LOOP 3.
 */
export function App(): React.JSX.Element {
  const { name, version } = coreInfo();

  return (
    <main
      style={{
        minHeight: '100dvh',
        display: 'grid',
        placeItems: 'center',
        padding: 'var(--space-5)',
        textAlign: 'center',
      }}
    >
      <div>
        <h1
          style={{
            fontFamily: 'var(--font-heading)',
            letterSpacing: '0.18em',
            textTransform: 'uppercase',
            margin: 0,
            color: 'var(--fg)',
          }}
        >
          Swara
        </h1>
        <p style={{ color: 'var(--accent)', marginTop: 'var(--space-2)' }}>
          Architonix Labs — Architecting Intelligent Systems
        </p>
        <p style={{ color: 'var(--fg-muted)', marginTop: 'var(--space-4)' }}>
          Foundation online. Core: <code>{name}</code> v{version}.
        </p>
      </div>
    </main>
  );
}
