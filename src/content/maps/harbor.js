import { MapSurface } from './template.js';

const BLOCKS = [
  { id: 'warehouse-west', x: 3, y: 2, w: 6, h: 4, elevation: 3 },
  { id: 'warehouse-east', x: 14, y: 2, w: 6, h: 4, elevation: 3 },
  { id: 'workshop', x: 3, y: 8, w: 5, h: 2, elevation: 2 },
  { id: 'cold-storage', x: 13, y: 8, w: 5, h: 2, elevation: 2 },
];

const LABELS = [
  { text: 'TIDELINE QUAY', x: 11.8, y: 7.2, size: 0.7, tone: 'bright' },
  { text: 'CRANE ROW', x: 14.4, y: 5.6, size: 0.55, tone: 'dim' },
  { text: 'CUSTOMS', x: 4.4, y: 7.6, size: 0.5, tone: 'dim' },
  { text: 'BERTH 04', x: 20.4, y: 10.6, size: 0.45, tone: 'dim' },
  {
    text: 'COLD CHAIN',
    x: 15.1,
    y: 9.2,
    size: 0.45,
    tone: 'dim',
    elevation: 2,
  },
];

export function buildHarbor({ seed = 77 } = {}) {
  const surface = new MapSurface(24, 14, 'dock', {
    seed,
    weather: 'fog',
    sector: 'TIDELINE',
    district: 'CONTAINER TERMINAL',
    labels: LABELS,
  });

  surface.border('building');
  for (const block of BLOCKS) {
    surface.rect(block.x, block.y, block.w, block.h, 'building', {
      elevation: block.elevation,
    });
  }
  for (const block of BLOCKS) {
    surface.outline(block, 'sidewalk', { only: 'dock' });
  }

  // A tidal canal cuts the lower edge into two quays, joined by two service bridges.
  surface.rect(0, 11, 24, 2, 'water');
  surface.rect(5, 11, 2, 2, 'dock');
  surface.rect(17, 11, 2, 2, 'dock');

  // Container stacks and maintenance units create hard cover across the apron.
  for (const [x, y] of [
    [9, 2],
    [9, 3],
    [10, 2],
    [10, 3],
    [20, 2],
    [21, 2],
    [20, 3],
    [21, 3],
    [12, 8],
    [12, 9],
    [20, 8],
    [20, 9],
  ]) {
    if (surface.get(x, y)?.terrain !== 'building') {
      surface.prop(x, y, 'container');
    }
  }
  surface.prop(12, 4, 'crane');
  surface.prop(21, 5, 'crane');
  surface.prop(4, 3, 'helipad');
  surface.prop(7, 4, 'water_tank');
  surface.prop(15, 3, 'roof_ac');
  surface.prop(18, 2, 'satellite');
  surface.prop(8, 9, 'crate');
  surface.prop(9, 9, 'crate');
  surface.prop(19, 7, 'crate');
  surface.prop(6, 11, 'bollard');
  surface.prop(18, 12, 'bollard');
  surface.prop(4, 1, 'streetlight');
  surface.prop(15, 1, 'streetlight');
  surface.prop(22, 7, 'streetlight');
  surface.prop(8, 6, 'checkpoint');
  surface.prop(2, 6, 'sign');

  surface.mark(2, 12, 'crosswalk');
  surface.mark(18, 12, 'crosswalk');
  surface.mark(11, 10, 'arrow');
  surface.mark(17, 7, 'lane-h');

  surface.device(10, 4, 'surveillance');
  surface.device(11, 7, 'drone_dock');
  surface.device(20, 7, 'broadcast');

  return {
    template: {
      id: 'harbor',
      name: '潮汐港区',
      englishName: 'TIDELINE CONTAINER TERMINAL',
      theme: 'harbor',
    },
    map: surface.finish({
      id: 'harbor',
      name: '潮汐港区',
      englishName: 'TIDELINE CONTAINER TERMINAL',
      theme: 'harbor',
    }),
    deploy: [
      { x: 1, y: 2 },
      { x: 1, y: 5 },
      { x: 1, y: 8 },
      { x: 2, y: 10 },
    ],
    deviceSlots: {
      surveillance: { x: 10, y: 4 },
      drone_dock: { x: 11, y: 7 },
      broadcast: { x: 20, y: 7 },
    },
    hostileSlots: [
      { x: 12, y: 1 },
      { x: 21, y: 1 },
      { x: 20, y: 4 },
      { x: 12, y: 6 },
      { x: 22, y: 7 },
      { x: 10, y: 9 },
      { x: 15, y: 7 },
      { x: 19, y: 10 },
    ],
  };
}

export const HARBOR_TEMPLATE = Object.freeze({
  id: 'harbor',
  name: '潮汐港区',
  englishName: 'TIDELINE CONTAINER TERMINAL',
  theme: 'harbor',
  build: buildHarbor,
});
