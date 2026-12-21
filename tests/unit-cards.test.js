import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CARD_TAG_VARIANTS,
  CARD_TYPE_VARIANTS,
  UNIT_CARD_LIBRARY,
  UNIT_CARD_ORDER,
  UNIT_CARD_SIZE,
  UNIT_CARD_VARIANTS,
  UNIT_CARD_ZOOM,
  drawUnitPlate,
  unitCardMetrics,
  unitCardVariant,
} from '../src/render/unitCards.js';

const VARIANT_IDS = [
  'command',
  'support',
  'recon',
  'armor',
  'militia',
  'breacher',
  'marksman',
  'gunner',
];

const HUMAN_TYPES = {
  vale: 'command',
  rook: 'support',
  harrow: 'recon',
  badger: 'armor',
};

const ASH_TYPES = {
  ash_rifleman: 'militia',
  ash_leader: 'militia',
  ash_breacher: 'breacher',
  ash_marksman: 'marksman',
  ash_gunner: 'gunner',
};

function closeTo(actual, expected, epsilon = 1e-9) {
  assert.ok(
    Math.abs(actual - expected) <= epsilon,
    `expected ${actual} to be within ${epsilon} of ${expected}`,
  );
}

test('unit card library exposes eight distinct designs', () => {
  assert.equal(UNIT_CARD_VARIANTS.length, 8);
  assert.deepEqual(UNIT_CARD_ORDER, VARIANT_IDS);
  assert.deepEqual(
    UNIT_CARD_VARIANTS.map((def) => def.id),
    VARIANT_IDS,
  );
  assert.deepEqual(
    UNIT_CARD_VARIANTS.map((def) => def.index),
    ['01', '02', '03', '04', '05', '06', '07', '08'],
  );

  const outers = new Set();
  const topMarks = new Set();
  const interiors = new Set();
  for (const def of UNIT_CARD_VARIANTS) {
    assert.equal(UNIT_CARD_LIBRARY[def.id], def, `library entry missing for ${def.id}`);
    assert.ok(def.label.length > 0, `${def.id} needs a label`);
    assert.ok(def.zh.length > 0, `${def.id} needs a Chinese label`);
    assert.ok(def.code.length > 0, `${def.id} needs a short code`);
    assert.ok(def.summary.length > 0, `${def.id} needs a design summary`);
    assert.ok(['human', 'ash'].includes(def.family), `${def.id} has an unknown family`);
    assert.ok(['vertical', 'horizontal'].includes(def.outlook), `${def.id} has an unknown outlook`);
    assert.ok(['phosphor', 'cyan', 'amber', 'ember'].includes(def.trim), `${def.id} has an unknown trim`);
    outers.add(def.outer);
    topMarks.add(def.topMark);
    interiors.add(def.interior);
  }

  assert.equal(outers.size, 8, 'each card must have its own outer silhouette');
  assert.equal(topMarks.size, 8, 'each card must have its own top marker');
  assert.equal(interiors.size, 8, 'each card must have its own interior wireframe');
  assert.equal(
    UNIT_CARD_VARIANTS.filter((def) => def.family === 'human').length,
    4,
  );
  assert.equal(UNIT_CARD_VARIANTS.filter((def) => def.family === 'ash').length, 4);
  assert.ok(Object.isFrozen(UNIT_CARD_LIBRARY));
  assert.ok(Object.isFrozen(UNIT_CARD_VARIANTS));
});

test('library keeps the original portrait and landscape footprints', () => {
  assert.deepEqual(UNIT_CARD_SIZE.infantry, { width: 44, height: 52 });
  assert.deepEqual(UNIT_CARD_SIZE.armor, { width: 54, height: 45 });
  for (const id of ['command', 'support', 'recon', 'militia', 'breacher', 'marksman', 'gunner']) {
    assert.equal(UNIT_CARD_LIBRARY[id].outlook, 'vertical');
  }
  assert.equal(UNIT_CARD_LIBRARY.armor.outlook, 'horizontal');
  assert.ok(UNIT_CARD_ZOOM.min > 0 && UNIT_CARD_ZOOM.max > UNIT_CARD_ZOOM.min);
});

test('maps every human squad type to its own card', () => {
  for (const [typeId, expected] of Object.entries(HUMAN_TYPES)) {
    assert.equal(unitCardVariant({ typeId, side: 'player' }), expected);
    assert.equal(
      unitCardVariant({
        typeId,
        side: 'player',
        faction: { id: 'concord', color: '#9bffc9', rgb: '155, 255, 201' },
      }),
      expected,
    );
    assert.equal(CARD_TYPE_VARIANTS[typeId], expected);
  }
});

test('maps every ash squad type to its own card', () => {
  for (const [typeId, expected] of Object.entries(ASH_TYPES)) {
    assert.equal(unitCardVariant({ typeId, side: 'enemy' }), expected);
    assert.equal(
      unitCardVariant({
        typeId,
        side: 'enemy',
        faction: { id: 'ashfront', color: '#ff8a6b', rgb: '255, 138, 107' },
      }),
      expected,
    );
    assert.equal(CARD_TYPE_VARIANTS[typeId], expected);
  }
});

test('known squad tags resolve cards when type data is sparse', () => {
  assert.deepEqual(CARD_TAG_VARIANTS, {
    'H-01': 'command',
    'H-02': 'support',
    'H-03': 'recon',
    'H-04': 'armor',
  });
  assert.equal(unitCardVariant({ tag: 'H-01', side: 'player' }), 'command');
  assert.equal(unitCardVariant({ tag: 'H-02', side: 'player' }), 'support');
  assert.equal(unitCardVariant({ tag: 'H-03', side: 'player' }), 'recon');
  assert.equal(unitCardVariant({ tag: 'H-04', side: 'player' }), 'armor');
  assert.equal(unitCardVariant({ tag: 'h-03', side: 'player' }), 'recon');
});

test('falls back through kind, corps and side', () => {
  assert.equal(unitCardVariant(null), 'command');
  // No side/faction means "unaligned hostile" by default — the ash rifle card.
  assert.equal(unitCardVariant({}), 'militia');
  assert.equal(unitCardVariant({ side: 'enemy' }), 'militia');
  assert.equal(unitCardVariant({ side: 'enemy', corps: 'assault' }), 'militia');
  assert.equal(unitCardVariant({ side: 'enemy', corps: 'backup' }), 'militia');
  assert.equal(unitCardVariant({ side: 'enemy', corps: 'support' }), 'gunner');
  assert.equal(unitCardVariant({ side: 'enemy', corps: 'recon' }), 'marksman');
  assert.equal(unitCardVariant({ side: 'player', corps: 'support' }), 'support');
  assert.equal(unitCardVariant({ side: 'player', corps: 'unknown' }), 'command');
  assert.equal(unitCardVariant({ side: 'enemy', kind: 'armor' }), 'armor');
  assert.equal(unitCardVariant({ kind: 'armor', vehicle: true }), 'armor');
  assert.equal(
    unitCardVariant({ side: 'enemy', typeId: 'unknown_type', corps: 'support' }),
    'gunner',
  );
  assert.equal(
    unitCardVariant({ side: 'player', faction: { id: 'concord' }, corps: 'recon' }),
    'recon',
  );
});

test('metrics preserve the original plate and hit-box geometry', () => {
  const base = { x: 120, y: 200 };
  const command = unitCardMetrics({ typeId: 'vale', side: 'player' }, base, 1);
  assert.equal(command.variant, 'command');
  assert.equal(command.outlook, 'vertical');
  assert.equal(command.scale, 1);
  assert.equal(command.width, 44);
  assert.equal(command.height, 52);
  assert.equal(command.left, 98);
  assert.equal(command.top, 145);
  assert.equal(command.bottom, 197);
  assert.deepEqual(command.hitBox, { x: 93, y: 138, w: 54, h: 68 });

  const armor = unitCardMetrics({ typeId: 'badger', side: 'player' }, base, 1);
  assert.equal(armor.variant, 'armor');
  assert.equal(armor.outlook, 'horizontal');
  assert.equal(armor.width, 54);
  assert.equal(armor.height, 45);
  assert.equal(armor.left, 93);
  assert.equal(armor.top, 152);
  assert.deepEqual(armor.hitBox, {
    x: 88,
    y: 145,
    w: 64,
    h: 61,
  });
});

test('metrics scale the whole card and clamp the zoom range', () => {
  const base = { x: 0, y: 0 };
  const up = unitCardMetrics({ typeId: 'vale' }, base, 1.3);
  closeTo(up.scale, 1.3);
  closeTo(up.width, 44 * 1.3);
  closeTo(up.height, 52 * 1.3);

  const max = unitCardMetrics({ typeId: 'vale' }, base, 2);
  closeTo(max.scale, UNIT_CARD_ZOOM.max);
  closeTo(max.width, 44 * UNIT_CARD_ZOOM.max);
  assert.deepEqual(max.hitBox, {
    x: (44 * UNIT_CARD_ZOOM.max) / -2 - 5 * UNIT_CARD_ZOOM.max,
    y: -(52 * UNIT_CARD_ZOOM.max) - 3 * UNIT_CARD_ZOOM.max - 7 * UNIT_CARD_ZOOM.max,
    w: 44 * UNIT_CARD_ZOOM.max + 10 * UNIT_CARD_ZOOM.max,
    h: 52 * UNIT_CARD_ZOOM.max + 16 * UNIT_CARD_ZOOM.max,
  });

  const min = unitCardMetrics({ typeId: 'vale' }, base, 0.1);
  closeTo(min.scale, UNIT_CARD_ZOOM.min);
  closeTo(min.width, 44 * UNIT_CARD_ZOOM.min);

  const fallback = unitCardMetrics({ typeId: 'vale' }, base, Number.NaN);
  closeTo(fallback.scale, 1);
});

test('drawUnitPlate is a safe library entry point', () => {
  assert.equal(typeof drawUnitPlate, 'function');
  assert.equal(drawUnitPlate(null, { typeId: 'vale' }, { x: 0, y: 0 }, 0), null);
  assert.equal(drawUnitPlate({}, null, { x: 0, y: 0 }, 0), null);
});