import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { resolveCounterRequest } from '../dist/counter-http.js';
import { parseCounts, readCounts, writeCountsAtomic } from '../dist/counter-store.js';

test('stats accepts GET and bodyless HEAD only', () => {
  assert.deepEqual(resolveCounterRequest('/api/stats', 'GET'), {
    action: 'stats',
    allow: 'GET, HEAD',
    allowed: true,
    sendBody: true,
  });
  assert.deepEqual(resolveCounterRequest('/api/stats', 'HEAD'), {
    action: 'stats',
    allow: 'GET, HEAD',
    allowed: true,
    sendBody: false,
  });
  assert.deepEqual(resolveCounterRequest('/api/stats', 'POST'), {
    action: 'stats',
    allow: 'GET, HEAD',
    allowed: false,
    sendBody: true,
  });
});

test('visit and play accept POST only and advertise an accurate Allow value', () => {
  for (const [path, action] of [
    ['/api/visit', 'visit'],
    ['/api/play', 'play'],
  ]) {
    assert.deepEqual(resolveCounterRequest(path, 'POST'), {
      action,
      allow: 'POST',
      allowed: true,
      sendBody: true,
    });
    assert.deepEqual(resolveCounterRequest(path, 'GET'), {
      action,
      allow: 'POST',
      allowed: false,
      sendBody: true,
    });
    assert.deepEqual(resolveCounterRequest(path, 'HEAD'), {
      action,
      allow: 'POST',
      allowed: false,
      sendBody: false,
    });
  }
});

test('non-counter paths are ignored', () => {
  assert.equal(resolveCounterRequest('/healthz', 'GET'), null);
  assert.equal(resolveCounterRequest('/api/unknown', 'POST'), null);
});

test('counter parsing rejects corrupt numeric state', () => {
  assert.deepEqual(parseCounts('{"visits":4.9,"plays":-2}'), { visits: 4, plays: 0 });
  assert.deepEqual(parseCounts('{"visits":"9","plays":null}'), { visits: 0, plays: 0 });
});

test('counter persistence atomically replaces valid JSON and leaves no temp file', () => {
  const dir = mkdtempSync(join(tmpdir(), 'swara-counter-'));
  const file = join(dir, 'counter.json');
  try {
    writeFileSync(file, '{"visits":1,"plays":2}');
    writeCountsAtomic(file, { visits: 7, plays: 11 });

    assert.deepEqual(readCounts(file), { visits: 7, plays: 11 });
    assert.equal(readFileSync(file, 'utf8'), '{"visits":7,"plays":11}');
    assert.deepEqual(readdirSync(dir), ['counter.json']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
