import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeTunePath } from '@swara/core';
import { metaHtml } from '../dist/html.js';
import { cardFor, renderCardPng } from '../dist/render.js';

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

const wish = decodeTunePath('/t/Priya/~for=newyear,arr=1,msg=Happy%20New%20Year!,from=Ram');

test('the preview shows the wish, the name, the sender and the occasion’s scene', () => {
  const card = cardFor(wish);
  assert.equal(card.title, 'Happy New Year!');
  assert.equal(card.name, 'Priya');
  assert.equal(card.from, '– Ram');
  assert.equal(card.scene, 'fireworks');
  assert.equal(card.portrait.rings.length, 5);
});

test('a gift without a wish shows its title, and a plain tune says what this is', () => {
  assert.equal(cardFor(decodeTunePath('/t/Priya/~for=diwali')).title, 'A Diwali song for Priya');
  const plain = cardFor(decodeTunePath('/t/Priya/Ram'));
  assert.equal(plain.title, 'Hear your name as music');
  assert.equal(plain.name, 'Priya × Ram');
  assert.equal(plain.from, undefined);
});

test('previews render as valid pictures of the size the page promises', () => {
  const long = decodeTunePath(
    `/t/${encodeURIComponent('Venkatanarasimha Rajuvaripeta and family '.repeat(3).slice(0, 119))}`,
  );
  for (const tune of [wish, long]) {
    const png = renderCardPng(cardFor(tune));
    assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
  }
});

test('the picture is described with its wish and sender, escaped', () => {
  const html = metaHtml({ ...base, from: 'Ram', gift: { title: 'x', message: 'Hi <3' } });
  assert.match(html, /og:image:alt" content="“Hi &lt;3” The flower grown from Priya, from Ram\."/);
});
