/**
 * BLACK RELAY // WEAPON MARKS
 * Reusable two-tone weapon icon library.
 *
 * Every mark is a self-contained SVG fragment drawn on a 96 x 48 grid:
 *   - the silhouette is filled with `currentColor` (inherits the surrounding ink)
 *   - exactly one accent colour is exposed as `--weapon-accent`
 *
 * Usage:
 *   import { weaponIcon, weaponIconFor, WEAPON_LIBRARY } from './weapons.js';
 *   weaponIcon('k4-shrike');                  // decorative inline SVG
 *   weaponIconFor(unit.weapon, 'big');        // resolves by weapon.icon / name / code
 *   weaponIcon('r6-grinder', '', { labelled: true }); // accessible role="img"
 */

import { WEAPON_ART as CONCORD_ART } from './weaponArtPlayer.js';
import { WEAPON_ART as ASHFRONT_ART } from './weaponArtHostile.js';
import { WEAPON_ART as BROOD_ART } from './weaponArtBio.js';

export const WEAPON_FAMILIES = Object.freeze({
  concord: Object.freeze({
    id: 'concord',
    label: '协约',
    en: 'CONCORD',
    accent: '#ffd27d',
    note: '太阳系协约 // 制式动能武器',
  }),
  ashfront: Object.freeze({
    id: 'ashfront',
    label: '灰烬阵线',
    en: 'ASHFRONT',
    accent: '#ffd27d',
    note: '灰烬阵线 // 城市民兵与旧时代库存',
  }),
  brood: Object.freeze({
    id: 'brood',
    label: '裂隙虫群',
    en: 'BROOD',
    accent: '#ff8a6b',
    note: '裂隙虫群 // 生物质武器与巢群器官',
  }),
  unknown: Object.freeze({
    id: 'unknown',
    label: '未识别',
    en: 'UNKNOWN',
    accent: '#ffd27d',
    note: '未登记武器 // 通用占位标记',
  }),
});

const ART = Object.freeze({
  ...CONCORD_ART,
  ...ASHFRONT_ART,
  ...BROOD_ART,
});

/**
 * Order is intentional: Concord, Ashfront, Brood. `index` is the printed
 * catalogue number (01..13) used by the gallery and field manuals.
 */
const SPECS = [
  {
    id: 'k4-shrike',
    name: 'K-4 SHRIKE',
    cn: '卡宾枪',
    code: 'K-4 // 6.2×40',
    class: '突击步枪',
    family: 'concord',
    aliases: ['k4-shrike', 'k-4 shrike', 'shrike', 'k4', 'k-4 伯劳', '伯劳卡宾枪'],
  },
  {
    id: 'k9-anvil',
    name: 'K-9 ANVIL',
    cn: '轻机枪',
    code: 'K-9 // 6.2×48',
    class: '轻机枪',
    family: 'concord',
    aliases: ['k9-anvil', 'k-9 anvil', 'anvil', 'k9', 'k-9 铁砧', '铁砧轻机枪'],
  },
  {
    id: 'k11-longbow',
    name: 'K-11 LONGBOW',
    cn: '精确步枪',
    code: 'K-11 // 7.8×54',
    class: '精确步枪',
    family: 'concord',
    aliases: ['k11-longbow', 'k-11 longbow', 'longbow', 'k11', 'k-11 长弓', '长弓精确步枪'],
  },
  {
    id: 'k20-bulwark',
    name: 'K-20 BULWARK',
    cn: '25mm 机炮',
    code: 'K-20 // 25×130',
    class: '轻装甲机炮',
    family: 'concord',
    aliases: ['k20-bulwark', 'k-20 bulwark', 'bulwark', 'k20', 'k-20 壁垒', '壁垒机炮'],
  },
  {
    id: 'r12-cinder',
    name: 'R-12 CINDER',
    cn: '突击步枪',
    code: 'R-12 // 7.0×42',
    class: '突击步枪',
    family: 'ashfront',
    aliases: ['r12-cinder', 'r-12 cinder', 'cinder', 'r12', 'r-12 余烬', '余烬突击步枪'],
  },
  {
    id: 'r6-grinder',
    name: 'R-6 GRINDER',
    cn: '通用机枪',
    code: 'R-6 // 7.0×54R',
    class: '通用机枪',
    family: 'ashfront',
    aliases: ['r6-grinder', 'r-6 grinder', 'grinder', 'r6', 'r-6 碾磨者', '碾磨者机枪'],
  },
  {
    id: 'r4-breacher',
    name: 'R-4 BREACHER',
    cn: '霰弹枪',
    code: 'R-4 // 12 GA',
    class: '战斗霰弹枪',
    family: 'ashfront',
    aliases: ['r4-breacher', 'r-4 breacher', 'breacher', 'r4', 'r-4 破门者', '破门者霰弹枪'],
  },
  {
    id: 'r8-vulture',
    name: 'R-8 VULTURE',
    cn: '精确步枪',
    code: 'R-8 // 7.0×54R',
    class: '精确步枪',
    family: 'ashfront',
    aliases: ['r8-vulture', 'r-8 vulture', 'vulture', 'r8', 'r-8 秃鹫', '秃鹫精确步枪'],
  },
  {
    id: 'r5-wasp',
    name: 'R-5 WASP',
    cn: '短卡宾枪',
    code: 'R-5 // 6.2×38',
    class: '突击步枪',
    family: 'ashfront',
    aliases: ['r5-wasp', 'r-5 wasp', 'wasp', 'r5', 'r-5 黄蜂', '黄蜂短卡宾枪'],
  },
  {
    id: 'bone-claws',
    name: '骨质裂爪',
    cn: 'CHITIN CLAWS',
    code: 'CHITIN CLAWS',
    class: '生物武器',
    family: 'brood',
    aliases: ['chitin claws', 'chitin', 'claw', '裂爪', '骨质裂爪'],
  },
  {
    id: 'larval-fangs',
    name: '幼体尖牙',
    cn: 'LARVAL TEETH',
    code: 'LARVAL TEETH',
    class: '生物武器',
    family: 'brood',
    aliases: ['larval teeth', 'larval', 'teeth', '尖牙', '幼体尖牙'],
  },
  {
    id: 'spore-siphon',
    name: '孢酸喷管',
    cn: 'SPORE SPIT',
    code: 'SPORE SPIT',
    class: '生物武器',
    family: 'brood',
    aliases: ['spore spit', 'spore', 'acid', '酸液', '孢酸喷管'],
  },
  {
    id: 'deep-space-beacon',
    name: '深空广播阵列',
    cn: 'DEEP-SPACE BEACON',
    code: 'DEEP-SPACE BEACON',
    class: '生物武器',
    family: 'brood',
    aliases: ['deep-space beacon', 'beacon', 'psionic', '信标', '深空广播阵列'],
  },
];

const normalizeKey = (value) =>
  String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');

const escapeAttr = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

/** Generic fallback mark for unregistered weapons. Never part of the 13. */
export const WEAPON_FALLBACK_ID = 'unknown';
export const WEAPON_FALLBACK = Object.freeze({
  id: WEAPON_FALLBACK_ID,
  index: 0,
  name: 'UNIDENTIFIED',
  cn: '未识别武器',
  code: 'NO PROFILE',
  class: '未知',
  family: 'unknown',
  accent: WEAPON_FAMILIES.unknown.accent,
  aliases: Object.freeze([]),
  body: [
    '<path d="M6 24h58l6-5h18v5h4v6h-4v3H72l-6-3H52l-4 8h-9l3-8H6z" fill="currentColor"/>',
    '<rect x="24" y="30" width="9" height="9" fill="currentColor"/>',
    '<circle cx="82" cy="26" r="2.5" fill="var(--weapon-accent)"/>',
  ].join(''),
});

/** Build the frozen catalogue from the three art modules. */
export const WEAPON_LIBRARY = Object.freeze(
  Object.fromEntries(
    SPECS.map((spec, position) => {
      const art = ART[spec.id];
      if (!art || typeof art.body !== 'string' || !art.body.trim()) {
        throw new Error(`[weapons] missing weapon art for "${spec.id}"`);
      }
      const accent = art.accent || WEAPON_FAMILIES[spec.family].accent;
      return [
        spec.id,
        Object.freeze({
          ...spec,
          aliases: Object.freeze([...spec.aliases]),
          index: position + 1,
          accent,
          body: art.body,
        }),
      ];
    }),
  ),
);

export const WEAPON_ICON_IDS = Object.freeze(Object.keys(WEAPON_LIBRARY));

const ALIAS_INDEX = (() => {
  const index = new Map();
  for (const entry of Object.values(WEAPON_LIBRARY)) {
    for (const key of [entry.id, entry.name, entry.cn, entry.code, ...entry.aliases]) {
      const normalized = normalizeKey(key);
      if (normalized && !index.has(normalized)) index.set(normalized, entry.id);
    }
  }
  return index;
})();

/** Return the catalogue entry for an id, or the fallback entry. */
export function weaponIconMeta(id) {
  return WEAPON_LIBRARY[id] ?? WEAPON_FALLBACK;
}

/**
 * Resolve a weapon id from a string alias, a weapon object, a unit, or a unit
 * type. Explicit `weapon.icon` wins; then id / name / code / type aliases.
 * Returns null when nothing matches so callers can choose their own fallback.
 */
export function resolveWeaponIconId(input) {
  if (input == null) return null;
  if (typeof input === 'string') {
    return ALIAS_INDEX.get(normalizeKey(input)) ?? null;
  }
  if (typeof input !== 'object') return null;
  const weapon = input.weapon ?? input.type?.weapon ?? input;
  if (!weapon || typeof weapon !== 'object') return null;
  if (typeof weapon.icon === 'string' && WEAPON_LIBRARY[weapon.icon]) {
    return weapon.icon;
  }
  for (const candidate of [weapon.id, weapon.name, weapon.code, weapon.type]) {
    if (typeof candidate !== 'string') continue;
    const resolved = ALIAS_INDEX.get(normalizeKey(candidate));
    if (resolved) return resolved;
  }
  return null;
}

/**
 * Render a weapon mark as an inline SVG string.
 * @param {string} id catalogue id
 * @param {string} [className] extra classes appended after `.weapon-icon`
 * @param {{ labelled?: boolean }} [options] labelled=true exposes role="img"
 */
export function weaponIcon(id, className = '', options = {}) {
  const entry = weaponIconMeta(id);
  const classes = ['weapon-icon', `weapon-icon--${entry.id}`, className]
    .filter(Boolean)
    .join(' ');
  const labelled = Boolean(options?.labelled);
  const a11y = labelled
    ? `role="img" aria-label="${escapeAttr(`${entry.name} ${entry.cn} 武器图标`)}"`
    : 'aria-hidden="true"';
  return `<svg class="${escapeAttr(classes)}" viewBox="0 0 96 48" width="96" height="48" fill="none" style="--weapon-accent:${escapeAttr(entry.accent)}" data-weapon-icon="${escapeAttr(entry.id)}" ${a11y} focusable="false">${entry.body}</svg>`;
}

/** Resolve any weapon / unit / alias and render its mark (fallback if unknown). */
export function weaponIconFor(input, className = '', options = {}) {
  return weaponIcon(resolveWeaponIconId(input) ?? WEAPON_FALLBACK_ID, className, options);
}

/** Hydrate `[data-weapon-icon-slot="<id>"]` placeholders inside a root node. */
export function hydrateWeaponIcons(root = document) {
  if (!root?.querySelectorAll) return 0;
  let count = 0;
  for (const slot of root.querySelectorAll('[data-weapon-icon-slot]')) {
    const id = slot.getAttribute('data-weapon-icon-slot');
    const className = slot.getAttribute('data-weapon-icon-class') ?? '';
    slot.innerHTML = weaponIcon(id, className);
    slot.removeAttribute('data-weapon-icon-slot');
    count += 1;
  }
  return count;
}
