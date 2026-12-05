// Salas de Freiburg, com a mesma receita de navegação/portas da Apotheke.
import { DOOR_RADIUS } from '../../doors'
import { legacyBudget } from '../../regionLegacy'
import type { InteriorFurniture, RegionDef, RegionLot, RegionProp } from '../../region'
import { ANTIQUE, FAIR_DOOR, FAIR_EXIT, INN, READING_ROOM, WORKSHOP, storyResident } from '../../story/sites'

export const storyProp = (id: string, kind: string, x: number, z: number, ax: number, az: number, sign: string, elevation = 0, yaw = 0): RegionProp =>
  ({ id, at: { x, z }, access: { x: ax, z: az }, appearance: { light: `story/${kind}` }, sign, elevation, yaw,
    ...(kind === 'notice' && elevation === 0 ? {
      obstacle: { shape: 'box' as const, bounds: { center: { x, z }, width: 1.16, depth: .27, yaw } },
    } : {}),
  })

const item = (id: string, kind: InteriorFurniture['kind'], x: number, z: number, w: number, d: number, height: number, color?: string): InteriorFurniture =>
  ({ id, kind, bounds: { center: { x, z }, width: w, depth: d, yaw: 0 }, height, color })

export const STORY_ASSETS = Object.fromEntries(['paper', 'notice', 'bell', 'letterbox', 'showcase', 'clock', 'wall-clocks', 'book', 'chair', 'boat', 'speaker', 'cat'].map(id =>
  [`story/${id}`, { bytes: 0, offline: true }]))

function room(lot: RegionLot, id: string, name: string, culture: string, furniture: InteriorFurniture[], props: RegionProp[], residents: RegionDef['residents'], trim: string): RegionDef {
  const archive = id === READING_ROOM
  const models = [...new Set(['adventurer', ...residents.map(r => r.appearance.light === 'resident/woman' ? 'woman' : 'worker')])]
  const light = [...new Set([...models, ...residents.map(r => r.appearance.light), 'ground/interior', ...props.map(p => p.appearance.light)])]
  return {
    id, kind: 'interior', parent: 'de-altstadt', parentLot: lot.id, lang: 'de', name, culture,
    size: { width: 9, depth: 8 },
    palette: { sky: '#c6beb1', fog: '#c6beb1', sun: '#ffeacc', vegetation: '#71866a' },
    view: { yaw: .30, pitch: .78, distance: 14, targetHeight: 1.05 },
    terrain: { ground: { light: 'ground/interior' }, paths: [], obstacles: [] },
    interior: { floor: '#a98965', floorAccent: '#b89c77', walls: '#e8dcc1', trim, wood: '#805a3b', doorX: 0, furniture },
    spawns: { home: { x: 0, z: 1.4 } },
    lots: [], props, residents,
    exits: [{
      id: archive ? FAIR_EXIT : 'street', kind: 'door', pair: archive ? FAIR_DOOR : `door-${lot.id}`,
      at: { x: 0, z: 3.1 }, radius: DOOR_RADIUS, preloadRadius: 5,
      toRegion: 'de-altstadt', toSpawn: `return-${lot.id}`, arrivalYaw: lot.bounds.yaw, labelPt: 'Sair · Münsterplatz', sign: 'Ausgang',
    }],
    assets: { light, hd: [] }, budget: legacyBudget(models),
  }
}

export function werkstatt(lot: RegionLot) {
  return room(lot, WORKSHOP, 'Werkstatt', 'Oficina fictícia: relógios, bancada e gaveta de Frau Sommer.', [
    item('werkbank', 'table', -.6, -1.55, 3.8, 1.20, .95),
    item('schubladen', 'cabinet', -2.5, -3.2, 3.1, .65, 1.1),
    item('schau-tisch', 'table', 3.1, -2.9, 1.6, 1, .8),
    item('stuhl', 'chair', -2.55, .5, .85, .85, .95),
    item('zweiter-stuhl', 'chair', 2.5, .65, .85, .85, .95),
  ], [
    storyProp('wanduhren', 'wall-clocks', 0, -3.72, .5, -2.75, 'Wanduhren'),
    storyProp('relogio-gaveta', 'showcase', -.6, -1.55, -.6, -.25, 'Nr. 47', .95),
    storyProp('zweiter-stuhl', 'chair', 1.05, -1.55, 1.1, -.25, 'Zweiter Stuhl', .96),
    storyProp('re-carte-postale', 'paper', 2.5, .65, 2.5, 1.65, 'Postkarte', .60),
  ], [storyResident('frau-sommer', 2, -1.75)], '#3f6962')
}

export function antiquariat(lot: RegionLot) {
  return room(lot, ANTIQUE, 'Bücher und alte Dinge', 'Antiquário fictício de Herr Brandt.', [
    item('regal', 'shelves', 0, -3.4, 7.4, .7, 2.15),
    item('verkauf', 'counter', -.65, -1.4, 3.5, .8, 1.02),
    { ...item('regal-west', 'shelves', -3.8, 0, 4.2, .65, 1.9), bounds: { center: { x: -3.8, z: 0 }, width: 4.2, depth: .65, yaw: Math.PI / 2 } },
  ], [], [storyResident('herr-brandt', 2, -1.6)], '#76513a')
}

export function leseraum(lot: RegionLot) {
  return room(lot, READING_ROOM, 'Leseraum', 'Exposição fictícia de antigos livros de consertos; saída sempre livre.', [
    item('regal', 'shelves', 0, -3.35, 7.5, .65, 2.05),
    item('lesetisch', 'table', 0, -1.1, 3.8, 1.3, .9),
    item('stuhl-links', 'chair', -2.65, -1.1, .85, .85, .98),
    item('stuhl-rechts', 'chair', 2.65, -1.1, .85, .85, .98),
  ], [storyProp('reparaturbuch-1987', 'book', 0, -1.1, 0, .35, 'Reparaturbuch · 1987', .9)], [], '#92673e')
}

export function weinstube(lot: RegionLot) {
  return room(lot, INN, 'Weinstube', 'Lugar de convivência e Stammtisch das quintas.', [
    item('tresen', 'counter', 0, -3, 6.7, .85, 1.05),
    item('tisch', 'table', -2, -.5, 1.6, 1.3, .88),
    item('tisch-2', 'table', 2.3, -.5, 1.6, 1.3, .88),
    item('stuhl', 'chair', -2, .85, .8, .8, .95),
    item('stuhl-2', 'chair', 2.3, .85, .8, .8, .95),
  ], [], [storyResident('herr-brandt', -2, -1.9)], '#895039')
}
