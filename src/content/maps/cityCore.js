import { MapSurface } from './template.js';

const BLOCKS = [
  { id: 'meridian', x: 3, y: 1, w: 4, h: 3, elevation: 4 },
  { id: 'civic', x: 9, y: 1, w: 3, h: 2, elevation: 3 },
  { id: 'northgate', x: 14, y: 1, w: 4, h: 3, elevation: 4 },
  { id: 'westcourt', x: 3, y: 5, w: 3, h: 3, elevation: 3 },
  { id: 'exchange', x: 18, y: 4, w: 2, h: 4, elevation: 5 },
  { id: 'market', x: 2, y: 9, w: 5, h: 3, elevation: 2 },
  { id: 'foundry', x: 8, y: 10, w: 3, h: 2, elevation: 3 },
  { id: 'broadcast', x: 13, y: 9, w: 5, h: 3, elevation: 4 },
];

const LABELS = [
  { text: 'CIVIC PLAZA', x: 10.4, y: 7.1, size: 1.18, tone: 'bright' },
  { text: 'MERIDIAN', x: 4.8, y: 2.5, size: 0.95, tone: 'dim', elevation: 2 },
  {
    text: 'TRANSIT LINE',
    x: 15.8,
    y: 4.2,
    size: 0.82,
    tone: 'dim',
    elevation: 1,
  },
  {
    text: 'BROADCAST YARD',
    x: 15.1,
    y: 10.3,
    size: 0.92,
    tone: 'dim',
    elevation: 2,
  },
  { text: 'WEST MARKET', x: 4.5, y: 10.2, size: 0.92, tone: 'dim', elevation: 2 },
  { text: 'NORTHGATE', x: 15.8, y: 1.6, size: 0.84, tone: 'dim', elevation: 2 },
];

export function buildCityCore({ seed = 51 } = {}) {
  const surface = new MapSurface(22, 14, 'street', {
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
  surface.outline({ x: 0, y: 0, w: 22, h: 14 }, 'sidewalk', { only: 'street' });
  for (const block of BLOCKS) {
    surface.outline(block, 'sidewalk', { only: 'street' });
  }
  surface.rect(6, 5, 9, 4, 'plaza');
  surface.rect(7, 1, 2, 3, 'park');

  // The elevated transit line crosses the plaza and turns down its east edge.
  surface.line(7, 4, 17, 4, 'overpass');
  surface.line(17, 5, 17, 7, 'overpass');

  surface.rect(7, 9, 1, 3, 'alley');
  surface.rect(11, 9, 2, 3, 'alley');

  // Service clutter and cover fragments break up the long south approach.
  surface.rect(9, 9, 2, 1, 'rubble');
  surface.set(7, 11, 'vent');
  surface.set(3, 12, 'barricade');
  surface.set(19, 9, 'barricade');
  surface.set(19, 10, 'rubble');

  // Road decals: a west avenue lane, a south service lane, and zebra crossings.
  for (let y = 1; y < 13; y += 1) {
    const tile = surface.get(2, y);
    if (tile && tile.terrain === 'street') surface.mark(2, y, 'lane-v');
  }
  for (let x = 1; x < 21; x += 1) {
    const tile = surface.get(x, 12);
    if (tile && tile.terrain === 'street') surface.mark(x, 12, 'lane-h');
  }
  for (const [x, y] of [
    [2, 3],
    [2, 4],
    [2, 8],
    [2, 9],
    [6, 12],
    [7, 12],
    [18, 12],
  ]) {
    surface.mark(x, y, 'crosswalk');
  }
  surface.mark(10, 3, 'crosswalk');
  surface.mark(12, 3, 'arrow');
  surface.mark(6, 8, 'arrow');

  // Cover and atmosphere in the civic plaza.
  surface.prop(10, 6, 'monument');
  surface.prop(7, 7, 'kiosk');
  surface.prop(13, 7, 'kiosk');
  surface.prop(8, 5, 'planter');
  surface.prop(11, 5, 'planter');
  surface.prop(13, 5, 'planter');
  surface.prop(8, 8, 'tree');
  surface.prop(13, 8, 'tree');
  surface.prop(6, 6, 'bench');
  surface.prop(7, 8, 'bench');
  surface.prop(14, 6, 'bench');

  // Pocket park.
  surface.prop(8, 2, 'tree');
  surface.prop(8, 3, 'planter');

  // Street furniture and vehicles.
  surface.prop(3, 4, 'bus');
  surface.prop(5, 4, 'car');
  surface.prop(19, 3, 'car');
  surface.prop(18, 1, 'car');
  surface.prop(19, 12, 'van');
  surface.prop(5, 12, 'checkpoint');
  surface.prop(20, 2, 'streetlight');
  surface.prop(20, 6, 'streetlight');
  surface.prop(20, 9, 'streetlight');
  surface.prop(20, 12, 'streetlight');
  surface.prop(2, 1, 'streetlight');
  surface.prop(2, 12, 'streetlight');
  surface.prop(9, 12, 'sign');
  surface.prop(13, 3, 'sign');
  surface.prop(7, 9, 'crate');
  surface.prop(7, 10, 'dumpster');
  surface.prop(12, 10, 'dumpster');
  surface.prop(12, 11, 'crate');
  surface.prop(12, 3, 'sandbags');
  surface.prop(12, 4, 'sandbags');

  // Rooftop silhouettes keep the skyline readable from the isometric camera.
  surface.prop(4, 2, 'satellite');
  surface.prop(5, 2, 'roof_ac');
  surface.prop(10, 1, 'water_tank');
  surface.prop(15, 2, 'billboard');
  surface.prop(16, 2, 'helipad');
  surface.prop(16, 1, 'roof_ac');
  surface.prop(19, 5, 'neon_sign');
  surface.prop(14, 10, 'roof_ac');
  surface.prop(15, 10, 'water_tank');

  // Device pads are authoritative; they overwrite any ground decal below.
  surface.device(11, 3, 'surveillance');
  surface.device(10, 8, 'drone_dock');
  surface.device(16, 12, 'broadcast');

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
      { x: 1, y: 5 },
      { x: 2, y: 8 },
      { x: 1, y: 11 },
    ],
    deviceSlots: {
      surveillance: { x: 11, y: 3 },
      drone_dock: { x: 10, y: 8 },
      broadcast: { x: 16, y: 12 },
    },
    hostileSlots: [
      { x: 12, y: 1 },
      { x: 19, y: 2 },
      { x: 18, y: 3 },
      { x: 16, y: 6 },
      { x: 12, y: 8 },
      { x: 15, y: 4 },
      { x: 8, y: 9 },
      { x: 17, y: 12 },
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
