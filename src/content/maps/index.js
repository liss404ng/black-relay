import { CITY_CORE_TEMPLATE, buildCityCore } from './cityCore.js';
import { HARBOR_TEMPLATE, buildHarbor } from './harbor.js';

export {
  MapSurface,
  PROP_SPECS,
  TERRAIN_SPECS,
  makeProp,
} from './template.js';
export { CITY_CORE_TEMPLATE, buildCityCore };
export { HARBOR_TEMPLATE, buildHarbor };

export const MAP_TEMPLATES = Object.freeze({
  'city-core': CITY_CORE_TEMPLATE,
  harbor: HARBOR_TEMPLATE,
});

export function getMapTemplate(id) {
  const template = MAP_TEMPLATES[id];
  if (!template) throw new Error(`Unknown map template: ${id}`);
  return template;
}
