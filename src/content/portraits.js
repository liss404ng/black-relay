/**
 * Personnel portrait registry.
 *
 * Add a portrait by dropping an image under `assets/portraits/` and mapping a
 * unit type id here. `focal` is an object-position pair; `status` is shown as a
 * dossier stamp. Units without an entry fall back to a monogram frame.
 */

const PORTRAITS = {
  vale: {
    src: './assets/portraits/vale-kane.jpg',
    alt: '凯恩，ODA-01 队长与步枪手，佩戴护目镜和耳机的战地肖像',
    focal: '50% 22%',
    index: '01',
    status: 'VERIFIED',
    note: 'KHEPRI-9 // FIELD PORTRAIT',
  },
  rook: {
    src: './assets/portraits/rook.svg',
    alt: '罗克，ODA-02 机枪手的剪影识别像，面部被战术面罩遮蔽',
    focal: '50% 35%',
    index: '02',
    status: 'MASKED',
    note: 'OPTICAL RECORD // REDACTED',
  },
  harrow: {
    src: './assets/portraits/harrow.svg',
    alt: '哈罗，ODA-03 精确射手的剪影识别像，兜帽与瞄准镜遮住面部',
    focal: '50% 32%',
    index: '03',
    status: 'MASKED',
    note: 'OPTICAL RECORD // REDACTED',
  },
  badger: {
    src: './assets/portraits/badger.svg',
    alt: '诺克斯，ODA-04 BADGER 轻装甲火力平台的车组识别像',
    focal: '50% 45%',
    index: '04',
    status: 'CREW',
    note: 'VEHICLE RECORD // ODA-04',
  },
  kovac: {
    src: './assets/portraits/kovac.svg',
    alt: '科瓦奇，灰烬阵线北岸现场指挥，披着旧式战术披风的剪影识别像',
    focal: '50% 28%',
    index: 'A-00',
    status: 'HOSTILE',
    note: 'ASH FRONT // CELL LEADER',
  },
};

const esc = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

export function portraitFor(unit) {
  const key = unit?.type?.id;
  return key ? PORTRAITS[key] ?? null : null;
}

export function portraitForType(typeId) {
  return PORTRAITS[typeId] ?? null;
}

/**
 * Render a portrait frame. Variants: `mini` (roster header), `hero` (selected
 * dossier), `pop` (floating snapshot). The markup is intentionally pure HTML so
 * the HUD can keep its string-based render pipeline.
 */
export function portraitMarkup(unit, variant = 'hero') {
  if (!unit || unit.side !== 'player') return '';
  const data = portraitFor(unit);
  const accent = unit.faction?.color ?? '#b9d7a8';
  const tag = unit.tag ?? '—';
  const digits = tag.replace(/[^0-9]/g, '').slice(-2);
  const initials = data?.index ?? (digits || '//');
  const label = data?.alt ?? `${unit.name ?? '未命名单位'}，身份影像待录入`;
  const media = data?.src
    ? `<img src="${esc(data.src)}" alt="${esc(label)}" decoding="async" draggable="false">`
    : `<span class="portrait-fallback" aria-hidden="true"><b>${esc(initials)}</b><i>NO ID</i></span>`;
  const caption = data
    ? `<span class="portrait-caption"><span>${esc(data.index)}</span><b>${esc(data.status)}</b></span>`
    : '';
  const tone = data?.src ? 'has-photo' : 'is-empty';
  const masked = data?.status === 'MASKED' ? 'is-masked' : '';
  return `<span class="portrait portrait--${variant} ${tone} ${masked}" style="--portrait-accent:${esc(
    accent,
  )};--portrait-focus:${esc(data?.focal ?? '50% 28%')}" title="${esc(
    data?.note ?? '单位影像 // PORTRAIT',
  )}">
    <span class="portrait-media">${media}</span>
    <span class="portrait-scan" aria-hidden="true"></span>
    <span class="portrait-corner" aria-hidden="true"></span>
    ${variant === 'mini' ? '' : caption}
  </span>`;
}
