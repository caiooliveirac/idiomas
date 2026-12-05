import { DOOR_RADIUS } from '../../doors'
import type { RegionDef, RegionLot } from '../../region'
import { legacyBudget } from '../../regionLegacy'

export const APOTHEKE_ID = 'de-altstadt/apotheke'
export const APOTHEKERIN_ID = 'frau-vogel'
export const HOURS_ID = 'oeffnungszeiten'
export const APOTHEKE_LIGHT = ['ground/interior', 'interior/sign', 'adventurer', 'woman', 'resident/woman']

/** Horários e pessoa fictícios, para exploração linguística, não orientação médica. */
export const HOURS = ['Öffnungszeiten', 'Mo–Fr: 8–18 Uhr', 'Sa: 9–13 Uhr', 'So: geschlossen', 'Notdienst: siehe Aushang'] as const

export function apotheke(lot: RegionLot): RegionDef {
  return {
    id: APOTHEKE_ID, kind: 'interior', parent: 'de-altstadt', parentLot: 'apotheke', lang: 'de',
    name: 'Verkaufsraum', culture: 'Farmácia fictícia da praça de Freiburg, com balcão de atendimento e mural de horários.',
    size: { width: 9, depth: 8 },
    palette: { sky: '#cec9b8', fog: '#cec9b8', sun: '#fff0d8', vegetation: '#71866a' },
    view: { yaw: 0.26, pitch: 0.78, distance: 15, targetHeight: 1.05 },
    terrain: { ground: { light: 'ground/interior' }, paths: [], obstacles: [] },
    interior: {
      floor: '#d5c5a9', floorAccent: '#e9dfc9', walls: '#e9e3cd', trim: '#507d72', wood: '#a7794e',
      doorX: 0,
      furniture: [
        { id: 'tresen', kind: 'counter', bounds: { center: { x: -0.5, z: -0.45 }, width: 3.6, depth: 0.8, yaw: 0 }, height: 1.02 },
        { id: 'regal-nord', kind: 'shelves', bounds: { center: { x: 0, z: -3.44 }, width: 7.8, depth: 0.62, yaw: 0 }, height: 2.2 },
        { id: 'regal-west', kind: 'shelves', bounds: { center: { x: -3.92, z: 0 }, width: 4.6, depth: 0.66, yaw: Math.PI / 2 }, height: 1.85 },
        { id: 'schrank', kind: 'cabinet', bounds: { center: { x: 3.65, z: -2.5 }, width: 1.1, depth: 1.4, yaw: 0 }, height: 1.5 },
      ],
    },
    spawns: { home: { x: 0, z: 1.4 } },
    lots: [],
    props: [{
      id: HOURS_ID, at: { x: 3.2, z: 2.6 }, access: { x: 2.25, z: 2.6 },
      appearance: { light: 'interior/sign' }, sign: HOURS[0], signLines: HOURS.slice(1),
      obstacle: { shape: 'box', bounds: { center: { x: 3.2, z: 2.6 }, width: 1.1, depth: 0.4, yaw: 0 } },
    }],
    // Ao lado do balcão, para não exigir atravessar o móvel para conversar.
    residents: [{
      id: APOTHEKERIN_ID, at: { x: 2.15, z: -0.8 }, name: 'Frau Vogel',
      greeting: 'Guten Tag! Was kann ich für Sie tun?', appearance: { light: 'resident/woman' },
    }],
    exits: [{
      id: 'street', kind: 'door', pair: 'door-apotheke',
      at: { x: 0, z: 3.1 }, radius: DOOR_RADIUS, preloadRadius: 5,
      toRegion: 'de-altstadt', toSpawn: 'return-apotheke', arrivalYaw: lot.bounds.yaw, labelPt: 'Sair · Münsterplatz', sign: 'Ausgang',
    }],
    assets: { light: APOTHEKE_LIGHT, hd: [] },
    budget: legacyBudget(['adventurer', 'woman']),
  }
}
