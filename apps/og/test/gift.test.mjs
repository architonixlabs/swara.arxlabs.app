import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSequence } from '@swara/core';
import { metaHtml } from '../dist/html.js';
import { renderCardPng } from '../dist/render.js';

const base = {
  display: 'Priya',
  appUrl: 'https://swara.arxlabs.app/t/Priya/~for=birthday',
  imgUrl: 'https://swara.arxlabs.app/og/t/Priya/~for=birthday',
  baseUrl: 'https://swara.arxlabs.app',
};

test('gift links preview with the occasion title and the escaped dedication', () => {
  const html = metaHtml({
    ...base,
    gift: { title: 'A birthday song for Priya', message: 'Love <3 & "hugs"' },
  });
  assert.match(html, /<title>A birthday song for Priya on Swara<\/title>/);
  assert.match(html, /content="“Love &lt;3 &amp; &quot;hugs&quot;” Tap to hear “Priya”/);
  assert.doesNotMatch(html, /<3/);
});

test('plain links keep the original meta', () => {
  assert.match(metaHtml(base), /<title>Priya as music on Swara<\/title>/);
});

test('a link that carries its sender says so in the preview, escaped', () => {
  const html = metaHtml({ ...base, from: 'Ram <b>' });
  assert.match(html, /<title>From Ram &lt;b&gt;: Priya as music on Swara<\/title>/);
  assert.match(html, /property="og:title" content="From Ram &lt;b&gt;: Priya as music on Swara"/);
  assert.doesNotMatch(html, /<b>/);
});

test('a gift card renders a valid PNG', () => {
  const png = renderCardPng(buildSequence('Priya', 'pentatonic-major', 62), undefined, {
    title: 'A birthday song for Priya',
    message: 'With love, Ram',
  });
  assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
});
