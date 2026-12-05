import type { Obstacle, Point, RegionDef, RegionExit, RegionLot, RegionProp } from '../region'
import type { RegionAssets } from '../regionValidation'
import { arenaWalls } from '../worlds'
import { storyProp } from './interiors/story'
import { frenchResident } from '../story/sites'

const toGermany: RegionExit = {
  id: 'route-des-champs', kind: 'road', at: { x: 33, z: 3 }, radius: 1.55, preloadRadius: 14,
  toRegion: 'de-altstadt', toSpawn: 'estrada', labelPt: 'Estrada para a Alemanha', sign: 'Vers l’Allemagne',
}
const size = { width: 76, depth: 60 }
const columns = 39, rows = 31
const meters = Array.from({ length: columns * rows }, (_, i) => {
  const x = (i % columns) * 2 - size.width / 2
  const z = Math.floor(i / columns) * 2 - size.depth / 2
  const edge = Math.max(0, (Math.abs(x) - 22) / 16, (Math.abs(z) - 19) / 11)
  const brook = Math.max(0, 1 - Math.abs(x - 24) / 4) * Math.min(1, Math.max(0, (Math.abs(z - 3) - 2.5) / 2.5))
  return Math.round((edge * edge * (1.25 + 0.58 * Math.sin(x * 0.21 + z * 0.15)) - brook * 0.95) * 100) / 100
})

const slate = '#46546a'
function house(id: string, sign: string, at: Point, width: number, depth: number, yaw: number, floors: number,
  finish: RegionLot['finish'], station?: string): RegionLot {
  const front = depth / 2 + 1.05
  return {
    id, sign, bounds: { center: at, width, depth, yaw }, floors, finish, station,
    appearance: { light: 'lot/masonry' },
    door: { x: at.x + Math.sin(yaw) * front, z: at.z + Math.cos(yaw) * front },
  }
}

function streetProp(id: string, kind: string, x: number, z: number, radius: number, options: Pick<RegionProp, 'scale' | 'yaw' | 'sign'> = {}): RegionProp {
  const at = { x, z }
  return { id, at, appearance: { light: `prop/${kind}` }, obstacle: { shape: 'circle', center: at, radius }, ...options }
}

const bridgeSides: RegionProp[] = [0.85, 5.15].map((z, i) => ({
  id: `pont-parapet-${i + 1}`, at: { x: 24, z }, appearance: { light: 'prop/stone-parapet' },
  obstacle: { shape: 'box', bounds: { center: { x: 24, z }, width: 6.4, depth: 0.40, yaw: 0 } },
}))
const arena = { x: 11.8, z: 13.9 }
const avenue = [[19, -3, 0.79], [28, -1.3, 0.88], [30, 7.7, 1.00], [36, 12, 0.96],
  [28, 18, 0.92], [32, -19, 1.1], [16, -15, 0.86], [8, -18, 0.91], [-7, -17, 1.07],
  [-20, -14, 0.95], [-26, 4, 1.09], [-19, 14, 1.19], [14, 17, 0.87], [6, 19, 0.91],
].map(([x, z, scale], i) => streetProp(`platane-${i + 1}`, 'tree', x, z, 0.39 * scale, { scale }))

const resident = { light: 'resident/worker' }
const offlineRecipes = ['lot/masonry', 'prop/kiosk', 'prop/stone-parapet', 'prop/marker-post', 'ground/painted-plaza']
const plaster = ['plaster-grain', 'plaster-normal', 'basis-js', 'basis-wasm', 'basis-license']
const regionAsset = (id: string) => `saint-claire/${id}`

export const SAINT_CLAIRE: RegionDef = {
  id: 'fr-saint-claire', lang: 'fr', name: 'Quartier Saint-Claire',
  culture: 'Praça de calcário, padaria, café e bistrô de um bairro francês. A Route des Champs cruza um riacho entre campos de lavanda e trigo.',
  size,
  palette: { sky: '#accbd9', fog: '#cddad5', sun: '#ffebc7', vegetation: '#7e9159' },
  view: { yaw: 0.10, pitch: 0.43, distance: 23.8, targetHeight: 2.9 },
  terrain: {
    ground: { light: 'ground/painted-plaza', hd: regionAsset('plaster-normal') },
    heights: { columns, rows, meters },
    paint: {
      plaza: { at: { x: -1, z: -0.7 }, width: 40, depth: 28, stone: '#bdb4a4', inlay: '#a58e7c' },
      fields: [
        { at: { x: 32, z: 14 }, width: 16, depth: 15, color: '#88769e', yaw: 0.25 },
        { at: { x: 35, z: -10 }, width: 17, depth: 16, color: '#ba9652', yaw: -0.21 },
        { at: { x: -33, z: 15 }, width: 18, depth: 15, color: '#a69b59', yaw: 0.60 },
      ],
      stream: { x: 24, width: 2.55, color: '#568c89' },
    },
    paths: [{
      points: [{ x: 11.3, z: 5.6 }, { x: 18.5, z: 3 }, { x: 26, z: 3 }, toGermany.at, { x: 38, z: 3 }],
      width: 4.3, surface: { light: 'ground/road' },
    }],
    obstacles: [
      ...[-1, 1].map((side): Obstacle => {
        const near = 3 + side * 2.35, far = side * size.depth / 2
        return { shape: 'box', bounds: { center: { x: 24, z: (near + far) / 2 }, width: 2.55, depth: Math.abs(far - near), yaw: 0 } }
      }),
      ...arenaWalls().map(({ x, z, width, depth, yaw }): Obstacle => ({
        shape: 'box', bounds: { center: { x: arena.x + x, z: arena.z + z }, width, depth, yaw },
      })),
      ...[-2.09, 2.09].map((dz): Obstacle => ({
        shape: 'circle', center: { x: toGermany.at.x, z: toGermany.at.z + dz }, radius: 0.45,
      })),
    ],
  },
  spawns: { home: { x: 0.8, z: 3.7 }, allemagne: { x: 28.3, z: 3 }, 'gare-saint-claire': { x: -2, z: 18.4 } },
  lots: [
    house('boulangerie', 'Boulangerie', { x: -7.3, z: -10.6 }, 7.4, 6.2, 0, 2,
      { walls: '#dfc49b', roof: '#56647a', trim: '#68755a', storefront: '#46675c', awning: '#6c8974' }),
    house('cafe', 'Café des Tilleuls', { x: 0.4, z: -11.0 }, 7.4, 7, 0, 3,
      { walls: '#e6d4b4', roof: slate, trim: '#5e776f', storefront: '#3f6259', awning: '#ad594b' }),
    house('bistrot', 'Bistrot du Marché', { x: 8.0, z: -10.4 }, 7.3, 5.8, 0, 2,
      { walls: '#d5bd99', roof: '#4c5a70', trim: '#697b83', storefront: '#4b6175', awning: '#58748c' }),
    house('radio', 'Radio Saint-Claire', { x: 15.2, z: -10.7 }, 6.6, 6.4, 0, 2,
      { walls: '#dec9b4', roof: '#6b6775', trim: '#8a675a', storefront: '#785752' }, 'radio'),
    house('archives', 'Archives · Saint-Claire', { x: -17.2, z: -6.9 }, 7.7, 6.4, Math.PI / 2, 2,
      { walls: '#dbcaab', roof: '#4e5767', trim: '#63706b', storefront: '#456557' }, 'arquivo'),
    house('bibliotheque', 'Bibliothèque', { x: -17.2, z: 1.65 }, 8.1, 6.4, Math.PI / 2, 3,
      { walls: '#e1cdb1', roof: slate, trim: '#6a7b79', storefront: '#5b696b' }, 'biblioteca'),
    house('gymnase', 'Gymnase', { x: -12.2, z: 13 }, 8.3, 6, Math.PI, 2,
      { walls: '#c9b19a', roof: '#635361', trim: '#786a60', storefront: '#765b4f' }, 'ginasio'),
  ],
  props: [
    streetProp('fontaine', 'fountain', -3.9, -0.1, 1.62, { scale: 3.5 }),
    { ...streetProp('kiosque', 'kiosk', -11.0, 4.7, 2.12, { sign: 'Place du Marché' }), station: 'praca', access: { x: -8.35, z: 4.7 } },
    { id: 'arenes', at: arena, appearance: { light: 'prop/arena' }, sign: 'Les Arènes',
      station: 'arena', access: { x: 6.0, z: 13.9 } },
    streetProp('colonne-morris', 'litfass', 11.0, -1.8, 0.77, { sign: 'Spectacles' }),
    { ...streetProp('terrasse-cafe', 'cafe', 0.15, -4.7, 0.96, { yaw: 0.31, sign: 'Terrasse' }), access: { x: .15, z: -3.2 } },
    streetProp('terrasse-bistrot', 'cafe', 8.7, -4.55, 0.96, { yaw: -0.32 }),
    streetProp('marche', 'stall', 5.3, 3.4, 1.62, { yaw: -0.25, scale: 0.88, sign: 'Fruits du marché' }),
    storyProp('tsc-banca-odile', 'notice', 5.3, 4.92, 5.3, 5.75, 'Odile · Livraisons', 1.0),
    storyProp('tsc-endereco-corrigido', 'notice', -10.25, 6.65, -8.35, 6.25, 'Nouvelle adresse', 0.95, Math.PI / 2),
    storyProp('tsc-casier-cafe', 'letterbox', -2.05, -6.45, -2.05, -5.1, 'Casier · Marcel', .85),
    streetProp('bac-cafe', 'planter', 3.7, -4.5, 0.70, { yaw: 0.19 }),
    streetProp('bac-boulangerie', 'planter', -8.5, -4.6, 0.70),
    streetProp('banc-fontaine', 'bench', -5.5, 3.0, 0.67, { yaw: 0.16 }),
    streetProp('reverbere-est', 'lamp', 14.7, 2.0, 0.24),
    streetProp('reverbere-ouest', 'lamp', -10.8, -2.5, 0.24),
    streetProp('route-des-champs', 'marker-post', 20.1, 5.65, 0.28, { yaw: -0.16, sign: 'Route des Champs' }),
    // Parada ferroviária ficcional da mesma linha da Haltestelle. A plataforma
    // desembarca fora da faixa de trilhos e de todos os gatilhos.
    { ...storyProp('gare-saint-claire', 'gare', -2, 15.3, -2, 17.7, 'Gare de Saint-Claire'),
      obstacle: { shape: 'box', bounds: { center: { x: -2, z: 14.85 }, width: 9.4, depth: 3.75, yaw: 0 } } },
    storyProp('alto-falante-volta', 'notice', 2.0, 16.5, 2.0, 17.75, 'Départs · Voie 2'),
    storyProp('placa-archives', 'notice', -13.89, -8.8, -12.6, -8.8, 'Photographies et documents', 1.95, Math.PI / 2),
    storyProp('ficha-contact', 'letterbox', -13.89, -5.1, -12.6, -5.1, 'Fiches de contact', 1.0, Math.PI / 2),
    storyProp('ardoise-pain', 'notice', -9.4, -6.85, -9.4, -5.75, 'Pain de campagne', .0),
    storyProp('bord-fontaine', 'notice', -2.1, .3, -.95, .3, 'Merci !', 0, Math.PI / 2),
    storyProp('boite-livres', 'letterbox', -10, 7.3, -8.9, 7.3, 'Boîte à livres', .9, Math.PI / 2),
    ...bridgeSides, ...avenue,
  ],
  residents: [
    { id: 'camille', at: { x: 1.8, z: -5.65 }, name: 'Camille', greeting: 'Bonjour ! En terrasse ou à l’intérieur ?', appearance: resident },
    frenchResident('lucie', 2.05, -3.55),
    frenchResident('nadia', -.95, -5.85),
    frenchResident('ines', -8.5, 6.5),
    { id: 'malik', at: { x: 15.1, z: -5.9 }, name: 'Malik', greeting: 'Salut ! On enregistre l’émission du matin.', appearance: resident, role: 'Radialista' },
    { id: 'jeanne', at: { x: -10.2, z: 7.5 }, name: 'Jeanne', greeting: 'Bonjour ! Le concert commence à midi.', appearance: resident, role: 'Pregoeiro' },
    { id: 'mathis', at: { x: 5.65, z: 12.6 }, name: 'Mathis', greeting: 'Salut ! Le chemin des champs passe par le vieux pont.', appearance: resident, role: 'Guarda da Arena' },
  ],
  exits: [toGermany],
  assets: {
    light: [...offlineRecipes, 'ground/road', 'prop/fountain', 'prop/arena', 'prop/litfass', 'prop/cafe',
      'prop/stall', 'prop/planter', 'prop/bench', 'prop/lamp', 'prop/tree', 'resident/worker', 'resident/woman', 'adventurer', 'worker', 'woman',
      'story/gare', 'story/notice', 'story/letterbox'],
    hd: plaster.map(regionAsset),
  },
  budget: { siteLightBytes: 2_600_000, siteHighBytes: 3_200_000, artifactAddedBytes: 0 },
}

export const SAINT_CLAIRE_ASSETS: RegionAssets = {
  ...Object.fromEntries(offlineRecipes.map(id => [id, { bytes: 0, offline: true }])),
  [regionAsset('plaster-grain')]: { bytes: 40_000, dependencies: ['basis-js', 'basis-wasm'].map(regionAsset) },
  [regionAsset('plaster-normal')]: { bytes: 300_000, dependencies: ['basis-js', 'basis-wasm'].map(regionAsset) },
  [regionAsset('basis-js')]: { bytes: 100_000, dependencies: [regionAsset('basis-license')] },
  [regionAsset('basis-wasm')]: { bytes: 650_000, dependencies: [regionAsset('basis-license')] },
  [regionAsset('basis-license')]: { bytes: 12_000 },
}
