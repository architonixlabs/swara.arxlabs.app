import { describe, it, expect } from 'vitest';
import { coreInfo, CORE_NAME, CORE_VERSION } from '../src/index.js';

describe('@swara/core smoke', () => {
  it('reports its identity', () => {
    expect(coreInfo()).toEqual({ name: CORE_NAME, version: CORE_VERSION });
  });

  it('is deterministic (same output every call)', () => {
    expect(coreInfo()).toEqual(coreInfo());
  });
});
