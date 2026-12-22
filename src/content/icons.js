/**
 * FIELD MARKS / VOL.1
 * A ten-piece stencil language: solid geometry, cut-out negative space,
 * calibration ticks and catalog codes. Drawn on a 32-unit grid so the
 * marks stay legible at HUD sizes as well as on the intel board.
 */

const MARKS = {
  command: `
    <path d="M16 2 22.2 8.2 16 14.4 9.8 8.2Z"/>
    <path d="M8 15.4 14.2 21.6 8 27.8 1.8 21.6Z"/>
    <path d="M24 15.4 30.2 21.6 24 27.8 17.8 21.6Z"/>
    <path d="M14.8 29.4h2.4v2.2h-2.4zM10.9 29.4h1.7v1.5h-1.7z"/>`,

  strike: `
    <path fill-rule="evenodd" d="M2 12h13V3l15 13-15 13v-9H2Zm6 2h8v4H8Z"/>
    <path d="M2 5h5v2H2zM2 25h5v2H2z"/>`,

  armor: `
    <path fill-rule="evenodd" d="M16 2 28 7v10L16 30 4 17V7Zm0 7-7 3v4l7 7 7-7v-4Z"/>
    <path d="M8 12h2v2H8zM22 12h2v2h-2z"/>`,

  optics: `
    <path fill-rule="evenodd" d="M16 2.5a13.5 13.5 0 1 1 0 27 13.5 13.5 0 0 1 0-27Zm0 3.2a10.3 10.3 0 1 0 0 20.6 10.3 10.3 0 0 0 0-20.6Z"/>
    <circle cx="16" cy="16" r="3.2"/>
    <path d="M14.4 0h3.2v4h-3.2zM14.4 28h3.2v4h-3.2zM0 14.4h4v3.2H0zM28 14.4h4v3.2h-4z"/>`,

  relay: `
    <path fill-rule="evenodd" d="M16 2.2a13.8 13.8 0 1 1 0 27.6 13.8 13.8 0 0 1 0-27.6Zm0 3.4a10.4 10.4 0 1 0 0 20.8 10.4 10.4 0 0 0 0-20.8Z"/>
    <path d="M14.5 2h3v7h-3zM14.5 23h3v7h-3zM2 14.5h7v3H2zM23 14.5h7v3h-7z"/>
    <circle cx="16" cy="16" r="3.1"/>
    <path d="M5.2 5.2h2.6v2.6H5.2zM24.2 5.2h2.6v2.6h-2.6zM5.2 24.2h2.6v2.6H5.2zM24.2 24.2h2.6v2.6h-2.6z"/>`,

  barrage: `
    <path d="M2 8 16 2l14 6-5 4-9-4-9 4z"/>
    <path d="M5 15 16 10l11 5-5 4-6-3-6 3z"/>
    <path d="M8 22 16 18l8 4-5 4-3-2-3 2z"/>`,

  reload: `
    <path fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="square" d="M27.5 16a11.5 11.5 0 0 1-19.6 8.1"/>
    <path fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="square" d="M4.5 16A11.5 11.5 0 0 1 24.1 7.9"/>
    <path d="M24 1l8 8-10 1zM8 31l-8-8 10-1z"/>`,

  verify: `
    <path d="M2 17.4 8.4 11l7.1 7.1L26.2 4l3.8 3.8L15.5 30z"/>
    <path d="M2 6h4v2H2zM26 26h4v2h-4z"/>`,

  navigate: `
    <path d="M16 1.5 22.5 9h-4.4v5h-4.2V9H9.5z"/>
    <path d="M16 30.5 9.5 23h4.4v-5h4.2v5h4.4z"/>
    <path d="M1.5 16 9 9.5v4.4h5v4.2H9v4.4z"/>
    <path d="M30.5 16 23 22.5v-4.4h-5v-4.2h5V9.5z"/>`,

  cancel: `
    <path fill-rule="evenodd" d="M4 4h24v24H4Zm3.5 3.5L16 16l8.5-8.5L27 10l-8.5 8.5L27 27l-2.5 2.5L16 21l-8.5 8.5L5 27l8.5-8.5L5 10Z"/>`,

  // Auxiliary mark: not part of the ten-piece catalog, but the top bar
  // needs a speaker that cannot be mistaken for the relay/help mark.
  audio: `
    <path d="M2 11h7l8-7v24l-8-7H2z"/>
    <path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="square" d="M20 11a6 6 0 0 1 0 10M24 7a9 9 0 0 1 0 18"/>`,

  // Auxiliary map controls: a bold plus/minus inside corner brackets reads
  // at 16px, where a badge on top of the navigate mark disappeared.
  zoom_in: `
    <path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="square" d="M2 10V2h8M22 2h8v8M30 22v8h-8M10 30H2v-8"/>
    <path d="M14 9h4v5h5v4h-5v5h-4v-5H9v-4h5z"/>`,

  zoom_out: `
    <path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="square" d="M2 10V2h8M22 2h8v8M30 22v8h-8M10 30H2v-8"/>
    <path d="M9 14h14v4H9z"/>`,

  // View rotation controls: a clipped orbit arrow, not a reload loop.
  rotate_left: `
    <path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="square" d="M26.5 18a10.5 10.5 0 1 1-3.1-8.3"/>
    <path d="M22 2.5 30 9l-9 2.2z"/>`,

  rotate_right: `
    <path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="square" d="M5.5 18a10.5 10.5 0 1 0 3.1-8.3"/>
    <path d="M10 2.5 2 9l9 2.2z"/>`,
};

// ROLE MARKS / VOL.1 — the personnel and bioform counterpart to FIELD MARKS.
// These are deliberately a separate namespace: roleIcon('brood') and
// icon('brood') render different marks (class vs. suppression).
const ROLE_MARKS = {
  assault: `
    <path fill-rule="evenodd" d="M2 8 8 2l22 22-6 6zM30 8 24 2 2 24l6 6z"/>`,

  support: `
    <path d="M4 13h6v14H4zM13 10h6v17h-6zM22 13h6v14h-6z"/>
    <path d="M7 13V8l3-5 3 5v5zM16 10V4l3-3 3 3v6zM25 13V8l3-5 3 5v5z"/>
    <path d="M2 27h28v3H2z"/>`,

  recon: `
    <path fill-rule="evenodd" d="M16 8l11 9-11 9L5 17Zm0 4.5 6.5 4.5-6.5 4.5L9.5 17Z"/>
    <path d="M14 1h4v8h-4zM7 4h4v3H7zM21 4h4v3h-4z"/>`,

  armor: `
    <path d="M10 6h12v6H10zM20 8h10v4H20z"/>
    <path fill-rule="evenodd" d="M3 14h18l8 5v6H3Zm5 6a4 4 0 1 0 8 0 4 4 0 0 0-8 0Zm12 0a2.8 2.8 0 1 0 5.6 0 2.8 2.8 0 0 0-5.6 0Z"/>`,

  brood: `
    <path fill-rule="evenodd" d="M16 3l9 8-9 8-9-8Zm0 5-4 3.5 4 3.5 4-3.5Z"/>
    <path d="M7 18l5 9-3 3-6-10zM25 18l-5 9 3 3 6-10z"/>
    <path d="M14 1h4v5h-4z"/>`,

  spitter: `
    <path fill-rule="evenodd" d="M16 4c-6 0-10 5-10 10 0 4 2 8 6 10l4 5 4-5c4-2 6-6 6-10 0-5-4-10-10-10Zm-2 6h4v10h-4Z"/>
    <path d="M6 9 2 5l1 6zM26 9l4-4-1 6zM2 20l4-1-2 5zM30 20l-4-1 2 5z"/>`,

  spawn: `
    <path d="M4 10h7l6 6-6 6H4l5-6z"/>
    <path d="M18 12h5v8h-5zM24 10h4v12h-4zM29 13h2v6h-2z"/>`,

  beacon: `
    <path d="M11 29h10l-1-19h-8zM14 4h4v7h-4z"/>
    <path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="square" d="M7 10a10 10 0 0 1 18 0M2 15a16 16 0 0 1 28 0"/>`,
};

const SPECS = [
  { id: 'command', index: '01', code: 'CMD/TRI', name: 'TRIAD COMMAND', cn: '编队' },
  { id: 'strike', index: '02', code: 'STK/07', name: 'STRIKE VECTOR', cn: '突击' },
  { id: 'armor', index: '03', code: 'ARM/04', name: 'AEGIS PLATE', cn: '装甲' },
  { id: 'optics', index: '04', code: 'OPT/12', name: 'OPTIC LOCK', cn: '索敌' },
  { id: 'relay', index: '05', code: 'RLY/09', name: 'ORBITAL RELAY', cn: '中继' },
  { id: 'barrage', index: '06', code: 'BRG/03', name: 'BARRAGE STACK', cn: '压制' },
  { id: 'reload', index: '07', code: 'CYC/02', name: 'CYCLIC FEED', cn: '装填' },
  { id: 'verify', index: '08', code: 'VRF/01', name: 'VERIFY MARK', cn: '确认' },
  { id: 'navigate', index: '09', code: 'NAV/16', name: 'VECTOR NAV', cn: '机动' },
  { id: 'cancel', index: '10', code: 'CXL/00', name: 'VOID PLATE', cn: '关闭' },
];

const ROLE_SPECS = [
  { id: 'assault', index: '01', code: 'ASL/01', name: 'ASSAULT', cn: '突击', force: 'CONCORD', billet: 'ALPHA' },
  { id: 'support', index: '02', code: 'SUP/06', name: 'SUPPORT', cn: '支援', force: 'CONCORD', billet: 'BRAVO' },
  { id: 'recon', index: '03', code: 'RCN/12', name: 'RECON', cn: '侦察', force: 'CONCORD', billet: 'CHARLIE' },
  { id: 'armor', index: '04', code: 'ARM/08', name: 'LIGHT ARMOR', cn: '轻装甲', force: 'CONCORD', billet: 'DELTA' },
  { id: 'brood', index: '05', code: 'BRD/B1', name: 'BROOD', cn: '虫群', force: 'BROOD', billet: 'RIFTCLAW' },
  { id: 'spitter', index: '06', code: 'SPT/B2', name: 'SPITTER', cn: '喷吐', force: 'BROOD', billet: 'SPITTER' },
  { id: 'spawn', index: '07', code: 'SPW/B0', name: 'SPAWN', cn: '幼体', force: 'BROOD', billet: 'SPAWNLING' },
  { id: 'beacon', index: '08', code: 'BCN/OBJ', name: 'BEACON', cn: '目标', force: 'BROOD', billet: 'RIFT CORE' },
];

const ALIASES = {
  command: 'command',
  squad: 'command',
  strike: 'strike',
  attack: 'strike',
  rifle: 'strike',
  aimed_shot: 'strike',
  armor: 'armor',
  brace: 'armor',
  optics: 'optics',
  target: 'optics',
  mark: 'optics',
  scan: 'optics',
  overwatch: 'optics',
  ability: 'optics',
  relay: 'relay',
  signal: 'relay',
  beacon: 'relay',
  concord: 'relay',
  help: 'command',
  audio: 'audio',
  audio_off: 'audio',
  barrage: 'barrage',
  suppress: 'barrage',
  support: 'barrage',
  brood: 'barrage',
  reload: 'reload',
  restart: 'reload',
  verify: 'verify',
  check: 'verify',
  navigate: 'navigate',
  move: 'navigate',
  fit: 'navigate',
  cancel: 'cancel',
  close: 'cancel',
};

const ROLE_ALIASES = {
  assault: 'assault',
  alpha: 'assault',
  rifleman: 'assault',
  leader: 'assault',
  support: 'support',
  bravo: 'support',
  machinegun: 'support',
  mg: 'support',
  recon: 'recon',
  charlie: 'recon',
  marksman: 'recon',
  sniper: 'recon',
  armor: 'armor',
  delta: 'armor',
  vehicle: 'armor',
  badger: 'armor',
  brood: 'brood',
  riftclaw: 'brood',
  claw: 'brood',
  melee: 'brood',
  spitter: 'spitter',
  acid: 'spitter',
  ranged: 'spitter',
  spawn: 'spawn',
  spawnling: 'spawn',
  larva: 'spawn',
  beacon: 'beacon',
  objective: 'beacon',
  core: 'beacon',
};

const VARIANTS = {
  audio_off: `<path d="M4.8 29 27.2 3l3 2.7L7.8 31.7Z"/>`,
};

export const ICON_NAMES = Object.freeze(SPECS.map((mark) => mark.id));
export const ROLE_NAMES = Object.freeze(ROLE_SPECS.map((role) => role.id));

const specById = new Map(SPECS.map((mark) => [mark.id, mark]));
const roleById = new Map(ROLE_SPECS.map((role) => [role.id, role]));

export const ICON_LIBRARY = Object.freeze(SPECS.map((mark) => Object.freeze({
  ...mark,
  aliases: Object.freeze(Object.keys(ALIASES).filter((alias) => ALIASES[alias] === mark.id)),
  body: MARKS[mark.id],
})));

export const ROLE_LIBRARY = Object.freeze(ROLE_SPECS.map((role) => Object.freeze({
  ...role,
  aliases: Object.freeze(Object.keys(ROLE_ALIASES).filter((alias) => ROLE_ALIASES[alias] === role.id)),
  body: ROLE_MARKS[role.id],
})));

function resolveMark(name) {
  const key = String(name ?? '').trim().toLowerCase();
  const base = ALIASES[key] ?? (MARKS[key] ? key : 'optics');
  return { key: base, body: MARKS[base] + (VARIANTS[key] ?? '') };
}

function resolveRole(name) {
  const key = String(name ?? '').trim().toLowerCase();
  return ROLE_ALIASES[key] ?? (ROLE_MARKS[key] ? key : 'assault');
}

function renderSvg(kind, key, body, className) {
  const extra = className ? ` icon-${className}` : '';
  return `<svg class="icon ${kind}-${key}${extra}" viewBox="0 0 32 32" width="1em" height="1em" fill="currentColor" stroke="none" aria-hidden="true" focusable="false" data-${kind}="${key}">${body}</svg>`;
}

export function icon(name, className = '') {
  const { key, body } = resolveMark(name);
  return renderSvg('mark', key, body, className);
}

export function roleIcon(name, className = '') {
  const key = resolveRole(name);
  return renderSvg('role', key, ROLE_MARKS[key], className);
}

export function roleMeta(name) {
  return roleById.get(resolveRole(name)) ?? roleById.get('assault');
}

export function roleForUnit(unit) {
  const key = unit?.corps ?? unit?.type?.corps;
  if (key && ROLE_MARKS[key]) return key;
  if (unit?.race === 'brood' || unit?.faction?.id === 'brood') return 'brood';
  return 'assault';
}

export function hydrateIcons(root = document) {
  for (const node of root.querySelectorAll('[data-icon]')) {
    node.innerHTML = icon(node.dataset.icon);
  }
}

export function iconMark(name) {
  const { key } = resolveMark(name);
  return specById.get(key) ?? specById.get('optics');
}
