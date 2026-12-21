import { MapSurface } from './template.js';

const BLOCKS = [
  { id: 'meridian', x: 3, y: 1, w: 4, h: 3, elevation: 4 },
  { id: 'civic', x: 9, y: 1, w: 3, h: 2, elevation: 3 },
  { id: 'northgate', x: 15, y: 1, w: 4, h: 3, elevation: 4 },
  { id: 'eastgate', x: 20, y: 1, w: 3, h: 3, elevation: 3 },
  { id: 'terminal', x: 24, y: 1, w: 4, h: 3, elevation: 5 },
  { id: 'westcourt', x: 3, y: 6, w: 4, h: 3, elevation: 3 },
  { id: 'annex', x: 9, y: 6, w: 3, h: 2, elevation: 2 },
  { id: 'union', x: 15, y: 6, w: 3, h: 3, elevation: 4 },
  { id: 'exchange', x: 19, y: 6, w: 3, h: 4, elevation: 5 },
  { id: 'market', x: 24, y: 6, w: 4, h: 3, elevation: 3 },
  { id: 'harborworks', x: 3, y: 11, w: 5, h: 3, elevation: 2 },
  { id: 'foundry', x: 10, y: 11, w: 3, h: 3, elevation: 3 },
  { id: 'broadcast', x: 16, y: 11, w: 5, h: 3, elevation: 4 },
  { id: 'depot', x: 23, y: 11, w: 4, h: 4, elevation: 5 },
];

const LABELS = [
  { text: 'CIVIC PLAZA', x: 10.4, y: 5.1, size: 1.18, tone: 'bright' },
  { text: 'MERIDIAN', x: 4.8, y: 2.5, size: 0.95, tone: 'dim', elevation: 2 },
  {
    text: 'TRANSIT LINE',
    x: 14.4,
    y: 4.2,
    size: 0.82,
    tone: 'dim',
    elevation: 1,
  },
  {
    text: 'BROADCAST YARD',
    x: 18.2,
    y: 12.3,
    size: 0.92,
    tone: 'dim',
    elevation: 2,
  },
  { text: 'WEST MARKET', x: 4.8, y: 12.4, size: 0.92, tone: 'dim', elevation: 2 },
  { text: 'NORTHGATE', x: 16.6, y: 1.8, size: 0.84, tone: 'dim', elevation: 2 },
  { text: 'EAST EXCHANGE', x: 20.2, y: 9.4, size: 0.82, tone: 'dim', elevation: 2 },
  { text: 'HARBOR GATE', x: 25.4, y: 15.5, size: 0.86, tone: 'dim', elevation: 1 },
  { text: 'SOUTH FOUNDRY', x: 11.4, y: 15.3, size: 0.8, tone: 'dim', elevation: 1 },
  { text: 'ASH CORDON', x: 24.2, y: 10.2, size: 0.76, tone: 'warn', elevation: 1 },
];

export function buildCityCore({ seed = 51 } = {}) {
  const surface = new MapSurface(30, 18, 'street', {
    seed,
    weather: 'rain',
    sector: 'NORTHBANK',
    district: 'CIVIC CORE',
    labels: LABELS,
  });

  surface.border('building');
  for (const block of BLOCKS) {
    surface.rect(block.x, block.y, block.w, block.h, 'building', {
      elevation: block.elevation,
    });
  }

  // Pavement follows the city blocks, then broad civic surfaces are laid over it.
  surface.outline({ x: 0, y: 0, w: 30, h: 18 }, 'sidewalk', { only: 'street' });
  for (const block of BLOCKS) {
    surface.outline(block, 'sidewalk', { only: 'street' });
  }
  surface.rect(7, 4, 8, 2, 'plaza');
  surface.rect(6, 9, 8, 1, 'plaza');
  surface.rect(7, 1, 2, 2, 'park');

  // The elevated transit line crosses the civic plaza and turns down its east edge.
  surface.line(7, 4, 22, 4, 'overpass');
  surface.line(22, 5, 22, 8, 'overpass');
  surface.line(14, 5, 14, 9, 'overpass');

  surface.rect(8, 9, 1, 3, 'alley');
  surface.rect(14, 10, 1, 4, 'alley');
  surface.rect(12, 10, 1, 2, 'alley');

  // Service clutter and cover fragments break up the long south approach.
  surface.rect(11, 9, 2, 1, 'rubble');
  surface.set(9, 14, 'rubble');
  surface.set(18, 14, 'rubble');
  surface.set(21, 10, 'barricade');
  surface.set(6, 10, 'barricade');
  surface.set(27, 14, 'barricade');
  surface.set(12, 16, 'rubble');

  // Road decals: avenues, service lanes, and zebra crossings.
  for (let y = 1; y < 17; y += 1) {
    for (const x of [2, 8, 13, 22, 28]) {
      const tile = surface.get(x, y);
      if (tile && tile.terrain === 'street') surface.mark(x, y, 'lane-v');
    }
  }
  for (let x = 1; x < 29; x += 1) {
    for (const y of [5, 10, 16]) {
      const tile = surface.get(x, y);
      if (tile && tile.terrain === 'street') surface.mark(x, y, 'lane-h');
    }
  }
  for (const [x, y] of [
    [2, 4],
    [2, 5],
    [2, 9],
    [2, 10],
    [2, 15],
    [2, 16],
    [7, 5],
    [8, 5],
    [13, 5],
    [14, 5],
    [22, 9],
    [22, 10],
    [13, 15],
    [14, 15],
    [28, 15],
  ]) {
    surface.mark(x, y, 'crosswalk');
  }
  surface.mark(10, 3, 'crosswalk');
  surface.mark(13, 3, 'crosswalk');
  surface.mark(12, 5, 'arrow');
  surface.mark(21, 9, 'arrow');
  surface.mark(8, 15, 'arrow');

  // Cover and atmosphere in the civic plaza.
  surface.prop(10, 5, 'monument');
  surface.prop(7, 5, 'kiosk');
  surface.prop(8, 4, 'planter');
  surface.prop(11, 4, 'planter');
  surface.prop(13, 4, 'planter');
  surface.prop(8, 5, 'tree');
  surface.prop(14, 5, 'tree');
  surface.prop(6, 5, 'bench');
  surface.prop(7, 4, 'bench');
  surface.prop(12, 4, 'bench');
  surface.prop(10, 9, 'fountain');

  // Meridian pocket park.
  surface.prop(7, 1, 'tree');
  surface.prop(8, 1, 'tree');
  surface.prop(7, 2, 'planter');

  // Street furniture and vehicles.
  surface.prop(3, 5, 'bus');
  surface.prop(6, 5, 'car');
  surface.prop(18, 5, 'car');
  surface.prop(23, 9, 'car');
  surface.prop(8, 15, 'van');
  surface.prop(7, 15, 'checkpoint');
  surface.prop(2, 4, 'streetlight');
  surface.prop(2, 8, 'streetlight');
  surface.prop(2, 12, 'streetlight');
  surface.prop(2, 16, 'streetlight');
  surface.prop(8, 6, 'streetlight');
  surface.prop(12, 8, 'streetlight');
  surface.prop(18, 9, 'streetlight');
  surface.prop(23, 4, 'streetlight');
  surface.prop(28, 6, 'streetlight');
  surface.prop(28, 12, 'streetlight');
  surface.prop(15, 15, 'streetlight');
  surface.prop(9, 12, 'sign');
  surface.prop(16, 3, 'sign');
  surface.prop(21, 14, 'sign');
  surface.prop(7, 10, 'crate');
  surface.prop(8, 10, 'dumpster');
  surface.prop(12, 11, 'crate');
  surface.prop(15, 10, 'dumpster');
  surface.prop(17, 10, 'crate');
  surface.prop(22, 13, 'sandbags');
  surface.prop(21, 12, 'sandbags');
  surface.set(9, 10, 'barricade');
  surface.prop(26, 4, 'container');
  surface.prop(28, 16, 'car');

  // Rooftop silhouettes keep the skyline readable from the isometric camera.
  surface.prop(4, 1, 'satellite');
  surface.prop(5, 1, 'roof_ac');
  surface.prop(10, 1, 'water_tank');
  surface.prop(16, 1, 'billboard');
  surface.prop(26, 2, 'helipad');
  surface.prop(25, 1, 'roof_ac');
  surface.prop(20, 7, 'neon_sign');
  surface.prop(17, 12, 'roof_ac');
  surface.prop(18, 12, 'water_tank');
  surface.prop(4, 6, 'roof_ac');
  surface.prop(25, 6, 'satellite');
  surface.prop(24, 11, 'neon_sign');

  // Device pads are authoritative; they overwrite any ground decal below.
  surface.device(13, 2, 'surveillance');
  surface.device(13, 9, 'drone_dock');
  surface.device(22, 15, 'broadcast');

  // Rooftop strongpoints. A squad adjacent to a stairwell tile can spend its
  // move (1 AP) to climb; from there it threatens a longer firing lane and
  // gains a rooftop cover bonus. Keep these clear of the rooftop props above.
  const roofAccess = [
    { x: 3, y: 6, code: 'R1', name: '西岸消防梯' },
    { x: 10, y: 7, code: 'R2', name: '公寓检修梯' },
    { x: 15, y: 7, code: 'R3', name: '公民塔东梯' },
    { x: 17, y: 7, code: 'R4', name: '中继站附楼梯' },
    { x: 24, y: 7, code: 'R5', name: '东岸公寓梯' },
    { x: 16, y: 11, code: 'R6', name: '南街写字楼梯井' },
    { x: 10, y: 13, code: 'R7', name: '旧邮局南梯' },
    { x: 25, y: 14, code: 'R8', name: '南岸观景梯' },
  ];
  for (const entry of roofAccess) {
    const tile = surface.get(entry.x, entry.y);
    if (!tile || tile.terrain !== 'building' || tile.prop) {
      throw new Error(`Invalid rooftop access tile: ${entry.code} (${entry.x},${entry.y})`);
    }
    tile.roofAccess = { code: entry.code, name: entry.name };
  }

  return {
    template: {
      id: 'city-core',
      name: '北岸市政核心',
      englishName: 'NORTHBANK CIVIC CORE',
      theme: 'city',
    },
    map: surface.finish({
      id: 'city-core',
      name: '北岸市政核心',
      englishName: 'NORTHBANK CIVIC CORE',
      theme: 'city',
    }),
    deploy: [
      { x: 1, y: 2 },
      { x: 1, y: 6 },
      { x: 1, y: 10 },
      { x: 1, y: 14 },
    ],
    deviceSlots: {
      surveillance: { x: 13, y: 2 },
      drone_dock: { x: 13, y: 9 },
      broadcast: { x: 22, y: 15 },
    },
    hostileSlots: [
      { x: 8, y: 2 },
      { x: 19, y: 2 },
      { x: 27, y: 4 },
      { x: 22, y: 7 },
      { x: 12, y: 8 },
      { x: 9, y: 12 },
      { x: 15, y: 12 },
      { x: 25, y: 16 },
    ],
  };
}

export const CITY_CORE_TEMPLATE = Object.freeze({
  id: 'city-core',
  name: '北岸市政核心',
  englishName: 'NORTHBANK CIVIC CORE',
  theme: 'city',
  build: buildCityCore,
});
