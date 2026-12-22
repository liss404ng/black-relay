/**
 * Weapon-specific attack FX profile.
 *
 * Pure data: `resolveWeaponFx(profile)` turns a battle attack profile into a
 * description of how the shot should look. The renderer and the app both consume
 * it, and tests can assert on it without a canvas.
 */

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/**
 * Per-family presentation values. `dust` is a multiplicative scale (1 = a rifle
 * kicking a little grit off the target), `smoke` is the tracer smoke amount and
 * `width` is the core tracer line width in screen pixels at zoom 1.
 */
const CATEGORY_FX = {
  rifle: {
    label: '步枪',
    width: 1.8,
    smoke: 0.35,
    dust: 0.7,
    shake: 4,
    shakeDuration: 210,
    duration: 420,
    stagger: 30,
    spread: 6,
    fromSpread: 2,
    heavy: false,
    impactScale: 1,
    muzzleCount: 1,
    muzzleStagger: 0,
    dustCount: 9,
    dustScale: 0.8,
    dustColor: '#cfd3c6',
    dustLife: 520,
    residue: 0,
    residueLife: 0,
  },
  marksman: {
    label: '精确步枪',
    width: 2.1,
    smoke: 0.3,
    dust: 0.95,
    shake: 4,
    shakeDuration: 220,
    duration: 460,
    stagger: 0,
    spread: 3,
    fromSpread: 1.5,
    heavy: false,
    impactScale: 1.1,
    muzzleCount: 1,
    muzzleStagger: 0,
    dustCount: 10,
    dustScale: 0.95,
    dustColor: '#d7dbce',
    dustLife: 560,
    residue: 0.15,
    residueLife: 620,
  },
  lmg: {
    label: '轻机枪',
    width: 2.6,
    smoke: 0.85,
    dust: 1.25,
    shake: 6,
    shakeDuration: 280,
    duration: 460,
    stagger: 42,
    spread: 9,
    fromSpread: 3,
    heavy: false,
    impactScale: 1.25,
    muzzleCount: 2,
    muzzleStagger: 45,
    dustCount: 16,
    dustScale: 1.35,
    dustColor: '#c9cbbb',
    dustLife: 700,
    residue: 0.45,
    residueLife: 850,
  },
  autocannon: {
    label: '机炮',
    width: 5.2,
    smoke: 1.15,
    dust: 2.1,
    shake: 10,
    shakeDuration: 380,
    duration: 540,
    stagger: 70,
    spread: 13,
    fromSpread: 4,
    heavy: true,
    impactScale: 1.9,
    muzzleCount: 2,
    muzzleStagger: 55,
    dustCount: 28,
    dustScale: 2.2,
    dustColor: '#b9b2a1',
    dustLife: 980,
    residue: 1,
    residueLife: 1200,
  },
  shotgun: {
    label: '霰弹枪',
    width: 1.6,
    smoke: 0.55,
    dust: 1.6,
    shake: 6,
    shakeDuration: 260,
    duration: 320,
    stagger: 22,
    spread: 16,
    fromSpread: 5,
    heavy: true,
    impactScale: 1.45,
    muzzleCount: 1,
    muzzleStagger: 0,
    dustCount: 20,
    dustScale: 1.6,
    dustColor: '#c6c0ab',
    dustLife: 760,
    residue: 0.5,
    residueLife: 800,
  },
};

const CATEGORY_PATTERNS = [
  [/霰弹|散弹|shotgun|buckshot|\b12\s*ga|r-?4|breacher/i, 'shotgun'],
  [/机炮|机关炮|自动炮|autocannon|\bcannon\b|\bgau-?\d|k-?20|bulwark|25\s*mm|30\s*mm/i, 'autocannon'],
  [/精确|狙击|marksman|sniper|\bdmr\b|k-?11|longbow|r-?8|vulture/i, 'marksman'],
  [/机枪|machine\s*gun|\blmg\b|\bgpmg\b|\bsaw\b|\bmg\d|k-?9|anvil|r-?6|grinder/i, 'lmg'],
  [/突击|卡宾|步枪|rifle|carbine|k-?4|shrike|r-?12|cinder|r-?5|wasp/i, 'rifle'],
];

function guessFromStats(weapon) {
  const range = Number(weapon?.range) || 0;
  const damage = Number(weapon?.damage) || 0;
  const magSize = Number(weapon?.magSize) || 0;
  const suppress = Number(weapon?.suppress) || 0;
  // Only reachable when the content data has no recognisable name or class.
  if (range > 0 && range <= 3 && damage >= 6) return 'shotgun';
  if (damage >= 8 && range >= 8 && magSize > 0 && magSize <= 20) {
    return 'autocannon';
  }
  if (damage >= 7 && range >= 8 && magSize > 0 && magSize <= 24) {
    return 'marksman';
  }
  if (magSize >= 35 || suppress >= 2) return 'lmg';
  return 'rifle';
}

/** Classify a weapon definition (or a whole attack profile) into a FX family. */
export function classifyWeapon(profileOrWeapon) {
  const weapon = profileOrWeapon?.weapon ?? profileOrWeapon ?? null;
  if (!weapon) return 'rifle';
  const haystack = [weapon.class, weapon.name, weapon.code, weapon.family]
    .filter(Boolean)
    .join(' ');
  for (const [pattern, category] of CATEGORY_PATTERNS) {
    if (pattern.test(haystack)) return category;
  }
  return guessFromStats(weapon);
}

function tracersFor(category, rounds) {
  switch (category) {
    case 'rifle':
      return rounds <= 1 ? 1 : clamp(rounds, 2, 3);
    case 'marksman':
      return 1;
    case 'lmg':
      return rounds <= 1 ? 1 : clamp(rounds, 2, 4);
    case 'autocannon':
      return rounds <= 1 ? 1 : 2;
    case 'shotgun':
      // A shotgun throws a pellet cluster, so a single shell still gets
      // several short trails. Never more than the cluster size.
      return clamp(4 + rounds, 4, 5);
    default:
      return 1;
  }
}

/**
 * Turn an attack profile into a presentation description.
 *
 * @param {object|null|undefined} profile battle attack profile, possibly null.
 * @returns {{
 *   category: string, label: string, rounds: number, tracers: number,
 *   width: number, smoke: number, dust: number, shake: number,
 *   shakeDuration: number, duration: number, stagger: number, spread: number,
 *   fromSpread: number, heavy: boolean, impactScale: number,
 *   muzzleCount: number, muzzleStagger: number, dustCount: number,
 *   dustScale: number, dustColor: string, dustLife: number,
 *   residue: number, residueLife: number
 * }}
 */
export function resolveWeaponFx(profile) {
  const category = classifyWeapon(profile);
  const base = CATEGORY_FX[category] ?? CATEGORY_FX.rifle;
  const rounds = clamp(Math.round(Number(profile?.rounds) || 1), 1, 12);
  return {
    category,
    label: base.label,
    rounds,
    tracers: tracersFor(category, rounds),
    width: base.width,
    smoke: base.smoke,
    dust: base.dust,
    shake: base.shake,
    shakeDuration: base.shakeDuration,
    duration: base.duration,
    stagger: base.stagger,
    spread: base.spread,
    fromSpread: base.fromSpread,
    heavy: base.heavy,
    impactScale: base.impactScale,
    muzzleCount: base.muzzleCount,
    muzzleStagger: base.muzzleStagger,
    dustCount: base.dustCount,
    dustScale: base.dustScale,
    dustColor: base.dustColor,
    dustLife: base.dustLife,
    residue: base.residue,
    residueLife: base.residueLife,
  };
}

const hash = (index, salt = 0) => {
  const value = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;
  return value - Math.floor(value);
};

/**
 * Deterministic offsets for each tracer so a burst does not draw every round on
 * the exact same line. Offsets are screen pixels at zoom 1; callers scale them
 * with `renderer.zoom`.
 */
export function tracerLayout(fx) {
  const count = clamp(Math.round(Number(fx?.tracers) || 1), 1, 9);
  const spread = Math.max(0, Number(fx?.spread) || 0);
  const fromSpread = Math.max(0, Number(fx?.fromSpread) || 0);
  const stagger = Math.max(0, Number(fx?.stagger) || 0);
  const duration = Math.max(80, Number(fx?.duration) || 420);
  const width = Math.max(0.6, Number(fx?.width) || 1);
  const heavy = Boolean(fx?.heavy);
  return Array.from({ length: count }, (_, index) => {
    const angle = hash(index + 1, 1) * Math.PI * 2;
    const radius =
      count === 1 ? 0 : spread * (0.35 + 0.65 * hash(index + 1, 2));
    const fromAngle = hash(index + 1, 3) * Math.PI * 2;
    const fromRadius =
      count === 1 ? 0 : fromSpread * (0.3 + 0.7 * hash(index + 1, 4));
    return {
      index,
      delay: Math.round(index * stagger),
      fromJitter: {
        x: Math.cos(fromAngle) * fromRadius + 0,
        y: Math.sin(fromAngle) * fromRadius * 0.6 + 0,
      },
      toJitter: {
        x: Math.cos(angle) * radius + 0,
        y: Math.sin(angle) * radius * 0.62 + 0,
      },
      width: width * (0.9 + 0.18 * hash(index + 1, 5)),
      duration: Math.round(duration * (0.92 + 0.16 * hash(index + 1, 6))),
      heavy,
    };
  });
}

export { CATEGORY_FX };
