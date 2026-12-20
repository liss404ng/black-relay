import test from 'node:test';
import assert from 'node:assert/strict';
import { portraitFor, portraitMarkup } from '../src/content/portraits.js';

const player = (typeId, tag, name = '特遣队员') => ({
  side: 'player',
  tag,
  name,
  type: { id: typeId },
  faction: { color: '#b9d7a8' },
});

test('known human squad members resolve to local portrait assets', () => {
  const vale = portraitFor(player('vale', 'H-01', '凯恩'));
  const rook = portraitFor(player('rook', 'H-02', '罗克'));
  const harrow = portraitFor(player('harrow', 'H-03', '哈罗'));
  const badger = portraitFor(player('badger', 'H-04', '诺克斯'));

  assert.match(vale.src, /^\.\/assets\/portraits\/vale-kane\.jpg$/);
  assert.match(rook.src, /^\.\/assets\/portraits\/rook\.svg$/);
  assert.match(harrow.src, /^\.\/assets\/portraits\/harrow\.svg$/);
  assert.match(badger.src, /^\.\/assets\/portraits\/badger\.svg$/);
  assert.equal(vale.status, 'VERIFIED');
  assert.equal(rook.status, 'MASKED');
  assert.equal(badger.status, 'CREW');
});

test('portrait markup uses the requested variants and escapes unit labels', () => {
  const unit = player('vale', 'H-01', '凯恩');
  const hero = portraitMarkup(unit, 'hero');
  const mini = portraitMarkup(unit, 'mini');

  assert.match(hero, /portrait--hero/);
  assert.match(hero, /portrait-caption/);
  assert.match(hero, /<img src="\.\/assets\/portraits\/vale-kane\.jpg"/);
  assert.doesNotMatch(mini, /portrait-caption/);

  const unlisted = player('future-recruit', 'H-99', '<script>');
  const fallback = portraitMarkup(unlisted, 'mini');
  assert.match(fallback, /NO ID/);
  assert.doesNotMatch(fallback, /<script>/);
});

test('unknown human units fall back to a monogram instead of a broken image', () => {
  const html = portraitMarkup(player('future-recruit', 'H-99', '新兵'), 'mini');
  assert.match(html, /portrait-fallback/);
  assert.match(html, /NO ID/);
  assert.doesNotMatch(html, /<img/);
});

test('hostile units keep the faction glyph instead of a personnel portrait', () => {
  const hostile = {
    side: 'enemy',
    tag: 'B-01',
    name: '裂爪兽',
    type: { id: 'riftclaw' },
    faction: { color: '#e06b62' },
  };
  assert.equal(portraitFor(hostile), null);
  assert.equal(portraitMarkup(hostile, 'pop'), '');
});
